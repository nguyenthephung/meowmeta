import bags from '../../../catalog/bags.json';
import classes from '../../../catalog/classes.json';
import items from '../../../catalog/items.json';
import recipes from '../../../catalog/recipes.json';
import rules from '../../../catalog/rules.json';
import { isInstanceId, isItemCode, type InstanceId, type ItemCode } from '../app/api/contract';
import { parseCatalog, type BagDef, type ItemDef } from '../app/catalog/catalog-parser';

export const catalogDocument = { items, bags, recipes, classes, rules };

export const realCatalog = parseCatalog(catalogDocument);

export function itemCode(value: string): ItemCode {
  if (!isItemCode(value)) throw new Error(`not an ItemCode: ${value}`);
  return value;
}

export function instanceId(value: string): InstanceId {
  if (!isInstanceId(value)) throw new Error(`not an InstanceId: ${value}`);
  return value;
}

export function catalogItem(code: string): ItemDef {
  const item = realCatalog.items.get(itemCode(code));
  if (item === undefined) throw new Error(`catalog has no item ${code}`);
  return item;
}

export function catalogBag(code: string): BagDef {
  const bag = realCatalog.bags.get(itemCode(code));
  if (bag === undefined) throw new Error(`catalog has no bag ${code}`);
  return bag;
}
