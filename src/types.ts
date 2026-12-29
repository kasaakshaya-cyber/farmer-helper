export type Language = 'en' | 'te';

export type PageRoute =
  | 'home'
  | 'dashboard'
  | 'assistant'
  | 'diagnose'
  | 'weather'
  | 'crops'
  | 'market'
  | 'officers'
  | 'contact'
  | 'login';

export interface DailyForecastItem {
  date: string;
  temp_max: number;
  temp_min: number;
  rain_probability: number;
  precipitation_sum: number;
  wind_speed_max: number;
  weather_code: number;
  condition: string;
  condition_te: string;
}

export interface WeatherWarning {
  severity: 'moderate' | 'high';
  type: string;
  title: string;
  title_te: string;
  message: string;
  message_te: string;
  date?: string;
  is_official_government_alert: false;
}

export interface WeatherPayload {
  location: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone: string;
  source: string;
  fetched_at: string;
  current: {
    temperature: number;
    humidity: number;
    wind_speed: number;
    precipitation: number;
    weather_code: number;
    condition: string;
    condition_te: string;
    rain_probability_today: number;
  };
  forecast: DailyForecastItem[];
  warnings?: WeatherWarning[];
  warnings_disclaimer?: string;
}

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
  commodity?: string;
  variety?: string;
  grade?: string;
  state?: string;
  district?: string;
  market: string;
  arrival_date?: string;
  min_price: number;
  max_price: number;
  modal_price: number;
  unit: string;
  data_source: string;
  data_date: string;
}

export interface MarketComparison {
  crop: string;
  telugu_name?: string;
  data_source: string;
  data_date: string;
  markets: MarketPriceRecord[];
  highest: MarketPriceRecord;
  lowest: MarketPriceRecord;
  spread: number;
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
  language: Language;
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
  language: Language;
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

export interface McpToolLog {
  tool: string;
  arguments: Record<string, unknown>;
  status: 'ok' | 'error';
  summary: string;
  duration_ms: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: Language;
  tool_calls?: McpToolLog[];
  created_at: string;
}
