import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment as devEnvironment } from '../../environments/environment';
import { environment as prodEnvironment } from '../../environments/environment.production';
import { API_BASE_URL, apiBaseUrlInterceptor, resolveApiUrl } from './api-base-url.interceptor';

describe('apiBaseUrlInterceptor', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('points production environment to https://meowmeta-api.thephung.io.vn and keeps dev relative', () => {
    expect(prodEnvironment.production).toBe(true);
    expect(prodEnvironment.apiBaseUrl).toBe('https://meowmeta-api.thephung.io.vn');
    expect(devEnvironment.production).toBe(false);
    expect(devEnvironment.apiBaseUrl).toBe('');
  });

  it('prefixes /api/ requests with API_BASE_URL and strips trailing slashes', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE_URL, useValue: 'https://meowmeta-api.thephung.io.vn/' },
        provideHttpClient(withInterceptors([apiBaseUrlInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const http = TestBed.inject(HttpClient);
    const controller = TestBed.inject(HttpTestingController);

    const pending = firstValueFrom(http.get('/api/catalog'));
    const req = controller.expectOne('https://meowmeta-api.thephung.io.vn/api/catalog');
    req.flush({ ok: true });
    await pending;
    controller.verify();
  });

  it('leaves non-API paths untouched even when API_BASE_URL is set', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE_URL, useValue: 'https://meowmeta-api.thephung.io.vn' },
        provideHttpClient(withInterceptors([apiBaseUrlInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const http = TestBed.inject(HttpClient);
    const controller = TestBed.inject(HttpTestingController);

    const pending = firstValueFrom(http.get('/runtime-config.json'));
    const req = controller.expectOne('/runtime-config.json');
    req.flush({});
    await pending;
    controller.verify();
  });

  it('keeps /api/ paths relative when API_BASE_URL is empty', () => {
    expect(resolveApiUrl('/api/runs', '')).toBe('/api/runs');
    expect(
      resolveApiUrl('assets/audio/audio-manifest.json', 'https://meowmeta-api.thephung.io.vn'),
    ).toBe('assets/audio/audio-manifest.json');
  });
});
