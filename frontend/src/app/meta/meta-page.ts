import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  META_OPPONENT_KINDS,
  type ClassCode,
  type ItemCode,
  type MetaOpponentKind,
  type SubclassCode,
} from '../api/contract';
import { MetaApi, type MetaStats } from '../api/meta-api';
import { RunRejected } from '../api/run-api';
import { CatalogStore } from '../catalog/catalog-store';
import { META_TEXT } from '../i18n/strings.vi';
import { spriteSrc } from '../shop/piece-style';
import { subclassName } from '../subclass-select/subclass-view';

const DEFAULT_GRAFANA_URL = 'http://localhost:3000';
const GRAFANA_META_NAME = 'meowmeta-grafana-url';
const RUNTIME_CONFIG_PATH = '/runtime-config.json';
const HIGH_WINRATE_PERMILLE = 550;
const MID_WINRATE_PERMILLE = 450;

type MetaLoadState =
  | { readonly kind: 'LOADING' }
  | { readonly kind: 'READY'; readonly stats: MetaStats }
  | { readonly kind: 'FAILED'; readonly message: string };

export function readGrafanaUrl(document: Document): string {
  const meta = document.querySelector(`meta[name="${GRAFANA_META_NAME}"]`);
  const content = meta?.getAttribute('content')?.trim() ?? '';
  if (content === '' || content.startsWith('__')) {
    return DEFAULT_GRAFANA_URL;
  }
  return content;
}

export function parseRuntimeGrafanaUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'object' || raw === null || !('grafanaUrl' in raw)) {
    return undefined;
  }
  const value = (raw as { readonly grafanaUrl: unknown }).grafanaUrl;
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  if (
    trimmed === '' ||
    trimmed.startsWith('__') ||
    trimmed.includes('${') ||
    (!trimmed.startsWith('http://') && !trimmed.startsWith('https://'))
  ) {
    return undefined;
  }
  return trimmed;
}

export function winrateBarColor(winratePermille: number, lowSample: boolean): string {
  if (lowSample) return '#8b9bb4';
  if (winratePermille >= HIGH_WINRATE_PERMILLE) return '#63c74d';
  if (winratePermille >= MID_WINRATE_PERMILLE) return '#feae34';
  return '#e43b44';
}

@Component({
  selector: 'mm-meta-page',
  imports: [RouterLink],
  templateUrl: './meta-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetaPage {
  private readonly http = inject(HttpClient);
  private readonly metaApi = inject(MetaApi);
  private readonly catalog = inject(CatalogStore).catalog;
  protected readonly grafanaUrl = signal<string>(readGrafanaUrl(inject(DOCUMENT)));
  protected readonly text = META_TEXT;
  protected readonly filters = META_OPPONENT_KINDS;
  protected readonly opponentKind = signal<MetaOpponentKind>('ALL');
  protected readonly loadState = signal<MetaLoadState>({ kind: 'LOADING' });
  protected readonly spriteOf = spriteSrc;

  private requestSeq = 0;

  protected readonly stats = computed(() => {
    const state = this.loadState();
    return state.kind === 'READY' ? state.stats : undefined;
  });

  protected readonly classRows = computed(() => {
    const stats = this.stats();
    if (stats === undefined) return [];
    const catalog = this.catalog.hasValue() ? this.catalog.value() : undefined;
    return stats.classes.map((row) => {
      const lowSample = row.battles < stats.minSamples;
      return {
        ...row,
        name: catalog?.classes.get(row.classCode)?.name.vi ?? row.classCode,
        sprite: spriteSrc(row.classCode),
        lowSample,
        percentText: META_TEXT.percent(row.winratePermille),
        recordText: META_TEXT.record(row.wins, row.losses, row.draws),
        barWidthPercent: Math.min(100, row.winratePermille / 10),
        barColor: winrateBarColor(row.winratePermille, lowSample),
      };
    });
  });

  protected readonly subclassRows = computed(() => {
    const stats = this.stats();
    if (stats === undefined) return [];
    const catalog = this.catalog.hasValue() ? this.catalog.value() : undefined;
    return stats.subclasses.map((row) => {
      const lowSample = row.battles < stats.minSamples;
      return {
        ...row,
        name: catalog === undefined ? row.subclassCode : subclassName(catalog, row.subclassCode),
        className: catalog?.classes.get(row.classCode)?.name.vi ?? row.classCode,
        sprite: this.subclassSprite(row.subclassCode),
        lowSample,
        percentText: META_TEXT.percent(row.winratePermille),
        recordText: META_TEXT.record(row.wins, row.losses, row.draws),
        barWidthPercent: Math.min(100, row.winratePermille / 10),
        barColor: winrateBarColor(row.winratePermille, lowSample),
      };
    });
  });

  protected readonly craftedRows = computed(() => {
    const stats = this.stats();
    if (stats === undefined) return [];
    const catalog = this.catalog.hasValue() ? this.catalog.value() : undefined;
    return stats.craftedItems.map((row) => {
      const lowSample = row.battles < stats.minSamples;
      return {
        ...row,
        name: catalog?.items.get(row.itemCode)?.name.vi ?? row.itemCode,
        sprite: this.itemSprite(row.itemCode),
        lowSample,
        percentText: META_TEXT.percent(row.winratePermille),
        recordText: META_TEXT.record(row.wins, row.losses, row.draws),
        barWidthPercent: Math.min(100, row.winratePermille / 10),
        barColor: winrateBarColor(row.winratePermille, lowSample),
      };
    });
  });

  constructor() {
    void this.load('ALL');
    void this.loadRuntimeConfig();
  }

  protected selectFilter(kind: MetaOpponentKind): void {
    if (this.opponentKind() === kind && this.loadState().kind === 'READY') return;
    this.opponentKind.set(kind);
    void this.load(kind);
  }

  protected reload(): void {
    void this.load(this.opponentKind());
  }

  protected classLabel(classCode: ClassCode): string {
    return classCode;
  }

  private subclassSprite(code: SubclassCode): string {
    return `assets/sprites/${code}.webp`;
  }

  private itemSprite(code: ItemCode): string {
    return spriteSrc(code);
  }

  private async load(kind: MetaOpponentKind): Promise<void> {
    const seq = ++this.requestSeq;
    this.loadState.set({ kind: 'LOADING' });
    try {
      const stats = await this.metaApi.getMetaStats(kind);
      if (seq !== this.requestSeq) return;
      this.loadState.set({ kind: 'READY', stats });
    } catch (error) {
      if (seq !== this.requestSeq) return;
      const message =
        error instanceof RunRejected && error.code === 'RATE_LIMITED'
          ? META_TEXT.rateLimited
          : META_TEXT.loadFailed;
      this.loadState.set({ kind: 'FAILED', message });
    }
  }

  private async loadRuntimeConfig(): Promise<void> {
    try {
      const raw = await firstValueFrom(this.http.get<unknown>(RUNTIME_CONFIG_PATH));
      const url = parseRuntimeGrafanaUrl(raw);
      if (url !== undefined) {
        this.grafanaUrl.set(url);
      }
    } catch {
      return;
    }
  }
}
