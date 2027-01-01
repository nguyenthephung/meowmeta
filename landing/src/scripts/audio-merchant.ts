export type FoleyKind =
  | 'click'
  | 'tab'
  | 'pick-cat'
  | 'pick-food'
  | 'place-cat'
  | 'place-item'
  | 'rotate'
  | 'misplace'
  | 'craft';

const SFX_PATHS: Record<FoleyKind, string> = {
  click: '/assets/audio/wood-handle-0.ogg',
  tab: '/assets/audio/wood-impact-0.ogg',
  'pick-cat': '/assets/audio/cat-handle-0.ogg',
  'pick-food': '/assets/audio/food-handle-0.ogg',
  'place-cat': '/assets/audio/cat-impact-0.ogg',
  'place-item': '/assets/audio/leather-impact-0.ogg',
  rotate: '/assets/audio/wood-handle-0.ogg',
  misplace: '/assets/audio/misplace.ogg',
  craft: '/assets/audio/coin.ogg',
};

const BGM_VOLUME_NORMAL = 0.2;
const BGM_VOLUME_DUCKED = 0.085;

export interface SoundController {
  isEnabled: () => boolean;
  playFoley: (kind: FoleyKind) => void;
  playVoiceBlip: () => void;
  setDucking: (ducked: boolean) => void;
}

interface MerchantLine {
  readonly portrait: string;
  readonly text: string;
}

const MERCHANT_LINES: readonly MerchantLine[] = [
  {
    portrait: '/assets/merchant/shopkeeper-happy.png',
    text: 'Vào Chợ Cóc đi cưng! Bấm "Thử Tự Xếp Tay" rồi kéo Ớt Hiểm sát Pop Cat coi sao ★ sáng rực liền!',
  },
  {
    portrait: '/assets/merchant/shopkeeper-whisper.png',
    text: 'Bật công tắc Âm thanh trên góc đi, nhạc Chợ Đêm với tiếng kéo thả lách cách đã tai lắm đó!',
  },
  {
    portrait: '/assets/merchant/shopkeeper-idle.png',
    text: '4 hệ mèo 12 Subclass thật trong game — hệ TECH có Hacker Mũ Mèo với Kiến Trúc Sư Quá Xung cực cháy!',
  },
  {
    portrait: '/assets/merchant/shopkeeper-wow.png',
    text: 'Xếp thử đã tay chưa? Bấm Play Online lên đấu trường 100ms Tick đọ sức 72 Bot Ghost liền nha!',
  },
];

export function initAudioAndMerchant(reducedMotion: boolean): SoundController {
  let enabled = false;
  let ducked = false;
  let bgm: HTMLAudioElement | null = null;
  let voiceCtx: AudioContext | null = null;

  const sfxCache = new Map<FoleyKind, HTMLAudioElement>();

  const ensureBgm = (): HTMLAudioElement => {
    if (!bgm) {
      bgm = new Audio('/assets/audio/shop.mp3');
      bgm.loop = true;
      bgm.volume = BGM_VOLUME_NORMAL;
    }
    return bgm;
  };

  const applyBgmVolume = (): void => {
    if (!bgm) {
      return;
    }
    bgm.volume = ducked ? BGM_VOLUME_DUCKED : BGM_VOLUME_NORMAL;
  };

  const playFoley = (kind: FoleyKind): void => {
    if (!enabled) {
      return;
    }
    const src = SFX_PATHS[kind];
    let base = sfxCache.get(kind);
    if (!base) {
      base = new Audio(src);
      sfxCache.set(kind, base);
    }
    const clip = base.cloneNode(true) as HTMLAudioElement;
    clip.volume = kind === 'craft' ? 0.38 : 0.32;
    void clip.play().catch(() => {});

    if (kind === 'craft') {
      const meow = new Audio('/assets/audio/cage-meow.ogg');
      meow.volume = 0.24;
      void meow.play().catch(() => {});
    }
  };

  const playVoiceBlip = (): void => {
    if (!enabled) {
      return;
    }
    try {
      if (!voiceCtx) {
        voiceCtx = new AudioContext();
      }
      if (voiceCtx.state === 'suspended') {
        void voiceCtx.resume().catch(() => {});
      }
      const now = voiceCtx.currentTime;
      const osc = voiceCtx.createOscillator();
      const gain = voiceCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(540 + Math.random() * 140, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.04, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
      osc.connect(gain);
      gain.connect(voiceCtx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      return;
    }
  };

  const setDucking = (shouldDuck: boolean): void => {
    ducked = shouldDuck;
    applyBgmVolume();
  };

  const toggleBtn = document.getElementById('sound-toggle-btn');
  const toggleState = document.getElementById('sound-toggle-state');
  const toggleDot = document.getElementById('sound-toggle-dot');

  const syncToggleUi = (): void => {
    if (!toggleBtn || !toggleState || !toggleDot) {
      return;
    }
    toggleBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    toggleState.textContent = enabled ? 'BẬT' : 'TẮT';
    toggleBtn.classList.toggle('border-gold-400', enabled);
    toggleBtn.classList.toggle('text-gold-400', enabled);
    toggleBtn.classList.toggle('border-wood-600', !enabled);
    toggleBtn.classList.toggle('text-parchment-300', !enabled);
    toggleDot.classList.toggle('bg-emerald-400', enabled);
    toggleDot.classList.toggle('bg-wood-600', !enabled);
  };

  toggleBtn?.addEventListener('click', () => {
    enabled = !enabled;
    syncToggleUi();
    const music = ensureBgm();
    if (enabled) {
      applyBgmVolume();
      void music.play().catch(() => {});
      playFoley('click');
    } else {
      music.pause();
    }
  });

  const silenceForGameLaunch = (): void => {
    if (!enabled) {
      return;
    }
    enabled = false;
    syncToggleUi();
    bgm?.pause();
  };

  document.querySelectorAll<HTMLAnchorElement>('a[href*="meowmeta-play"], a[href*="play.meowmeta"]').forEach((link) => {
    link.addEventListener('click', silenceForGameLaunch);
  });

  document.addEventListener('visibilitychange', () => {
    if (!bgm) {
      return;
    }
    if (document.hidden) {
      bgm.pause();
    } else if (enabled) {
      applyBgmVolume();
      void bgm.play().catch(() => {});
    }
  });

  window.addEventListener('pagehide', () => {
    bgm?.pause();
  });

  const controller: SoundController = {
    isEnabled: () => enabled,
    playFoley,
    playVoiceBlip,
    setDucking,
  };

  initMerchantWidget(controller, reducedMotion);

  return controller;
}

function initMerchantWidget(sound: SoundController, reducedMotion: boolean): void {
  const widget = document.getElementById('merchant-widget');
  const card = document.getElementById('merchant-card');
  const pill = document.getElementById('merchant-pill');
  const portrait = document.getElementById('merchant-portrait');
  const textEl = document.getElementById('merchant-text');
  const nextBtn = document.getElementById('merchant-next-btn');
  const collapseBtn = document.getElementById('merchant-collapse-btn');
  const closeBtn = document.getElementById('merchant-close-btn');

  if (
    !widget ||
    !card ||
    !pill ||
    !(portrait instanceof HTMLImageElement) ||
    !textEl
  ) {
    return;
  }

  let lineIndex = 0;
  let typingTimer: number | null = null;
  let autoCycleTimer: number | null = null;
  let isOpen = window.innerWidth >= 768;

  const stopTimers = (): void => {
    if (typingTimer !== null) {
      window.clearInterval(typingTimer);
      typingTimer = null;
    }
    if (autoCycleTimer !== null) {
      window.clearTimeout(autoCycleTimer);
      autoCycleTimer = null;
    }
    sound.setDucking(false);
  };

  const renderLine = (index: number): void => {
    stopTimers();
    const line = MERCHANT_LINES[index % MERCHANT_LINES.length];
    portrait.src = line.portrait;

    if (reducedMotion) {
      textEl.textContent = line.text;
      return;
    }

    textEl.textContent = '';
    let charPos = 0;
    sound.setDucking(true);

    typingTimer = window.setInterval(() => {
      if (!isOpen) {
        stopTimers();
        return;
      }
      charPos += 1;
      textEl.textContent = line.text.slice(0, charPos);
      const ch = line.text[charPos - 1];
      if (ch && ch !== ' ' && charPos % 3 === 1) {
        sound.playVoiceBlip();
      }
      if (charPos >= line.text.length) {
        if (typingTimer !== null) {
          window.clearInterval(typingTimer);
          typingTimer = null;
        }
        sound.setDucking(false);
        autoCycleTimer = window.setTimeout(() => {
          if (isOpen) {
            lineIndex = (lineIndex + 1) % MERCHANT_LINES.length;
            renderLine(lineIndex);
          }
        }, 7200);
      }
    }, 30);
  };

  const syncOpenState = (): void => {
    card.classList.toggle('hidden', !isOpen);
    pill.classList.toggle('hidden', isOpen);
    if (isOpen) {
      renderLine(lineIndex);
    } else {
      stopTimers();
    }
  };

  nextBtn?.addEventListener('click', () => {
    sound.playFoley('click');
    lineIndex = (lineIndex + 1) % MERCHANT_LINES.length;
    renderLine(lineIndex);
  });

  collapseBtn?.addEventListener('click', () => {
    sound.playFoley('click');
    isOpen = false;
    syncOpenState();
  });

  pill.addEventListener('click', () => {
    sound.playFoley('click');
    isOpen = true;
    syncOpenState();
  });

  closeBtn?.addEventListener('click', () => {
    sound.playFoley('click');
    stopTimers();
    widget.classList.add('hidden');
  });

  syncOpenState();
}
