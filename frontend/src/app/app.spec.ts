import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';

describe('App routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('opens on the class screen with the MeowMeta title in the display font and no API call', async () => {
    const harness = await RouterTestingHarness.create('/');
    const heading = harness.routeNativeElement?.querySelector('h1');
    expect(heading?.textContent).toBe('MeowMeta');
    expect(heading?.classList).toContain('font-display');
    TestBed.inject(HttpTestingController).verify();
  });

  it('offers exactly the 4 classes of the contract', async () => {
    const harness = await RouterTestingHarness.create('/');
    const codes = [...(harness.routeNativeElement?.querySelectorAll('button[data-class-code]') ?? [])].map(
      (button) => button.getAttribute('data-class-code'),
    );
    expect(codes).toEqual(['CHAOS', 'RICH', 'EMO', 'TECH']);
  });
});
