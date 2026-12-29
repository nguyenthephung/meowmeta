import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

const REPO_ITEMS = join(__dirname, '..', '..', '..', 'catalog', 'items.json');

export function workingTreeItems(): readonly { readonly code: string }[] {
  return JSON.parse(readFileSync(REPO_ITEMS, 'utf8'));
}

/** Serves `catalog/items.json` of the working tree as the items of GET /api/catalog, for a backend still on an older catalog. */
export async function withWorkingTreeItems(page: Page): Promise<void> {
  const items = workingTreeItems();
  await page.route('**/api/catalog', async (route) => {
    const response = await route.fetch();
    return route.fulfill({ response, json: { ...(await response.json()), items } });
  });
}
