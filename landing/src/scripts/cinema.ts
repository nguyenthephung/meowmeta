import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initAudioAndMerchant, type SoundController } from './audio-merchant';
import { initMetaTicker } from './meta-ticker';
import { initMiniBackpack } from './mini-backpack';

gsap.registerPlugin(ScrollTrigger);

const EMBER_COLORS = ['#feae34', '#f77622', '#ffd479', '#2ce8f5'] as const;

interface EmberParticle {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  alpha: number;
  color: string;
}

function initEmberCanvas(reducedMotion: boolean, getVelocity: () => number): void {
  const canvas = document.getElementById('ember-canvas');
  if (!(canvas instanceof HTMLCanvasElement) || reducedMotion) {
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resize = (): void => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });

  const count = width < 768 ? 22 : 42;
  const particles: EmberParticle[] = Array.from({ length: count }, (_, idx) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    size: idx % 4 === 0 ? 4 : 2.5,
    vy: 0.25 + Math.random() * 0.55,
    vx: (Math.random() - 0.5) * 0.28,
    alpha: 0.25 + Math.random() * 0.55,
    color: EMBER_COLORS[idx % EMBER_COLORS.length],
  }));

  const tick = (): void => {
    if (document.hidden) {
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const scrollBoost = Math.max(-6, Math.min(6, getVelocity() * 0.06));

    for (const p of particles) {
      p.y -= p.vy + Math.abs(scrollBoost) * 0.35;
      p.x += p.vx + scrollBoost * 0.12;

      if (p.y < -8) {
        p.y = height + 8;
        p.x = Math.random() * width;
      } else if (p.y > height + 12) {
        p.y = -6;
      }

      if (p.x < -8) {
        p.x = width + 8;
      } else if (p.x > width + 8) {
        p.x = -8;
      }

      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    ctx.globalAlpha = 1;
  };

  gsap.ticker.add(tick);
}

function initTrailerModal(sound: SoundController): void {
  const openBtn = document.getElementById('open-trailer-btn');
  const closeBtn = document.getElementById('close-trailer-btn');
  const modal = document.getElementById('trailer-modal');
  const video = document.getElementById('trailer-modal-video');

  if (!(modal instanceof HTMLDialogElement)) {
    return;
  }

  const pauseVideo = (): void => {
    if (video instanceof HTMLVideoElement) {
      video.pause();
    }
  };

  openBtn?.addEventListener('click', () => {
    sound.playFoley('click');
    modal.showModal();
    if (video instanceof HTMLVideoElement) {
      void video.play().catch(() => {});
    }
  });

  closeBtn?.addEventListener('click', () => {
    sound.playFoley('click');
    pauseVideo();
    modal.close();
  });

  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      pauseVideo();
      modal.close();
    }
  });

  modal.addEventListener('close', pauseVideo);
}

function initHeroParallax(reducedMotion: boolean): void {
  if (reducedMotion) {
    return;
  }

  const hero = document.querySelector<HTMLElement>('[data-hero-section]');
  if (!hero) {
    return;
  }

  const items = Array.from(hero.querySelectorAll<HTMLElement>('[data-parallax-item]'));
  if (items.length === 0) {
    return;
  }

  const controllers = items.map((el) => ({
    depth: Number(el.dataset.depth ?? '24'),
    setX: gsap.quickTo(el, 'x', { duration: 0.55, ease: 'power3.out' }),
    setY: gsap.quickTo(el, 'y', { duration: 0.55, ease: 'power3.out' }),
  }));

  hero.addEventListener('pointermove', (event) => {
    const rect = hero.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;

    for (const item of controllers) {
      item.setX(-nx * item.depth * 1.4);
      item.setY(-ny * item.depth * 1.2);
    }
  });

  hero.addEventListener('pointerleave', () => {
    for (const item of controllers) {
      item.setX(0);
      item.setY(0);
    }
  });
}

function initBackpackCameraDive(
  reducedMotion: boolean,
  sound: SoundController,
): void {
  const section = document.querySelector<HTMLElement>('[data-dive-section]');
  const stage = document.querySelector<HTMLElement>('[data-dive-stage]');
  const boardHost = document.querySelector<HTMLElement>('[data-board-host]');
  const shopBg = document.querySelector<HTMLElement>('[data-dive-shop-bg]');
  const arenaBg = document.querySelector<HTMLElement>('[data-dive-arena-bg]');
  const board = document.querySelector<HTMLElement>('[data-dive-board]');
  const stars = document.querySelector<HTMLElement>('[data-dive-stars]');
  const recipeToast = document.querySelector<HTMLElement>('[data-recipe-toast]');
  const recipeBeam = document.querySelector<SVGPathElement>('[data-recipe-beam]');
  const combat = document.querySelector<HTMLElement>('[data-dive-combat]');
  const phasePill = document.querySelector<HTMLElement>('[data-dive-phase-pill]');
  const progressBar = document.querySelector<HTMLElement>('[data-dive-progress]');

  if (!section || !stage || !board || !stars || !combat) {
    return;
  }

  let sandboxActive = false;
  let activeTimeline: gsap.core.Timeline | null = null;

  const pieces = Array.from(section.querySelectorAll<HTMLElement>('[data-dive-piece]'));
  const beatCards = Array.from(section.querySelectorAll<HTMLElement>('[data-beat-card]'));

  const setActiveBeat = (activeIndex: number): void => {
    if (sandboxActive) {
      return;
    }
    const labels = [
      'NHỊP 01 / 03 · XẾP & XOAY 90°',
      'NHỊP 02 / 03 · SÁNG SAO ★ & CÔNG THỨC',
      'NHỊP 03 / 03 · AUTO-BATTLE 100MS TICK',
    ];
    if (phasePill) {
      phasePill.textContent = labels[activeIndex] ?? labels[0];
    }

    beatCards.forEach((card, idx) => {
      if (idx === activeIndex) {
        card.style.borderColor = '#feae34';
        card.style.opacity = '1';
      } else {
        card.style.borderColor = '#5a4232';
        card.style.opacity = '0.52';
      }
    });
  };

  initMiniBackpack(sound, (isSandbox) => {
    sandboxActive = isSandbox;
    boardHost?.classList.toggle('sandbox-flat-host', isSandbox);
    board.classList.toggle('sandbox-flat-board', isSandbox);

    if (isSandbox) {
      gsap.set(board, { clearProps: 'transform' });
      beatCards.forEach((card) => {
        card.style.opacity = '1';
        card.style.borderColor = '#5a4232';
      });
    } else if (activeTimeline) {
      const p = activeTimeline.scrollTrigger?.progress ?? 0;
      activeTimeline.progress(p);
      setActiveBeat(p < 0.38 ? 0 : p < 0.72 ? 1 : 2);
    }
  });

  if (reducedMotion) {
    gsap.set([stars, combat], { opacity: 1 });
    return;
  }

  const mm = gsap.matchMedia();

  mm.add('(min-width: 1024px)', () => {
    gsap.set(board, {
      rotateX: 24,
      rotateY: -12,
      scale: 0.88,
      transformOrigin: 'center center',
    });

    for (const piece of pieces) {
      gsap.set(piece, {
        x: Number(piece.dataset.fromX ?? '0'),
        y: Number(piece.dataset.fromY ?? '0'),
        rotation: Number(piece.dataset.fromRotate ?? '0'),
        opacity: 0,
        scale: 0.72,
      });
    }

    gsap.set(stars, { opacity: 0 });
    gsap.set(recipeToast, { y: 18, opacity: 0 });
    gsap.set(combat, { opacity: 0, scale: 0.96 });
    if (recipeBeam) {
      const length = recipeBeam.getTotalLength();
      gsap.set(recipeBeam, { strokeDasharray: length, strokeDashoffset: length });
    }

    setActiveBeat(0);

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: '+=240%',
        pin: stage,
        scrub: 1,
        anticipatePin: 1,
        onUpdate: (self) => {
          if (progressBar) {
            progressBar.style.transform = `scaleX(${Math.max(0.08, self.progress)})`;
          }
          if (sandboxActive) {
            gsap.set(board, { clearProps: 'transform' });
            return;
          }
          if (self.progress < 0.38) {
            setActiveBeat(0);
          } else if (self.progress < 0.72) {
            setActiveBeat(1);
          } else {
            setActiveBeat(2);
          }
        },
      },
    });

    activeTimeline = tl;

    tl.to(
      shopBg,
      {
        scale: 1.24,
        yPercent: -4,
        ease: 'none',
        duration: 1.2,
      },
      0,
    )
      .to(
        board,
        {
          rotateX: 4,
          rotateY: 0,
          scale: 1,
          ease: 'power2.out',
          duration: 0.45,
        },
        0,
      )
      .to(
        pieces,
        {
          x: 0,
          y: 0,
          rotation: 0,
          opacity: 1,
          scale: 1,
          stagger: 0.06,
          ease: 'back.out(1.2)',
          duration: 0.42,
        },
        0.05,
      )
      .to(
        stars,
        {
          opacity: 1,
          duration: 0.25,
          ease: 'power2.out',
        },
        0.52,
      );

    if (recipeBeam) {
      tl.to(
        recipeBeam,
        {
          strokeDashoffset: 0,
          duration: 0.28,
          ease: 'power2.inOut',
        },
        0.54,
      );
    }

    tl.to(
      recipeToast,
      {
        y: 0,
        opacity: 1,
        duration: 0.24,
        ease: 'power2.out',
      },
      0.62,
    )
      .to(
        arenaBg,
        {
          opacity: 0.46,
          scale: 1.18,
          duration: 0.38,
          ease: 'power2.inOut',
        },
        0.86,
      )
      .to(
        board,
        {
          scale: 1.02,
          rotateX: 0,
          duration: 0.32,
          ease: 'power2.out',
        },
        0.88,
      )
      .to(
        combat,
        {
          opacity: 1,
          scale: 1,
          duration: 0.28,
          ease: 'power2.out',
        },
        0.92,
      );

    return () => {
      activeTimeline = null;
      beatCards.forEach((card) => {
        card.style.opacity = '1';
        card.style.borderColor = '';
      });
    };
  });

  mm.add('(max-width: 1023px)', () => {
    gsap.set(board, { clearProps: 'transform' });
    gsap.set(pieces, { x: 0, y: 0, rotation: 0, opacity: 1, scale: 1 });
    gsap.set([stars, recipeToast], { opacity: 1, y: 0 });
    gsap.set(combat, { opacity: 0.92, scale: 1 });
    beatCards.forEach((card) => {
      card.style.opacity = '1';
      card.style.borderColor = '';
    });
  });
}

function initClassSpotlight(reducedMotion: boolean, sound: SoundController): void {
  const section = document.querySelector<HTMLElement>('[data-class-section]');
  const aura = document.querySelector<HTMLElement>('[data-class-aura]');
  const counter = document.querySelector<HTMLElement>('[data-class-counter]');
  const prevBtn = document.querySelector<HTMLButtonElement>('[data-class-prev]');
  const nextBtn = document.querySelector<HTMLButtonElement>('[data-class-next]');

  if (!section) {
    return;
  }

  const tabs = Array.from(section.querySelectorAll<HTMLButtonElement>('[data-class-tab]'));
  const panels = Array.from(section.querySelectorAll<HTMLElement>('[data-class-panel]'));
  const tiltStages = Array.from(section.querySelectorAll<HTMLElement>('[data-tilt-stage]'));

  let activeIndex = 0;
  let userSelected = false;

  const activate = (nextIndex: number): void => {
    const normalized = (nextIndex + tabs.length) % tabs.length;
    if (
      normalized === activeIndex &&
      panels[normalized] &&
      !panels[normalized].classList.contains('hidden')
    ) {
      return;
    }
    activeIndex = normalized;

    tabs.forEach((tab, idx) => {
      const selected = idx === normalized;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      if (selected) {
        tab.style.borderColor = tab.dataset.classAccent ?? '#feae34';
        tab.classList.add('bg-wood-800/95');
        tab.classList.remove('bg-wood-900/80');
        if (aura && tab.dataset.classAuraBg) {
          aura.style.background = tab.dataset.classAuraBg;
        }
      } else {
        tab.style.borderColor = '#3d2d22';
        tab.classList.remove('bg-wood-800/95');
        tab.classList.add('bg-wood-900/80');
      }
    });

    panels.forEach((panel, idx) => {
      const isTarget = idx === normalized;
      panel.classList.toggle('hidden', !isTarget);
      if (isTarget && !reducedMotion) {
        gsap.fromTo(
          panel,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' },
        );
      }
    });

    if (counter) {
      counter.textContent = `0${normalized + 1} / 0${tabs.length}`;
    }
  };

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => {
      userSelected = true;
      sound.playFoley('tab');
      activate(idx);
    });
  });

  prevBtn?.addEventListener('click', () => {
    userSelected = true;
    sound.playFoley('tab');
    activate(activeIndex - 1);
  });

  nextBtn?.addEventListener('click', () => {
    userSelected = true;
    sound.playFoley('tab');
    activate(activeIndex + 1);
  });

  if (reducedMotion) {
    return;
  }

  const mm = gsap.matchMedia();
  mm.add('(min-width: 1024px)', () => {
    ScrollTrigger.create({
      trigger: section,
      start: 'top 60%',
      end: 'bottom 45%',
      onUpdate: (self) => {
        if (userSelected) {
          return;
        }
        const idx = Math.min(tabs.length - 1, Math.floor(self.progress * tabs.length));
        activate(idx);
      },
    });
  });

  for (const stage of tiltStages) {
    stage.addEventListener('pointermove', (event) => {
      const rect = stage.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      const rotateY = (px - 0.5) * 20;
      const rotateX = (0.5 - py) * 18;

      stage.dataset.tilting = 'true';
      stage.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
      stage.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      stage.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    });

    stage.addEventListener('pointerleave', () => {
      stage.dataset.tilting = 'false';
      stage.style.transform = 'rotateX(0deg) rotateY(0deg)';
      stage.style.setProperty('--mx', '50%');
      stage.style.setProperty('--my', '50%');
    });
  }
}

function initEngineeringBento(reducedMotion: boolean): void {
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.bento-card'));

  for (const card of cards) {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
      card.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
    });
  }

  const counters = Array.from(document.querySelectorAll<HTMLElement>('[data-count-to]'));
  if (counters.length === 0 || reducedMotion) {
    return;
  }

  const grid = document.querySelector<HTMLElement>('[data-bento-grid]');
  if (!grid) {
    return;
  }

  ScrollTrigger.create({
    trigger: grid,
    start: 'top 84%',
    once: true,
    onEnter: () => {
      for (const el of counters) {
        const target = Number(el.dataset.countTo ?? '0');
        const suffix = el.dataset.countSuffix ?? '';
        const state = { value: 0 };

        gsap.to(state, {
          value: target,
          duration: 1.15,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = `${Math.round(state.value)}${suffix}`;
          },
        });
      }
    },
  });
}

export function initMeowMetaCinema(): void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let scrollVelocity = 0;

  const sound = initAudioAndMerchant(reducedMotion);

  if (!reducedMotion) {
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      touchMultiplier: 1.4,
    });

    lenis.on('scroll', (instance) => {
      scrollVelocity = instance.velocity;
      ScrollTrigger.update();
    });

    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
      scrollVelocity *= 0.92;
    });

    gsap.ticker.lagSmoothing(0);

    document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (event) => {
        const href = link.getAttribute('href');
        if (!href || href === '#') {
          return;
        }
        const target = document.querySelector<HTMLElement>(href);
        if (target) {
          event.preventDefault();
          sound.playFoley('click');
          lenis.scrollTo(target, { offset: 0 });
        }
      });
    });
  }

  initEmberCanvas(reducedMotion, () => scrollVelocity);
  initTrailerModal(sound);
  initHeroParallax(reducedMotion);
  initBackpackCameraDive(reducedMotion, sound);
  initClassSpotlight(reducedMotion, sound);
  initEngineeringBento(reducedMotion);
  initMetaTicker();
}
