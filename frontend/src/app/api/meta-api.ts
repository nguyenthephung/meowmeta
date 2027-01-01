import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  CLASS_CODES,
  META_OPPONENT_KINDS,
  isItemCode,
  isSubclassCode,
  type ClassCode,
  type ItemCode,
  type MetaOpponentKind,
  type SubclassCode,
} from './contract';
import { PERMILLE } from './contract-limits';
import { JsonReader } from './json-reader';
import { rejectionOf } from './run-api';

interface WinrateRecord {
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly battles: number;
  readonly winratePermille: number;
}

export interface ClassMetaStat extends WinrateRecord {
  readonly classCode: ClassCode;
}

export interface SubclassMetaStat extends WinrateRecord {
  readonly subclassCode: SubclassCode;
  readonly classCode: ClassCode;
}

export interface CraftedItemMetaStat extends WinrateRecord {
  readonly itemCode: ItemCode;
}

export interface MetaStats {
  readonly totalBattles: number;
  readonly minSamples: number;
  readonly opponentKind: MetaOpponentKind;
  readonly cachedAt: string;
  readonly classes: readonly ClassMetaStat[];
  readonly subclasses: readonly SubclassMetaStat[];
  readonly craftedItems: readonly CraftedItemMetaStat[];
}

function parseWinrateRecord(json: JsonReader): WinrateRecord {
  return {
    wins: json.field('wins').int({ min: 0 }),
    losses: json.field('losses').int({ min: 0 }),
    draws: json.field('draws').int({ min: 0 }),
    battles: json.field('battles').int({ min: 0 }),
    winratePermille: json.field('winratePermille').int({ min: 0, max: PERMILLE }),
  };
}

function parseClassMetaStat(json: JsonReader): ClassMetaStat {
  return {
    classCode: json.field('classCode').oneOf(CLASS_CODES),
    ...parseWinrateRecord(json),
  };
}

function parseSubclassMetaStat(json: JsonReader): SubclassMetaStat {
  return {
    subclassCode: json.field('subclassCode').branded(isSubclassCode, 'a SubclassCode'),
    classCode: json.field('classCode').oneOf(CLASS_CODES),
    ...parseWinrateRecord(json),
  };
}

function parseCraftedItemMetaStat(json: JsonReader): CraftedItemMetaStat {
  return {
    itemCode: json.field('itemCode').branded(isItemCode, 'an ItemCode'),
    ...parseWinrateRecord(json),
  };
}

export function parseMetaStats(value: unknown): MetaStats {
  const json = new JsonReader(value);
  return {
    totalBattles: json.field('totalBattles').int({ min: 0 }),
    minSamples: json.field('minSamples').int({ min: 0 }),
    opponentKind: json.field('opponentKind').oneOf(META_OPPONENT_KINDS),
    cachedAt: json.field('cachedAt').nonEmptyString(),
    classes: json.field('classes').array(parseClassMetaStat),
    subclasses: json.field('subclasses').array(parseSubclassMetaStat),
    craftedItems: json.field('craftedItems').array(parseCraftedItemMetaStat),
  };
}

@Injectable({ providedIn: 'root' })
export class MetaApi {
  private readonly http = inject(HttpClient);

  async getMetaStats(opponentKind: MetaOpponentKind = 'ALL'): Promise<MetaStats> {
    try {
      const response = await firstValueFrom(
        this.http.get<unknown>('/api/meta/stats', { params: { opponentKind } }),
      );
      return parseMetaStats(response);
    } catch (error) {
      throw rejectionOf(error);
    }
  }
}
