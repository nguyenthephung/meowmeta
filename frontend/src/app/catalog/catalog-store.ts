import { httpResource } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { parseCatalog } from './catalog-parser';

@Injectable({ providedIn: 'root' })
export class CatalogStore {
  readonly catalog = httpResource(() => '/api/catalog', { parse: parseCatalog });
}
