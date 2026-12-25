import { httpResource } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { parseCatalog } from './catalog-parser';

/** `GET /api/catalog`, fetched once per app session on first injection and parsed at the boundary. */
@Injectable({ providedIn: 'root' })
export class CatalogStore {
  readonly catalog = httpResource(() => '/api/catalog', { parse: parseCatalog });
}
