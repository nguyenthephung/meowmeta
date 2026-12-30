import { CLASS_CODES, type ClassCode, type ItemCode } from '../api/contract';
import { MAX_HEARTS } from '../api/contract-limits';
import type { CatalogPiece, GameCatalog } from '../catalog/catalog-parser';
import { effectLines } from '../catalog/effect-text';
export interface StarterPieceView {
  readonly code: ItemCode;
  readonly name: string;
}
export interface ClassCardView {
  readonly code: ClassCode;
  readonly name: string;
  readonly bag: StarterPieceView;
  readonly bagPassive: string;
  readonly starters: readonly StarterPieceView[];
  readonly hp: number;
  readonly hearts: number;
  readonly roundOneGold: number;
  readonly interestCap: number;
}
function pieceView({ code, name }: CatalogPiece): StarterPieceView {
  return { code, name: name.vi };
}
export function classCardView(catalog: GameCatalog, classCode: ClassCode): ClassCardView {
  const heroClass = catalog.classes.get(classCode);
  if (heroClass === undefined) throw new Error(`the catalog has no class ${classCode}`);
  const { heroHp, roundGold, interest } = catalog.rules;
  return {
    code: classCode,
    name: heroClass.name.vi,
    bag: pieceView(heroClass.starterBag),
    bagPassive: effectLines(heroClass.starterBag.effects).join('; '),
    starters: heroClass.starterItems.map(pieceView),
    hp: heroHp.base,
    hearts: MAX_HEARTS,
    roundOneGold: roundGold.base + Math.min(1, roundGold.roundCap),
    interestCap: interest.classCap.get(classCode) ?? interest.cap,
  };
}
export function steppedClass(classCode: ClassCode, step: 1 | -1): ClassCode {
  const count = CLASS_CODES.length;
  const next = CLASS_CODES[(CLASS_CODES.indexOf(classCode) + step + count) % count];
  if (next === undefined) throw new Error(`no class ${step} from ${classCode}`);
  return next;
}
