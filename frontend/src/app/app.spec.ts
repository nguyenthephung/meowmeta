import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { catalogDocument } from '../testing/catalog-fixture';
import { routes } from './app.routes';
import { MANIFEST_URL } from './audio/audio-manager';
const CATALOG_URL = '/api/catalog';
async function openClassScreen(): Promise<RouterTestingHarness> {
  const harness = await RouterTestingHarness.create('/');
  TestBed.inject(HttpTestingController).expectOne(CATALOG_URL).flush(catalogDocument);
  await harness.fixture.whenStable();
  harness.detectChanges();
  return harness;
}

describe('App routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('opens on the class screen with the MeowMeta title in the display font, reading only the catalog and the audio manifest', async () => {
    const harness = await openClassScreen();
    const heading = harness.routeNativeElement?.querySelector('h1');
    expect(heading?.textContent).toBe('MeowMeta');
    expect(heading?.classList).toContain('font-display');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(MANIFEST_URL);
    http.verify();
  });

  it('offers exactly the 4 classes of the contract', async () => {
    const harness = await openClassScreen();
    const codes = [
      ...(harness.routeNativeElement?.querySelectorAll('button[data-class-code]') ?? []),
    ].map((button) => button.getAttribute('data-class-code'));
    expect(codes).toEqual(['CHAOS', 'RICH', 'EMO', 'TECH']);
  });

  it('links to the author portfolio and switches hero preview, reading only the catalog and the audio manifest', async () => {
    const harness = await openClassScreen();
    const link = harness.routeNativeElement?.querySelector<HTMLAnchorElement>(
      '[data-testid="author-portfolio-link"]',
    );
    expect(link?.getAttribute('href')).toBe('https://www.thephung.io.vn/');
    expect(link?.getAttribute('target')).toBe('_blank');
    const hero = () =>
      harness.routeNativeElement
        ?.querySelector<HTMLImageElement>('[data-testid="title-hero"]')
        ?.getAttribute('src');
    expect(hero()).toBe('assets/sprites/heroes/CHAOS.webp');
    harness.routeNativeElement
      ?.querySelector<HTMLButtonElement>('button[data-class-code="TECH"]')
      ?.dispatchEvent(new Event('pointerenter'));
    harness.detectChanges();
    expect(hero()).toBe('assets/sprites/heroes/CHAOS.webp');
    harness.routeNativeElement
      ?.querySelector<HTMLButtonElement>('[data-testid="switch-hero-button"]')
      ?.click();
    harness.detectChanges();
    expect(hero()).toBe('assets/sprites/heroes/RICH.webp');
    const tech = harness.routeNativeElement?.querySelector<HTMLButtonElement>(
      'button[data-class-code="TECH"]',
    );
    tech?.click();
    harness.detectChanges();
    expect(hero()).toBe('assets/sprites/heroes/TECH.webp');
    expect(tech?.getAttribute('aria-pressed')).toBe('true');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(MANIFEST_URL);
    http.verify();
  });
});
