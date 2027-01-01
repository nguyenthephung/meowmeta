import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { MetaPage, parseRuntimeGrafanaUrl, readGrafanaUrl, winrateBarColor } from './meta-page';

const SAMPLE_STATS = {
  totalBattles: 18,
  minSamples: 5,
  opponentKind: 'ALL',
  cachedAt: '2027-01-01T00:00:00Z',
  classes: [
    {
      classCode: 'CHAOS',
      wins: 6,
      losses: 4,
      draws: 0,
      battles: 10,
      winratePermille: 600,
    },
    {
      classCode: 'TECH',
      wins: 1,
      losses: 2,
      draws: 0,
      battles: 3,
      winratePermille: 333,
    },
  ],
  subclasses: [
    {
      subclassCode: 'CHAOS_BONK',
      classCode: 'CHAOS',
      wins: 3,
      losses: 2,
      draws: 0,
      battles: 5,
      winratePermille: 600,
    },
  ],
  craftedItems: [
    {
      itemCode: 'FIRE_SWORD',
      wins: 2,
      losses: 1,
      draws: 0,
      battles: 3,
      winratePermille: 666,
    },
  ],
};

describe('MetaPage helpers', () => {
  it('reads Grafana URL from meta tag or falls back to localhost:3000', () => {
    const doc = document.implementation.createHTMLDocument('test');
    expect(readGrafanaUrl(doc)).toBe('http://localhost:3000');

    const meta = doc.createElement('meta');
    meta.name = 'meowmeta-grafana-url';
    meta.content = 'https://grafana.meowmeta.gg';
    doc.head.appendChild(meta);
    expect(readGrafanaUrl(doc)).toBe('https://grafana.meowmeta.gg');
  });

  it('picks Endesga 32 winrate bar colors by threshold and sample size', () => {
    expect(winrateBarColor(700, true)).toBe('#8b9bb4');
    expect(winrateBarColor(600, false)).toBe('#63c74d');
    expect(winrateBarColor(500, false)).toBe('#feae34');
    expect(winrateBarColor(400, false)).toBe('#e43b44');
  });

  it('parses Grafana URL from /runtime-config.json and rejects invalid values', () => {
    expect(parseRuntimeGrafanaUrl({ grafanaUrl: 'https://grafana.meowmeta.gg' })).toBe(
      'https://grafana.meowmeta.gg',
    );
    expect(parseRuntimeGrafanaUrl({ grafanaUrl: '${MEOWMETA_GRAFANA_URL}' })).toBeUndefined();
    expect(parseRuntimeGrafanaUrl({ grafanaUrl: '' })).toBeUndefined();
    expect(parseRuntimeGrafanaUrl({ grafanaUrl: 'javascript:alert(1)' })).toBeUndefined();
    expect(parseRuntimeGrafanaUrl(null)).toBeUndefined();
  });
});

describe('MetaPage component', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders stats from GET /api/meta/stats and switches opponentKind filters', async () => {
    TestBed.configureTestingModule({
      imports: [MetaPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MetaPage);
    fixture.detectChanges();

    const initialReq = http.expectOne('/api/meta/stats?opponentKind=ALL');
    initialReq.flush(SAMPLE_STATS);
    const runtimeConfigReq = http.expectOne('/runtime-config.json');
    runtimeConfigReq.flush({ grafanaUrl: 'https://grafana.meowmeta.gg' });
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[data-testid="meta-total-battles"]')?.textContent).toContain('18');
    expect(root.querySelectorAll('[data-testid="meta-class-row"]').length).toBe(2);
    expect(root.querySelectorAll('[data-testid="meta-subclass-row"]').length).toBe(1);
    expect(root.querySelectorAll('[data-testid="meta-crafted-row"]').length).toBe(1);
    expect(root.querySelectorAll('[data-testid="meta-low-sample"]').length).toBe(2);

    const grafanaLink = root.querySelector<HTMLAnchorElement>('[data-testid="open-grafana-link"]');
    expect(grafanaLink?.getAttribute('href')).toBe('https://grafana.meowmeta.gg');
    expect(grafanaLink?.getAttribute('target')).toBe('_blank');

    const ghostBtn = root.querySelector<HTMLButtonElement>('[data-testid="meta-filter-GHOST"]');
    ghostBtn?.click();
    fixture.detectChanges();

    const ghostReq = http.expectOne('/api/meta/stats?opponentKind=GHOST');
    ghostReq.flush({ ...SAMPLE_STATS, opponentKind: 'GHOST', totalBattles: 7 });
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    expect(root.querySelector('[data-testid="meta-total-battles"]')?.textContent).toContain('7');
    http.match('/api/catalog');
    http.verify();
  });
});
