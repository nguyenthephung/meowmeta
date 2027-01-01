import { chaosRun } from '../../../testing/run-fixture';
import { LID_OPEN_DELAY_MS, LID_OPEN_MS, crateLids, keptLids } from './crate-lid';
const shop = chaosRun({
  offers: [
    { code: 'DRIED_FISH', price: 3, rarity: 'EPIC' },
    { code: 'MOTORBIKE_HELMET', price: 5, rarity: 'LEGENDARY', reserved: true },
    { code: 'LEATHER_POUCH', price: 4, rarity: 'GODLY' },
    { code: 'BIRD_EYE_CHILI', price: 4, rarity: 'UNIQUE' },
    undefined,
  ],
}).shop;
describe('crateLids', () => {
  it('covers each fresh EPIC, LEGENDARY and GODLY offer with its rarity lid, never a Reserve slot', () => {
    expect(crateLids(shop)).toEqual([
      {
        slotIndex: 0,
        itemCode: 'DRIED_FISH',
        rarity: 'EPIC',
        src: 'assets/ui/market/crate-lid-epic.webp',
      },
      {
        slotIndex: 2,
        itemCode: 'LEATHER_POUCH',
        rarity: 'GODLY',
        src: 'assets/ui/market/crate-lid-godly.webp',
      },
    ]);
  });
  it('covers nothing on a stall of COMMON and RARE offers', () => {
    expect(crateLids(chaosRun().shop)).toEqual([]);
  });
});
describe('keptLids', () => {
  it('drops the lid of a slot that was bought or rolled to another item', () => {
    const lids = crateLids(shop);
    const rolled = chaosRun({
      offers: [
        { code: 'POP_CAT', price: 4, rarity: 'EPIC' },
        { code: 'MOTORBIKE_HELMET', price: 5, rarity: 'LEGENDARY', reserved: true },
        { code: 'LEATHER_POUCH', price: 4, rarity: 'GODLY' },
        undefined,
        undefined,
      ],
    }).shop;
    expect(keptLids(lids, rolled).map(({ slotIndex }) => slotIndex)).toEqual([2]);
    const soldOut = chaosRun({ offers: [undefined, undefined, undefined, undefined, undefined] });
    expect(keptLids(lids, soldOut.shop)).toEqual([]);
  });
});
describe('lid timing', () => {
  it('opens when the tarp starts its pull-away and leaves the DOM within 400ms of opening', () => {
    expect(LID_OPEN_DELAY_MS).toEqual({ OPEN: 0, SWEEP: 140 });
    expect(LID_OPEN_MS).toBe(320);
    expect(LID_OPEN_MS).toBeLessThanOrEqual(400);
  });
});
