/**
 * Genuine Model Context Protocol (MCP) Server + Client integration
 * using @modelcontextprotocol/sdk over InMemoryTransport.
 *
 * Exposes all 9 mandatory Farmer Helper MCP tools + 1 crop recommendation tool.
 * The Gemini AI Agent discovers tools dynamically via mcpClient.listTools()
 * and executes them via mcpClient.callTool().
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  type Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { fetchWeatherForPlace, deriveWeatherWarnings } from './weatherService.js';
import {
  findCrop,
  findOfficerByMandal,
  recommendCropsBySoilAndSeason,
  saveFarmerProfile,
  getDatabase,
} from './db.js';
import { queryLiveMarkets, AgmarknetUnavailableError } from './agmarknetService.js';

export interface McpToolExecutionLog {
  tool: string;
  arguments: Record<string, unknown>;
  status: 'ok' | 'error';
  summary: string;
  duration_ms: number;
}

const TOOL_DEFINITIONS: Tool[] = [
  {
    name: 'get_weather',
    description:
      'Get live current weather and 7-day forecast (temperature, condition, humidity, wind speed, rain probability) for any Indian town, mandal, or city using the Open-Meteo API.',
    inputSchema: {
      type: 'object',
      properties: {
        place: {
          type: 'string',
          description: 'Location name in English or Telugu, e.g., Narasaraopet, Guntur, Vijayawada.',
        },
      },
      required: ['place'],
    },
  },
  {
    name: 'get_crop_info',
    description:
      'Retrieve cultivation knowledge for a crop including growing season, suitable soil, water requirements, duration, and common issues from the agriculture database.',
    inputSchema: {
      type: 'object',
      properties: {
        crop: {
          type: 'string',
          description: 'Crop name (Chilli, Cotton, Paddy, Maize, Groundnut, Tomato) or Telugu name.',
        },
      },
      required: ['crop'],
    },
  },
  {
    name: 'get_market_price',
    description:
      'Retrieve live official AGMARKNET (data.gov.in) minimum, maximum, and modal mandi prices in ₹/Quintal for Andhra Pradesh markets. Returns unavailable message if live API is unreachable.',
    inputSchema: {
      type: 'object',
      properties: {
        crop: { type: 'string', description: 'Crop name, e.g., Chilli, Paddy, Cotton, Maize, Groundnut, Tomato.' },
        market: { type: 'string', description: 'Market or district name in Andhra Pradesh.' },
      },
      required: ['crop', 'market'],
    },
  },
  {
    name: 'find_officer',
    description:
      'Find fictional sample agriculture officer contact details (name, designation, office address, demo phone) by mandal or district.',
    inputSchema: {
      type: 'object',
      properties: {
        mandal: {
          type: 'string',
          description: 'Mandal or district name, e.g., Narasaraopet, Guntur, Chilakaluripet, Tenali, Vijayawada.',
        },
      },
      required: ['mandal'],
    },
  },
  {
    name: 'get_rainfall_forecast',
    description:
      'Get focused daily rainfall probability and precipitation totals (mm) for the next 1 to 7 days for a location using Open-Meteo.',
    inputSchema: {
      type: 'object',
      properties: {
        place: { type: 'string', description: 'Town, mandal, or city name.' },
        days: { type: 'integer', description: 'Number of forecast days (1 to 7). Defaults to 3.' },
      },
      required: ['place'],
    },
  },
  {
    name: 'compare_market_prices',
    description:
      'Compare live official AGMARKNET (data.gov.in) prices for a selected crop across Andhra Pradesh markets, identifying highest and lowest modal prices.',
    inputSchema: {
      type: 'object',
      properties: {
        crop: { type: 'string', description: 'Crop name to compare, e.g., Chilli, Paddy, Cotton, Tomato.' },
      },
      required: ['crop'],
    },
  },
  {
    name: 'get_farming_calendar',
    description:
      'Return crop growth stages and farming calendar activities (nursery/land prep, sowing, vegetative, flowering, irrigation planning, harvesting) for a crop and season.',
    inputSchema: {
      type: 'object',
      properties: {
        crop: { type: 'string', description: 'Crop name.' },
        season: { type: 'string', description: 'Season such as Kharif, Rabi, or Zaid.' },
      },
      required: ['crop'],
    },
  },
  {
    name: 'get_weather_alerts',
    description:
      'Analyze live Open-Meteo forecast thresholds to highlight heavy rain, strong winds, or extreme heat warnings. Explicitly marks them as weather-based warnings, NOT official government alerts.',
    inputSchema: {
      type: 'object',
      properties: {
        place: { type: 'string', description: 'Town, mandal, or city name.' },
      },
      required: ['place'],
    },
  },
  {
    name: 'save_farm_profile',
    description:
      'Save a farmer profile (name, village/place, and selected crops) to the database. Only execute after the user explicitly confirms they want to save their details.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Farmer name.' },
        place: { type: 'string', description: 'Village, mandal, or city name.' },
        crops: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of crops the farmer grows.',
        },
        language: {
          type: 'string',
          description: 'Preferred language code: en or te.',
        },
        confirmed: {
          type: 'boolean',
          description: 'Must be true only after the user explicitly confirmed saving.',
        },
      },
      required: ['name', 'place', 'crops', 'confirmed'],
    },
  },
  {
    name: 'recommend_crops',
    description:
      'Recommend suitable crops based on soil type (Black Soil, Red Soil, Clay Loam, Loamy, Sandy Loam, Alluvial) and growing season (Kharif, Rabi, Zaid).',
    inputSchema: {
      type: 'object',
      properties: {
        soil_type: { type: 'string', description: 'Soil type of the farmer field.' },
        season: { type: 'string', description: 'Season: Kharif, Rabi, or Zaid.' },
      },
      required: ['soil_type', 'season'],
    },
  },
];

async function executeToolLogic(name: string, args: Record<string, unknown>) {
  switch (name) {
    case 'get_weather': {
      const place = String(args.place ?? '').trim();
      const weather = await fetchWeatherForPlace(place, 7);
      return weather;
    }

    case 'get_crop_info': {
      const cropName = String(args.crop ?? '').trim();
      const crop = findCrop(cropName);
      if (!crop) {
        return {
          found: false,
          message: `No crop record found for "${cropName}". Available crops: Chilli, Cotton, Paddy, Maize, Groundnut, Tomato.`,
        };
      }
      return { found: true, crop };
    }

    case 'get_market_price': {
      const cropName = String(args.crop ?? '').trim();
      const market = String(args.market ?? '').trim();
      try {
        const res = await queryLiveMarkets({ crop: cropName, market });
        const best = res.prices[0];
        if (!best) {
          return {
            found: false,
            data_source: 'AGMARKNET (data.gov.in)',
            message: `No live Andhra Pradesh AGMARKNET records found today for "${cropName}" in "${market}".`,
          };
        }
        return {
          found: true,
          ...best,
          last_updated: res.last_updated,
        };
      } catch (err) {
        return {
          found: false,
          unavailable: true,
          data_source: 'AGMARKNET (data.gov.in)',
          reason: err instanceof AgmarknetUnavailableError ? err.reason : 'upstream_error',
          message: 'Live market data temporarily unavailable',
        };
      }
    }

    case 'find_officer': {
      const mandal = String(args.mandal ?? '').trim();
      const matches = findOfficerByMandal(mandal);
      if (matches.length === 0) {
        const all = getDatabase().officers.map((o) => `${o.mandal} (${o.district})`);
        return {
          found: false,
          message: `No sample officer record found for "${mandal}". Available sample mandals: ${all.join(', ')}.`,
        };
      }
      return {
        found: true,
        notice: 'These are clearly labeled fictional sample officer contacts created for demonstration.',
        officers: matches,
      };
    }

    case 'get_rainfall_forecast': {
      const place = String(args.place ?? '').trim();
      const days = Number(args.days ?? 3) || 3;
      const weather = await fetchWeatherForPlace(place, Math.min(Math.max(days, 1), 7));
      return {
        location: weather.location,
        admin1: weather.admin1,
        source: weather.source,
        days_requested: Math.min(Math.max(days, 1), 7),
        rainfall_forecast: weather.forecast.map((d) => ({
          date: d.date,
          rain_probability_pct: d.rain_probability,
          precipitation_mm: d.precipitation_sum,
          condition: d.condition,
          condition_te: d.condition_te,
        })),
      };
    }

    case 'compare_market_prices': {
      const cropName = String(args.crop ?? '').trim();
      try {
        const res = await queryLiveMarkets({ crop: cropName });
        if (!res.comparison) {
          return {
            found: false,
            data_source: 'AGMARKNET (data.gov.in)',
            message: `No live Andhra Pradesh AGMARKNET comparison data found for "${cropName}".`,
          };
        }
        return {
          found: true,
          last_updated: res.last_updated,
          ...res.comparison,
        };
      } catch (err) {
        return {
          found: false,
          unavailable: true,
          data_source: 'AGMARKNET (data.gov.in)',
          reason: err instanceof AgmarknetUnavailableError ? err.reason : 'upstream_error',
          message: 'Live market data temporarily unavailable',
        };
      }
    }

    case 'get_farming_calendar': {
      const cropName = String(args.crop ?? '').trim();
      const season = String(args.season ?? '').trim();
      const crop = findCrop(cropName);
      if (!crop) {
        return {
          found: false,
          message: `No farming calendar found for "${cropName}". Available crops: Chilli, Cotton, Paddy, Maize, Groundnut, Tomato.`,
        };
      }
      return {
        found: true,
        crop: crop.name,
        telugu_name: crop.telugu_name,
        requested_season: season || crop.season,
        supported_seasons: crop.seasons,
        duration_days: crop.duration_days,
        water_requirement: crop.water_requirement,
        growth_stages: crop.growth_stages,
        reference_note: 'General reference agriculture calendar. Adjust sowing timing based on local rainfall and agriculture officer guidance.',
      };
    }

    case 'get_weather_alerts': {
      const place = String(args.place ?? '').trim();
      const weather = await fetchWeatherForPlace(place, 3);
      const warnings = deriveWeatherWarnings(weather);
      return {
        location: weather.location,
        source: weather.source,
        disclaimer: 'These are simple weather-based warnings derived from Open-Meteo thresholds — NOT official government-issued alerts.',
        warnings_count: warnings.length,
        warnings,
      };
    }

    case 'save_farm_profile': {
      const confirmed = Boolean(args.confirmed);
      if (!confirmed) {
        return {
          saved: false,
          requires_confirmation: true,
          message: 'Please ask the farmer to confirm their name, village/place, and crops before saving.',
        };
      }
      const name = String(args.name ?? '').trim();
      const place = String(args.place ?? '').trim();
      const crops = Array.isArray(args.crops) ? args.crops.map(String).filter(Boolean) : [];
      const language = args.language === 'en' ? 'en' : 'te';
      if (!name || !place || crops.length === 0) {
        return { saved: false, message: 'Name, place, and at least one crop are required.' };
      }
      const saved = saveFarmerProfile({ name, village: place, language, crops });
      return { saved: true, profile: saved };
    }

    case 'recommend_crops': {
      const soil = String(args.soil_type ?? '').trim();
      const season = String(args.season ?? '').trim();
      const recs = recommendCropsBySoilAndSeason(soil, season);
      return {
        soil_type: soil,
        season,
        count: recs.length,
        recommendations: recs.map((c) => ({
          id: c.id,
          name: c.name,
          telugu_name: c.telugu_name,
          duration_days: c.duration_days,
          water_requirement: c.water_requirement,
          suitable_soil: c.suitable_soil,
          summary: c.summary,
        })),
      };
    }

    default:
      throw new Error(`Unknown MCP tool: ${name}`);
  }
}

let mcpClientInstance: Client | null = null;
let initPromise: Promise<Client> | null = null;

export async function getMcpClient(): Promise<Client> {
  if (mcpClientInstance) return mcpClientInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const server = new Server(
      { name: 'farmer-helper-mcp', version: '1.0.0' },
      { capabilities: { tools: {} } }
    );

    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: TOOL_DEFINITIONS,
    }));

    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const toolName = request.params.name;
      const toolArgs = (request.params.arguments ?? {}) as Record<string, unknown>;
      try {
        const result = await executeToolLogic(toolName, toolArgs);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Tool execution error';
        return {
          isError: true,
          content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
        };
      }
    });

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);

    const client = new Client(
      { name: 'farmer-helper-agent-client', version: '1.0.0' },
      { capabilities: {} }
    );
    await client.connect(clientTransport);

    mcpClientInstance = client;
    return client;
  })();

  return initPromise;
}

export async function discoverMcpTools(): Promise<Tool[]> {
  const client = await getMcpClient();
  const res = await client.listTools();
  return res.tools;
}

export async function invokeMcpTool(
  name: string,
  args: Record<string, unknown>
): Promise<{ data: unknown; log: McpToolExecutionLog }> {
  const started = Date.now();
  const client = await getMcpClient();
  try {
    const res = await client.callTool({ name, arguments: args });
    const firstText = Array.isArray(res.content)
      ? res.content.find((c): c is { type: 'text'; text: string } => c.type === 'text')?.text
      : undefined;
    const parsed = firstText ? JSON.parse(firstText) : res;
    const isErr = Boolean(res.isError);
    return {
      data: parsed,
      log: {
        tool: name,
        arguments: args,
        status: isErr ? 'error' : 'ok',
        summary: isErr
          ? String((parsed as { error?: string })?.error ?? 'Error')
          : summarizeResult(name, parsed),
        duration_ms: Date.now() - started,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'MCP invocation failed';
    return {
      data: { error: msg },
      log: {
        tool: name,
        arguments: args,
        status: 'error',
        summary: msg,
        duration_ms: Date.now() - started,
      },
    };
  }
}

function summarizeResult(name: string, data: unknown): string {
  const obj = data as Record<string, unknown>;
  switch (name) {
    case 'get_weather':
      return `${obj.location ?? ''}: ${(obj.current as { temperature?: number })?.temperature ?? ''}°C, ${(obj.current as { condition?: string })?.condition ?? ''}`;
    case 'get_crop_info':
      return obj.found ? `Loaded ${(obj.crop as { name?: string })?.name} guide` : 'Crop not found';
    case 'get_market_price':
      return obj.found ? `${obj.crop} @ ${obj.market}: ₹${obj.modal_price} (AGMARKNET)` : 'Live market data unavailable';
    case 'compare_market_prices':
      return obj.found ? `Compared ${(obj.markets as unknown[])?.length ?? 0} AP markets (AGMARKNET)` : 'Live market data unavailable';
    case 'find_officer':
      return obj.found ? `Found ${(obj.officers as unknown[])?.length ?? 0} sample officer(s)` : 'No officer found';
    case 'get_rainfall_forecast':
      return `${obj.location ?? ''}: ${obj.days_requested ?? 3}-day rainfall forecast`;
    case 'get_weather_alerts':
      return `${obj.warnings_count ?? 0} weather-based warning(s)`;
    case 'get_farming_calendar':
      return obj.found ? `${obj.crop} (${obj.duration_days})` : 'Not found';
    case 'recommend_crops':
      return `${obj.count ?? 0} crop match(es)`;
    case 'save_farm_profile':
      return obj.saved ? 'Farm profile saved' : 'Awaiting confirmation';
    default:
      return 'Completed';
  }
}
