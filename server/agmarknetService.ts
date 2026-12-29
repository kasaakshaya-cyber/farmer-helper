/**
 * Official Government of India AGMARKNET Daily Price API integration (data.gov.in).
 * Dataset: Current Daily Price of Various Commodities from Various Markets (Mandi)
 * Resource ID: 9ef84268-d588-465a-a308-a864a43d0070
 *
 * Security: AGMARKNET_API_KEY is read strictly from server-side process.env.
 * Never fabricates live market prices on failure.
 */

const AGMARKNET_ENDPOINT =
  'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070';
const STATE_NAME = 'Andhra Pradesh';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes server-side cache
const FETCH_TIMEOUT_MS = 12_000;

export class AgmarknetUnavailableError extends Error {
  public readonly reason: 'api_key_missing' | 'invalid_api_key' | 'upstream_error' | 'invalid_response';
  constructor(
    reason: 'api_key_missing' | 'invalid_api_key' | 'upstream_error' | 'invalid_response',
    message = 'Live market data temporarily unavailable'
  ) {
    super(message);
    this.name = 'AgmarknetUnavailableError';
    this.reason = reason;
  }
}

export interface AgmarknetRawRecord {
  state?: string;
  district?: string;
  market?: string;
  commodity?: string;
  variety?: string;
  grade?: string;
  arrival_date?: string;
  min_price?: string | number;
  max_price?: string | number;
  modal_price?: string | number;
}

export interface LiveMarketPriceRecord {
  crop: string;
  commodity: string;
  variety: string;
  grade: string;
  state: string;
  district: string;
  market: string;
  arrival_date: string;
  min_price: number;
  max_price: number;
  modal_price: number;
  unit: string;
  data_source: string;
  data_date: string;
}

export interface LiveMarketComparison {
  crop: string;
  data_source: string;
  data_date: string;
  markets: LiveMarketPriceRecord[];
  highest: LiveMarketPriceRecord;
  lowest: LiveMarketPriceRecord;
  spread: number;
}

interface CacheEntry {
  records: LiveMarketPriceRecord[];
  lastUpdated: string;
  upstreamUpdatedDate?: string;
  expiresAt: number;
}

let apCache: CacheEntry | null = null;

// Verified AGMARKNET commodity mapping for the 6 supported Panta Mitra crops
const CROP_MATCHERS: Array<{ canonical: string; aliases: string[]; match: (commodity: string) => boolean }> = [
  {
    canonical: 'Chilli',
    aliases: ['chilli', 'chili', 'mirchi', 'మిర్చి', 'dry chillies', 'green chilli'],
    match: (c) => c.includes('chilli') || c.includes('chili'),
  },
  {
    canonical: 'Cotton',
    aliases: ['cotton', 'patti', 'పత్తి'],
    match: (c) => c.includes('cotton'),
  },
  {
    canonical: 'Paddy',
    aliases: ['paddy', 'rice', 'vari', 'వరి', 'paddy(dhan)(common)'],
    match: (c) => c.includes('paddy') || c.includes('dhan'),
  },
  {
    canonical: 'Maize',
    aliases: ['maize', 'corn', 'మొక్కజొన్న'],
    match: (c) => c.includes('maize'),
  },
  {
    canonical: 'Groundnut',
    aliases: ['groundnut', 'ground nut', 'peanut', 'వేరుశనగ'],
    match: (c) => c.includes('groundnut') || c.includes('ground nut'),
  },
  {
    canonical: 'Tomato',
    aliases: ['tomato', 'టమాట', 'టొమాటో'],
    match: (c) => c.includes('tomato'),
  },
];

export function normalizeCanonicalCrop(query: string): string | null {
  const q = query.trim().toLowerCase();
  if (!q || q === 'all') return null;
  for (const item of CROP_MATCHERS) {
    if (item.aliases.some((a) => q === a || q.includes(a))) {
      return item.canonical;
    }
  }
  return null;
}

function mapAgmarknetCommodityToCrop(commodity: string): string | null {
  const lower = commodity.trim().toLowerCase();
  for (const item of CROP_MATCHERS) {
    if (item.match(lower)) {
      return item.canonical;
    }
  }
  return null;
}

function parsePrice(value: string | number | undefined): number {
  const num = typeof value === 'number' ? value : Number(String(value ?? '').replace(/,/g, '').trim());
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
}

function normalizeRecords(rawRecords: AgmarknetRawRecord[]): LiveMarketPriceRecord[] {
  const normalized: LiveMarketPriceRecord[] = [];
  for (const r of rawRecords) {
    const state = String(r.state ?? '').trim();
    if (state && state.toLowerCase() !== STATE_NAME.toLowerCase()) continue;

    const commodity = String(r.commodity ?? '').trim();
    const mappedCrop = mapAgmarknetCommodityToCrop(commodity);
    if (!mappedCrop) continue;

    const min_price = parsePrice(r.min_price);
    const max_price = parsePrice(r.max_price);
    const modal_price = parsePrice(r.modal_price);
    if (modal_price === 0 && min_price === 0 && max_price === 0) continue;

    const arrival_date = String(r.arrival_date ?? '').trim() || 'N/A';
    normalized.push({
      crop: mappedCrop,
      commodity,
      variety: String(r.variety ?? '').trim(),
      grade: String(r.grade ?? '').trim(),
      state: String(r.state ?? STATE_NAME).trim(),
      district: String(r.district ?? '').trim() || 'Unknown',
      market: String(r.market ?? '').trim() || 'Unknown',
      arrival_date,
      min_price,
      max_price,
      modal_price,
      unit: '₹ / Quintal',
      data_source: 'AGMARKNET (data.gov.in)',
      data_date: arrival_date,
    });
  }
  return normalized;
}

export async function fetchAndhraPradeshPrices(forceRefresh = false): Promise<{
  records: LiveMarketPriceRecord[];
  lastUpdated: string;
  upstreamUpdatedDate?: string;
}> {
  const apiKey = (process.env.AGMARKNET_API_KEY ?? '')
    .trim()
    .replace(/^["']+|["']+$/g, '');
  if (!apiKey || apiKey === 'MY_AGMARKNET_API_KEY') {
    throw new AgmarknetUnavailableError('api_key_missing');
  }

  if (!forceRefresh && apCache && apCache.expiresAt > Date.now()) {
    return {
      records: apCache.records,
      lastUpdated: apCache.lastUpdated,
      upstreamUpdatedDate: apCache.upstreamUpdatedDate,
    };
  }

  const allRawRecords: AgmarknetRawRecord[] = [];
  let offset = 0;
  const pageSize = 1000;
  let upstreamUpdatedDate: string | undefined;

  while (offset < 5000) {
    const params = new URLSearchParams({
      'api-key': apiKey,
      format: 'json',
      limit: String(pageSize),
      offset: String(offset),
      'filters[state.keyword]': STATE_NAME,
    });

    const url = `${AGMARKNET_ENDPOINT}?${params.toString()}`;
    let resp: Response;
    try {
      resp = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch (err) {
      console.error('[AGMARKNET] Fetch error:', err instanceof Error ? err.message : err);
      throw new AgmarknetUnavailableError('upstream_error');
    }

    if (!resp.ok) {
      console.error(`[AGMARKNET] Upstream HTTP ${resp.status}`);
      if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
        throw new AgmarknetUnavailableError('invalid_api_key');
      }
      throw new AgmarknetUnavailableError('upstream_error');
    }

    let data: {
      records?: AgmarknetRawRecord[];
      updated_date?: string;
      total?: number;
      message?: string;
    };
    try {
      data = (await resp.json()) as typeof data;
    } catch {
      throw new AgmarknetUnavailableError('invalid_response');
    }

    if (!Array.isArray(data.records)) {
      throw new AgmarknetUnavailableError('invalid_response');
    }

    if (!upstreamUpdatedDate && data.updated_date) {
      upstreamUpdatedDate = String(data.updated_date);
    }

    allRawRecords.push(...data.records);
    const total = Number(data.total ?? allRawRecords.length);
    if (data.records.length < pageSize || allRawRecords.length >= total) {
      break;
    }
    offset += pageSize;
  }

  const records = normalizeRecords(allRawRecords);
  const lastUpdated = new Date().toISOString();

  apCache = {
    records,
    lastUpdated,
    upstreamUpdatedDate,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };

  return { records, lastUpdated, upstreamUpdatedDate };
}

export async function queryLiveMarkets(options: {
  crop?: string;
  district?: string;
  market?: string;
  forceRefresh?: boolean;
}) {
  const { records, lastUpdated, upstreamUpdatedDate } = await fetchAndhraPradeshPrices(
    Boolean(options.forceRefresh)
  );

  const availableDistricts = Array.from(new Set(records.map((r) => r.district))).sort();
  const availableMarkets = Array.from(new Set(records.map((r) => r.market))).sort();

  let filtered = records;
  const canonicalCrop = options.crop ? normalizeCanonicalCrop(options.crop) : null;
  if (options.crop && options.crop.toLowerCase() !== 'all') {
    if (canonicalCrop) {
      filtered = filtered.filter((r) => r.crop.toLowerCase() === canonicalCrop.toLowerCase());
    } else {
      const q = options.crop.trim().toLowerCase();
      filtered = filtered.filter(
        (r) => r.commodity.toLowerCase().includes(q) || r.crop.toLowerCase().includes(q)
      );
    }
  }

  const districtFilter = options.district?.trim();
  if (districtFilter && districtFilter.toLowerCase() !== 'all') {
    const df = districtFilter.toLowerCase();
    filtered = filtered.filter((r) => r.district.toLowerCase() === df);
  }

  const marketFilter = options.market?.trim();
  if (marketFilter && marketFilter.toLowerCase() !== 'all') {
    const mf = marketFilter.toLowerCase();
    filtered = filtered.filter((r) => r.market.toLowerCase().includes(mf));
  }

  // Sort by highest modal price first for quick comparison
  filtered = [...filtered].sort((a, b) => b.modal_price - a.modal_price);

  let comparison: LiveMarketComparison | null = null;
  if (canonicalCrop && filtered.length > 0) {
    // Aggregate best representative record per market for clean bar chart comparison
    const byMarket = new Map<string, LiveMarketPriceRecord>();
    for (const row of filtered) {
      const key = `${row.market} (${row.district})`;
      const existing = byMarket.get(key);
      if (!existing || row.modal_price > existing.modal_price) {
        byMarket.set(key, row);
      }
    }
    const marketRows = Array.from(byMarket.values()).sort((a, b) => b.modal_price - a.modal_price);
    comparison = {
      crop: canonicalCrop,
      data_source: 'AGMARKNET (data.gov.in)',
      data_date: marketRows[0]?.arrival_date || lastUpdated.slice(0, 10),
      markets: marketRows,
      highest: marketRows[0],
      lowest: marketRows[marketRows.length - 1],
      spread: marketRows[0].modal_price - marketRows[marketRows.length - 1].modal_price,
    };
  }

  return {
    data_source: 'AGMARKNET (data.gov.in)',
    state: STATE_NAME,
    last_updated: lastUpdated,
    upstream_updated_date: upstreamUpdatedDate,
    data_date: filtered[0]?.arrival_date || lastUpdated.slice(0, 10),
    available_districts: availableDistricts,
    available_markets: availableMarkets,
    prices: filtered,
    comparison,
  };
}
