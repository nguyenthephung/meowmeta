import { HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { environment } from '../../environments/environment';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});

export function resolveApiUrl(url: string, baseUrl: string): string {
  if (!url.startsWith('/api/')) {
    return url;
  }
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  return normalizedBase === '' ? url : `${normalizedBase}${url}`;
}

export const apiBaseUrlInterceptor: HttpInterceptorFn = (req, next) => {
  const resolvedUrl = resolveApiUrl(req.url, inject(API_BASE_URL));
  return resolvedUrl === req.url ? next(req) : next(req.clone({ url: resolvedUrl }));
};
