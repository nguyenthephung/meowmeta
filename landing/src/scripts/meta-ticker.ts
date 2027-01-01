interface ParsedMetaSummary {
  readonly topClass: string;
  readonly topWinRatePct: number;
  readonly totalBattles: number | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeWinRate(raw: number): number {
  return raw > 0 && raw <= 1 ? raw * 100 : raw;
}

function parseMetaStats(payload: unknown): ParsedMetaSummary | null {
  const root = asRecord(payload);
  const candidates: unknown[] = Array.isArray(payload)
    ? payload
    : root
      ? ((Array.isArray(root.classes) && root.classes) ||
          (Array.isArray(root.classStats) && root.classStats) ||
          (Array.isArray(root.items) && root.items) ||
          [])
      : [];

  let topClass: string | null = null;
  let topWinRatePct = -1;
  let summedMatches = 0;

  for (const entry of candidates) {
    const row = asRecord(entry);
    if (!row) {
      continue;
    }
    const nameRaw = row.classCode ?? row.classId ?? row.class ?? row.name;
    const rateRaw =
      toFiniteNumber(row.winRatePct) ??
      toFiniteNumber(row.winRate) ??
      toFiniteNumber(row.win_rate);
    const matchesRaw =
      toFiniteNumber(row.totalBattles) ??
      toFiniteNumber(row.totalMatches) ??
      toFiniteNumber(row.matches) ??
      toFiniteNumber(row.battles) ??
      toFiniteNumber(row.picks);

    if (matchesRaw && matchesRaw > 0) {
      summedMatches += matchesRaw;
    }

    if (typeof nameRaw === 'string' && rateRaw !== null) {
      const pct = normalizeWinRate(rateRaw);
      if (pct > topWinRatePct && pct <= 100) {
        topWinRatePct = pct;
        topClass = nameRaw.toUpperCase();
      }
    }
  }

  if (!topClass || topWinRatePct < 0) {
    return null;
  }

  const rootTotal = root
    ? (toFiniteNumber(root.totalBattles) ??
      toFiniteNumber(root.totalMatches) ??
      toFiniteNumber(root.sampleSize) ??
      toFiniteNumber(root.totalGames))
    : null;

  return {
    topClass,
    topWinRatePct,
    totalBattles: rootTotal ?? (summedMatches > 0 ? Math.round(summedMatches / 2) : null),
  };
}

export function initMetaTicker(): void {
  const ticker = document.querySelector<HTMLElement>('[data-meta-ticker]');
  if (!ticker) {
    return;
  }

  const apiUrl = ticker.dataset.apiUrl;
  if (!apiUrl) {
    return;
  }

  try {
    const pageHost = window.location.hostname;
    const apiHost = new URL(apiUrl).hostname;
    const isLocalPreview = pageHost === 'localhost' || pageHost === '127.0.0.1';
    const isLocalApi = apiHost === 'localhost' || apiHost === '127.0.0.1';
    if (isLocalPreview && !isLocalApi) {
      return;
    }
  } catch {
    return;
  }

  const dot = ticker.querySelector<HTMLElement>('[data-ticker-dot]');
  const statusEl = ticker.querySelector<HTMLElement>('[data-ticker-status]');
  const leadEl = ticker.querySelector<HTMLElement>('[data-ticker-lead]');
  const battlesEl = ticker.querySelector<HTMLElement>('[data-ticker-battles]');

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 3000);

  void fetch(`${apiUrl}/api/meta/stats`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        return null;
      }
      return (await response.json()) as unknown;
    })
    .then((json) => {
      const summary = parseMetaStats(json);
      if (!summary) {
        return;
      }
      if (dot) {
        dot.className =
          'h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#63c74d]';
      }
      if (statusEl) {
        statusEl.textContent = 'LIVE API';
        statusEl.className =
          'rounded bg-emerald-400/15 px-2 py-0.5 font-pixel text-[10px] text-emerald-400 uppercase';
      }
      if (leadEl) {
        leadEl.textContent = `Dẫn đầu Meta: ${summary.topClass} · ${summary.topWinRatePct.toFixed(1)}% WR`;
      }
      if (battlesEl && summary.totalBattles !== null) {
        battlesEl.textContent = `Tổng trận ghi nhận: ${summary.totalBattles.toLocaleString('vi-VN')} trận · Live Kafka`;
      }
    })
    .catch(() => {})
    .finally(() => {
      window.clearTimeout(timeoutId);
    });
}
