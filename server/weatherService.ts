/**
 * Live Open-Meteo Geocoding & Weather Forecast service.
 * Never fabricates live weather data; returns explicit errors when unavailable.
 */

export interface GeocodedPlace {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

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

export interface WeatherResult {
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

const WMO_CODES: Record<number, { en: string; te: string }> = {
  0: { en: 'Clear sky', te: 'నిర్మలమైన ఆకాశం' },
  1: { en: 'Mainly clear', te: 'ప్రధానంగా నిర్మలంగా ఉంటుంది' },
  2: { en: 'Partly cloudy', te: 'పాక్షికంగా మేఘావృతం' },
  3: { en: 'Overcast', te: 'పూర్తిగా మేఘావృతం' },
  45: { en: 'Foggy', te: 'పొగమంచు' },
  48: { en: 'Depositing rime fog', te: 'దట్టమైన పొగమంచు' },
  51: { en: 'Light drizzle', te: 'తేలికపాటి జల్లులు' },
  53: { en: 'Moderate drizzle', te: 'మధ్యస్థ జల్లులు' },
  55: { en: 'Dense drizzle', te: 'దట్టమైన జల్లులు' },
  61: { en: 'Slight rain', te: 'తేలికపాటి వర్షం' },
  63: { en: 'Moderate rain', te: 'మధ్యస్థ వర్షం' },
  65: { en: 'Heavy rain', te: 'భారీ వర్షం' },
  80: { en: 'Slight rain showers', te: 'తేలికపాటి వర్షపు జల్లులు' },
  81: { en: 'Moderate rain showers', te: 'మధ్యస్థ వర్షపు జల్లులు' },
  82: { en: 'Heavy rain showers', te: 'భారీ వర్షపు జల్లులు' },
  95: { en: 'Thunderstorm', te: 'ఉరుములతో కూడిన వర్షం' },
  96: { en: 'Thunderstorm with hail', te: 'వడగళ్ల వానతో ఉరుములు' },
  99: { en: 'Severe thunderstorm with hail', te: 'తీవ్ర వడగళ్ల వాన' },
};

function describeCode(code: number): { en: string; te: string } {
  return WMO_CODES[code] ?? { en: `Weather code ${code}`, te: `వాతావరణ పరిస్థితి (${code})` };
}

// Helpful Telugu-to-English place aliases for Indian farming towns
const PLACE_ALIASES: Record<string, string> = {
  'నరసరావుపేట': 'Narasaraopet',
  'గుంటూరు': 'Guntur',
  'విజయవాడ': 'Vijayawada',
  'చిలకలూరిపేట': 'Chilakaluripet',
  'తెనాలి': 'Tenali',
  'హైదరాబాద్': 'Hyderabad',
  'అమరావతి': 'Amaravati',
  'కర్నూలు': 'Kurnool',
  'వరంగల్': 'Warangal',
  'నెల్లూరు': 'Nellore',
  'తిరుపతి': 'Tirupati',
  'మైలవరం': 'Mylavaram',
  'విశాఖపట్నం': 'Visakhapatnam',
  'కాకినాడ': 'Kakinada',
};

function normalizePlace(place: string): string {
  const trimmed = place.trim();
  for (const [te, en] of Object.entries(PLACE_ALIASES)) {
    if (trimmed.includes(te)) return en;
  }
  return trimmed;
}

const GEO_CACHE = new Map<string, { value: GeocodedPlace; expires: number }>();
const WEATHER_CACHE = new Map<string, { value: WeatherResult; expires: number }>();

export async function geocodePlace(place: string): Promise<GeocodedPlace> {
  const clean = normalizePlace(place);
  if (!clean || clean.length < 2) {
    throw new Error('Please provide a valid town, mandal, or city name.');
  }

  const cacheKey = clean.toLowerCase();
  const cached = GEO_CACHE.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return cached.value;
  }

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=5&language=en&format=json`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(4500) });
  if (!resp.ok) {
    throw new Error(`Geocoding service unavailable (HTTP ${resp.status}).`);
  }
  const data = (await resp.json()) as {
    results?: Array<{
      name: string;
      admin1?: string;
      country?: string;
      country_code?: string;
      latitude: number;
      longitude: number;
      timezone?: string;
    }>;
  };

  if (!data.results || data.results.length === 0) {
    throw new Error(`Location "${place}" was not found. Please check the spelling or try a nearby district town like Guntur, Narasaraopet, or Vijayawada.`);
  }

  // Prefer India results when multiple countries match
  const best = data.results.find((r) => r.country_code === 'IN') ?? data.results[0];
  const resolved: GeocodedPlace = {
    name: best.name,
    admin1: best.admin1,
    country: best.country,
    latitude: best.latitude,
    longitude: best.longitude,
    timezone: best.timezone ?? 'Asia/Kolkata',
  };
  GEO_CACHE.set(cacheKey, { value: resolved, expires: Date.now() + 30 * 60 * 1000 });
  return resolved;
}

export async function fetchWeatherForPlace(place: string, days = 7): Promise<WeatherResult> {
  const safeDays = Math.min(Math.max(Math.round(days), 1), 7);
  const wxCacheKey = `${normalizePlace(place).toLowerCase()}:${safeDays}`;
  const cachedWx = WEATHER_CACHE.get(wxCacheKey);
  if (cachedWx && cachedWx.expires > Date.now()) {
    return cachedWx.value;
  }

  const geo = await geocodePlace(place);

  const params = new URLSearchParams({
    latitude: String(geo.latitude),
    longitude: String(geo.longitude),
    current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
    timezone: geo.timezone || 'auto',
    forecast_days: String(safeDays),
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(4500) });
  if (!resp.ok) {
    throw new Error(`Open-Meteo weather API returned HTTP ${resp.status}. Please try again shortly.`);
  }

  const data = (await resp.json()) as {
    timezone?: string;
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      precipitation?: number;
      weather_code?: number;
      wind_speed_10m?: number;
    };
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_sum?: number[];
      precipitation_probability_max?: number[];
      wind_speed_10m_max?: number[];
    };
  };

  if (!data.current || !data.daily?.time) {
    throw new Error('Weather data from Open-Meteo was incomplete for this location.');
  }

  const forecast: DailyForecastItem[] = data.daily.time.map((date, idx) => {
    const code = data.daily?.weather_code?.[idx] ?? 0;
    const desc = describeCode(code);
    return {
      date,
      temp_max: Math.round((data.daily?.temperature_2m_max?.[idx] ?? 0) * 10) / 10,
      temp_min: Math.round((data.daily?.temperature_2m_min?.[idx] ?? 0) * 10) / 10,
      rain_probability: Math.round(data.daily?.precipitation_probability_max?.[idx] ?? 0),
      precipitation_sum: Math.round((data.daily?.precipitation_sum?.[idx] ?? 0) * 10) / 10,
      wind_speed_max: Math.round((data.daily?.wind_speed_10m_max?.[idx] ?? 0) * 10) / 10,
      weather_code: code,
      condition: desc.en,
      condition_te: desc.te,
    };
  });

  const currentCode = data.current.weather_code ?? 0;
  const currentDesc = describeCode(currentCode);

  const weatherPayload: WeatherResult = {
    location: geo.name,
    admin1: geo.admin1,
    country: geo.country,
    latitude: geo.latitude,
    longitude: geo.longitude,
    timezone: data.timezone ?? geo.timezone ?? 'Asia/Kolkata',
    source: 'Open-Meteo Live Weather API',
    fetched_at: new Date().toISOString(),
    current: {
      temperature: Math.round((data.current.temperature_2m ?? 0) * 10) / 10,
      humidity: Math.round(data.current.relative_humidity_2m ?? 0),
      wind_speed: Math.round((data.current.wind_speed_10m ?? 0) * 10) / 10,
      precipitation: Math.round((data.current.precipitation ?? 0) * 10) / 10,
      weather_code: currentCode,
      condition: currentDesc.en,
      condition_te: currentDesc.te,
      rain_probability_today: forecast[0]?.rain_probability ?? 0,
    },
    forecast,
  };
  WEATHER_CACHE.set(wxCacheKey, { value: weatherPayload, expires: Date.now() + 10 * 60 * 1000 });
  return weatherPayload;
}

export function deriveWeatherWarnings(weather: WeatherResult): WeatherWarning[] {
  const warnings: WeatherWarning[] = [];

  for (const day of weather.forecast.slice(0, 3)) {
    if (day.precipitation_sum >= 20 || day.rain_probability >= 70) {
      warnings.push({
        severity: day.precipitation_sum >= 35 ? 'high' : 'moderate',
        type: 'rain',
        title: `Heavy rain likelihood on ${day.date}`,
        title_te: `${day.date} నాడు భారీ వర్షం సూచన`,
        message: `Forecast shows ${day.rain_probability}% rain probability (${day.precipitation_sum} mm). Keep field drainage clear and postpone unnecessary irrigation.`,
        message_te: `${day.rain_probability}% వర్షం అవకాశం (${day.precipitation_sum} మి.మీ.) ఉంది. పొలంలో నీటి పారుదల కాలువలు శుభ్రంగా ఉంచండి మరియు అనవసరపు నీటి తడులు వాయిదా వేయండి.`,
        date: day.date,
        is_official_government_alert: false,
      });
    }
    if (day.wind_speed_max >= 30) {
      warnings.push({
        severity: day.wind_speed_max >= 45 ? 'high' : 'moderate',
        type: 'wind',
        title: `Strong winds expected on ${day.date}`,
        title_te: `${day.date} నాడు బలమైన గాలుల హెచ్చరిక`,
        message: `Peak winds up to ${day.wind_speed_max} km/h. Secure nursery covers, trellises, and avoid aerial sprays.`,
        message_te: `గాలి వేగం గంటకు ${day.wind_speed_max} కి.మీ. వరకు ఉండే అవకాశం ఉంది. నారుమడి కవర్లు, కర్రల ఆధారాలు బలంగా ఉంచండి.`,
        date: day.date,
        is_official_government_alert: false,
      });
    }
    if (day.temp_max >= 38) {
      warnings.push({
        severity: day.temp_max >= 41 ? 'high' : 'moderate',
        type: 'heat',
        title: `High daytime heat on ${day.date}`,
        title_te: `${day.date} నాడు అధిక ఎండ హెచ్చరిక`,
        message: `Daytime high may reach ${day.temp_max}°C. Monitor soil moisture closely and plan farm work during cooler morning hours.`,
        message_te: `పగటి ఉష్ణోగ్రత ${day.temp_max}°C వరకు చేరవచ్చు. నేల తేమను గమనించి ఉదయం వేళల్లో పొలం పనులు చేసుకోండి.`,
        date: day.date,
        is_official_government_alert: false,
      });
    }
  }

  return warnings;
}
