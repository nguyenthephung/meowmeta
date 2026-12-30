const MASK_64 = (1n << 64n) - 1n;
const GOLDEN_GAMMA = 0x9e3779b97f4a7c15n;
const MIX_1 = 0xbf58476d1ce4e5b9n;
const MIX_2 = 0x94d049bb133111ebn;
const LANES_PER_DRAW = 4;
const LANE_MASK = 0xffffn;
const LANE_BITS = 16n;
export interface RandomInts {
  /** Uniform-ish integer in [min, max] from the next 16-bit lane; needs max - min <= 65535. */
  int(min: number, max: number): number;
}
export function eventSeed(battleSeed: string, eventIndex: number): bigint {
  return BigInt.asUintN(64, BigInt(battleSeed)) ^ BigInt(eventIndex);
}
export function splitMix64(seed: bigint): RandomInts {
  let state = BigInt.asUintN(64, seed);
  let draw = 0n;
  let lanesLeft = 0;
  const nextLane = (): number => {
    if (lanesLeft === 0) {
      state = (state + GOLDEN_GAMMA) & MASK_64;
      let z = state;
      z = ((z ^ (z >> 30n)) * MIX_1) & MASK_64;
      z = ((z ^ (z >> 27n)) * MIX_2) & MASK_64;
      draw = z ^ (z >> 31n);
      lanesLeft = LANES_PER_DRAW;
    }
    const lane = Number(draw & LANE_MASK);
    draw >>= LANE_BITS;
    lanesLeft -= 1;
    return lane;
  };
  return {
    int: (min, max) => min + (nextLane() % (max - min + 1)),
  };
}
