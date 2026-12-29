import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface GrowthStage {
  stage: string;
  stage_te: string;
  days: string;
  note: string;
}

export interface CropRecord {
  id: string;
  name: string;
  telugu_name: string;
  season: string;
  seasons: string[];
  suitable_soil: string;
  suitable_soil_te: string;
  soil_types: string[];
  water_requirement: string;
  water_requirement_te: string;
  duration_days: string;
  duration_te: string;
  summary: string;
  summary_te: string;
  common_issues: string[];
  common_issues_te: string[];
  growth_stages: GrowthStage[];
}

export interface MarketPriceRecord {
  crop: string;
  market: string;
  min_price: number;
  max_price: number;
  modal_price: number;
  unit: string;
  data_source: string;
  data_date: string;
}

export interface OfficerRecord {
  id: string;
  district: string;
  mandal: string;
  officer_name: string;
  designation: string;
  office_address: string;
  contact_number: string;
  is_demo: boolean;
}

export interface FarmerRecord {
  id: string;
  name: string;
  village: string;
  language: 'en' | 'te';
  crops: string[];
  updated_at: string;
}

export interface FieldRecord {
  id: string;
  farmer_id: string;
  crop: string;
  soil_type: string;
  sowing_date: string;
}

export interface DiagnosisResultJson {
  crop: string;
  likely_problem: string;
  confidence: number;
  weather_note: string;
  next_steps: string[];
  language: 'en' | 'te';
  low_confidence_warning: boolean;
  symptom_summary?: string;
}

export interface DiagnosisRecord {
  id: string;
  field_id: string | null;
  village?: string;
  soil_type?: string;
  image_url: string;
  result_json: DiagnosisResultJson;
  created_at: string;
}

export interface DatabaseState {
  data_notice: string;
  data_date: string;
  crops: CropRecord[];
  markets: string[];
  market_prices: MarketPriceRecord[];
  officers: OfficerRecord[];
  farmers: FarmerRecord[];
  fields: FieldRecord[];
  diagnoses: DiagnosisRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'backend', 'data');
const SEED_PATH = path.join(DATA_DIR, 'sample_data.json');
const RUNTIME_PATH = path.join(DATA_DIR, 'runtime_db.json');

let cachedDb: DatabaseState | null = null;

function loadDb(): DatabaseState {
  if (cachedDb) return cachedDb;
  if (fs.existsSync(RUNTIME_PATH)) {
    const raw = fs.readFileSync(RUNTIME_PATH, 'utf-8');
    cachedDb = JSON.parse(raw) as DatabaseState;
    return cachedDb;
  }
  const seedRaw = fs.readFileSync(SEED_PATH, 'utf-8');
  cachedDb = JSON.parse(seedRaw) as DatabaseState;
  persistDb();
  return cachedDb;
}

function persistDb(): void {
  if (!cachedDb) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(RUNTIME_PATH, JSON.stringify(cachedDb, null, 2), 'utf-8');
  } catch {
    // Graceful fallback if filesystem is read-only
  }
}

export function getDatabase(): DatabaseState {
  return loadDb();
}

const CROP_ALIASES: Record<string, string> = {
  'మిర్చి': 'chilli',
  'mirchi': 'chilli',
  'chilli': 'chilli',
  'chili': 'chilli',
  'పత్తి': 'cotton',
  'patti': 'cotton',
  'cotton': 'cotton',
  'వరి': 'paddy',
  'vari': 'paddy',
  'rice': 'paddy',
  'paddy': 'paddy',
  'మొక్కజొన్న': 'maize',
  'corn': 'maize',
  'maize': 'maize',
  'వేరుశనగ': 'groundnut',
  'peanut': 'groundnut',
  'groundnut': 'groundnut',
  'టమాట': 'tomato',
  'టొమాటో': 'tomato',
  'tomato': 'tomato',
};

const MARKET_ALIASES: Record<string, string> = {
  'గుంటూరు': 'Guntur',
  'guntur': 'Guntur',
  'విజయవాడ': 'Vijayawada',
  'vijayawada': 'Vijayawada',
  'చిలకలూరిపేట': 'Chilakaluripet',
  'chilakaluripet': 'Chilakaluripet',
};

const MANDAL_ALIASES: Record<string, string> = {
  'నరసరావుపేట': 'Narasaraopet',
  'చిలకలూరిపేట': 'Chilakaluripet',
  'గుంటూరు': 'Guntur',
  'తెనాలి': 'Tenali',
  'విజయవాడ': 'Vijayawada',
  'మైలవరం': 'Mylavaram',
};

export function findCrop(query: string): CropRecord | undefined {
  const db = loadDb();
  const q = query.trim().toLowerCase();
  const mapped = CROP_ALIASES[q] ?? q;
  return db.crops.find(
    (c) =>
      c.id.toLowerCase() === mapped ||
      c.name.toLowerCase() === mapped ||
      c.name.toLowerCase().includes(mapped) ||
      c.telugu_name.toLowerCase() === q
  );
}

export function normalizeMarketName(query: string): string {
  const q = query.trim().toLowerCase();
  return MARKET_ALIASES[q] ?? query.trim();
}

export function findMarketPrice(cropQuery: string, marketQuery: string): MarketPriceRecord | undefined {
  const db = loadDb();
  const crop = findCrop(cropQuery);
  const marketName = normalizeMarketName(marketQuery).toLowerCase();
  if (!crop) return undefined;
  return db.market_prices.find(
    (m) => m.crop.toLowerCase() === crop.name.toLowerCase() && m.market.toLowerCase() === marketName
  );
}

export function comparePricesForCrop(cropQuery: string) {
  const db = loadDb();
  const crop = findCrop(cropQuery);
  if (!crop) return null;
  const rows = db.market_prices.filter((m) => m.crop.toLowerCase() === crop.name.toLowerCase());
  if (rows.length === 0) return null;
  const sorted = [...rows].sort((a, b) => b.modal_price - a.modal_price);
  return {
    crop: crop.name,
    telugu_name: crop.telugu_name,
    data_source: 'DEMO DATA – NOT LIVE MARKET PRICES',
    data_date: db.data_date,
    markets: rows,
    highest: sorted[0],
    lowest: sorted[sorted.length - 1],
    spread: sorted[0].modal_price - sorted[sorted.length - 1].modal_price,
  };
}

export function findOfficerByMandal(mandalQuery: string): OfficerRecord[] {
  const db = loadDb();
  const raw = mandalQuery.trim();
  const mapped = (MANDAL_ALIASES[raw] ?? raw).toLowerCase();
  return db.officers.filter(
    (o) =>
      o.mandal.toLowerCase() === mapped ||
      o.mandal.toLowerCase().includes(mapped) ||
      o.district.toLowerCase().includes(mapped)
  );
}

export function recommendCropsBySoilAndSeason(soilType: string, season: string): CropRecord[] {
  const db = loadDb();
  const soil = soilType.trim().toLowerCase();
  const sea = season.trim().toLowerCase();
  return db.crops.filter((c) => {
    const soilMatch =
      !soil ||
      soil === 'any' ||
      c.soil_types.some((s) => s.toLowerCase().includes(soil) || soil.includes(s.toLowerCase()));
    const seasonMatch =
      !sea || sea === 'any' || c.seasons.some((s) => s.toLowerCase() === sea);
    return soilMatch && seasonMatch;
  });
}

export function saveFarmerProfile(input: {
  name: string;
  village: string;
  language: 'en' | 'te';
  crops: string[];
}): FarmerRecord {
  const db = loadDb();
  const existing = db.farmers[0];
  const record: FarmerRecord = {
    id: existing?.id ?? `farmer-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name.trim(),
    village: input.village.trim(),
    language: input.language === 'te' ? 'te' : 'en',
    crops: input.crops.map((c) => c.trim()).filter(Boolean).slice(0, 12),
    updated_at: new Date().toISOString(),
  };
  if (existing) {
    db.farmers[0] = record;
  } else {
    db.farmers.push(record);
  }
  persistDb();
  return record;
}

export function addFieldRecord(input: {
  farmer_id?: string;
  crop: string;
  soil_type: string;
  sowing_date: string;
}): FieldRecord {
  const db = loadDb();
  const farmerId = input.farmer_id || db.farmers[0]?.id || 'farmer-1';
  const field: FieldRecord = {
    id: `field-${crypto.randomUUID().slice(0, 8)}`,
    farmer_id: farmerId,
    crop: input.crop.trim(),
    soil_type: input.soil_type.trim(),
    sowing_date: input.sowing_date.trim(),
  };
  db.fields.unshift(field);
  persistDb();
  return field;
}

export function removeFieldRecord(fieldId: string): boolean {
  const db = loadDb();
  const before = db.fields.length;
  db.fields = db.fields.filter((f) => f.id !== fieldId);
  if (db.fields.length !== before) {
    persistDb();
    return true;
  }
  return false;
}

export function addDiagnosisRecord(input: {
  field_id: string | null;
  village?: string;
  soil_type?: string;
  image_url: string;
  result_json: DiagnosisResultJson;
}): DiagnosisRecord {
  const db = loadDb();
  const record: DiagnosisRecord = {
    id: `diag-${crypto.randomUUID().slice(0, 8)}`,
    field_id: input.field_id,
    village: input.village,
    soil_type: input.soil_type,
    image_url: input.image_url,
    result_json: input.result_json,
    created_at: new Date().toISOString(),
  };
  db.diagnoses.unshift(record);
  if (db.diagnoses.length > 30) {
    db.diagnoses = db.diagnoses.slice(0, 30);
  }
  persistDb();
  return record;
}
