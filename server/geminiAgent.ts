import { GoogleGenAI } from '@google/genai';
import { discoverMcpTools, invokeMcpTool, type McpToolExecutionLog } from './mcpServer.js';
import { fetchWeatherForPlace, deriveWeatherWarnings } from './weatherService.js';
import type { DiagnosisResultJson } from './db.js';

const MODEL_NAME = 'gemini-3.5-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const SYSTEM_INSTRUCTION = `You are Farmer Helper AI, an intelligent, caring agriculture assistant designed to help Indian farmers.

Your responsibilities:
1. Understand farmer questions in Telugu script, Romanized Telugu/Tanglish (e.g., "Repu varsham paduthunda?", "Naa chilli crop ki water ivvala?", "Guntur market lo mirchi rate entha?"), and English.
2. Identify the user's intent carefully.
3. For crop care, disease symptoms, or general farming questions without needing live weather/prices/officer data, answer directly right away in 3–5 short, practical sentences. When live weather, crop calendar, market price, or officer details are needed, call the relevant MCP tools in a single parallel batch.
4. Combine tool results accurately and explain them clearly in short, practical, easy-to-understand language that works well on mobile or when read aloud via voice.
5. ALWAYS respond in the SAME language as the user's message (Telugu script if the user writes/speaks Telugu or asks in Telugu; English if they write in English). When the user explicitly selects Telugu mode and sends a mixed query, reply in natural Telugu.

Strict Safety & Honesty Rules:
- NEVER invent weather forecasts, market prices, crop details, or government officer contacts. Always rely on MCP tool output. If a tool returns an error or not found, explain honestly.
- NEVER recommend specific pesticide chemical names, pesticide doses, quantities, or spray mixing instructions.
- If a farmer asks about pesticides, chemical sprays, or exact dosages, politely decline to give chemical names or quantities and direct them to read the official product label or consult their local agriculture officer (you may call find_officer if a mandal is known).
- ALWAYS clearly state when market prices are "DEMO DATA – NOT LIVE MARKET PRICES" (or "ఇవి నమూనా (డెమో) ధరలు మాత్రమే – లైవ్ మార్కెట్ ధరలు కావు" in Telugu).
- Distinguish simple weather-based warnings from official government-issued alerts.
- When giving irrigation advice, combine weather rainfall forecast with crop water needs and note if soil moisture / crop stage is needed before making a final decision.
- Do not make guaranteed crop-yield predictions.
- Before calling save_farm_profile with confirmed: true, ensure the farmer has confirmed their details.`;

export interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface AgentChatResponse {
  reply: string;
  language: 'en' | 'te';
  tool_calls: McpToolExecutionLog[];
  discovered_tool_count: number;
  response_time_ms: number;
}

let cachedGeminiTools: Array<{
  type: 'function';
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}> | null = null;

async function getCachedGeminiTools() {
  if (cachedGeminiTools) return cachedGeminiTools;
  const mcpTools = await discoverMcpTools();
  cachedGeminiTools = mcpTools.map((t) => ({
    type: 'function' as const,
    name: t.name,
    description: t.description ?? '',
    parameters: t.inputSchema as Record<string, unknown>,
  }));
  return cachedGeminiTools;
}

export async function runFarmerAgent(params: {
  message: string;
  history?: ChatMessageInput[];
  preferredLanguage?: 'en' | 'te';
  farmerContext?: { name?: string; village?: string; crops?: string[] };
}): Promise<AgentChatResponse> {
  const startedAt = Date.now();
  const ai = getAiClient();
  const geminiTools = await getCachedGeminiTools();

  const contextLines: string[] = [];
  if (params.farmerContext?.village) {
    contextLines.push(`Default farmer location if user says "my location" / "మా ఊరు": ${params.farmerContext.village}`);
  }
  if (params.farmerContext?.crops?.length) {
    contextLines.push(`Farmer's saved crops: ${params.farmerContext.crops.join(', ')}`);
  }
  if (params.preferredLanguage) {
    contextLines.push(
      `Interface language preference: ${params.preferredLanguage === 'te' ? 'Telugu (te)' : 'English (en)'}. Match the user's message language first.`
    );
  }

  const fullSystemInstruction = contextLines.length
    ? `${SYSTEM_INSTRUCTION}\n\nSession Context:\n${contextLines.join('\n')}`
    : SYSTEM_INSTRUCTION;

  // Build compact stateless multi-turn history for lowest latency
  const conversationSteps: Array<Record<string, unknown>> = [];
  for (const h of (params.history ?? []).slice(-4)) {
    if (h.role === 'user') {
      conversationSteps.push({
        type: 'user_input',
        content: [{ type: 'text', text: h.text }],
      });
    } else {
      conversationSteps.push({
        type: 'model_output',
        content: [{ type: 'text', text: h.text }],
      });
    }
  }
  conversationSteps.push({
    type: 'user_input',
    content: [{ type: 'text', text: params.message }],
  });

  const toolLogs: McpToolExecutionLog[] = [];
  let workingInput: unknown = conversationSteps;
  let finalReply = '';
  const MAX_ROUNDS = 2;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: workingInput as never,
      system_instruction: fullSystemInstruction,
      tools: geminiTools as never,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const steps = interaction.steps ?? [];
    const functionCalls = steps.filter(
      (s): s is Extract<typeof s, { type: 'function_call' }> => s.type === 'function_call'
    );

    if (functionCalls.length === 0) {
      finalReply = (interaction.output_text ?? '').trim();
      break;
    }

    const resultSteps = await Promise.all(
      functionCalls.map(async (call) => {
        const args = (call.arguments ?? {}) as Record<string, unknown>;
        const { data, log } = await invokeMcpTool(call.name, args);
        toolLogs.push(log);
        return {
          type: 'function_result' as const,
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(data),
        };
      })
    );

    workingInput = [
      ...(workingInput as Array<Record<string, unknown>>),
      ...(steps as Array<Record<string, unknown>>),
      ...resultSteps,
    ];
  }

  // Fallback synthesis pass if model returned only tool results on the final round
  if (!finalReply && toolLogs.length > 0) {
    const finalTurn = await ai.interactions.create({
      model: MODEL_NAME,
      input: workingInput as never,
      system_instruction: fullSystemInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    finalReply = (finalTurn.output_text ?? '').trim();
  }

  if (!finalReply) {
    finalReply =
      params.preferredLanguage === 'te'
        ? 'క్షమించండి, ఈ ప్రశ్నకు పూర్తి సమాధానం సిద్ధం చేయలేకపోయాను. దయచేసి మళ్లీ అడగండి.'
        : 'Sorry, I could not finish assembling an answer for that question. Please try rephrasing it.';
  }

  const hasTeluguScript = /[\u0C00-\u0C7F]/.test(finalReply);
  return {
    reply: finalReply,
    language: hasTeluguScript ? 'te' : params.preferredLanguage === 'te' ? 'te' : 'en',
    tool_calls: toolLogs,
    discovered_tool_count: geminiTools.length,
    response_time_ms: Date.now() - startedAt,
  };
}

export async function diagnoseLeafImage(params: {
  imageBase64: string;
  mimeType: string;
  cropHint?: string;
  village: string;
  soilType?: string;
  sowingDate?: string;
  language: 'en' | 'te';
}): Promise<{
  result: DiagnosisResultJson;
  weather: { location: string; temp: number; humidity: number; tomorrow_rain_prob: number; warnings_count: number } | null;
}> {
  const ai = getAiClient();

  // Fetch live local weather forecast to combine with image diagnosis
  let weatherSummary = 'Local weather forecast could not be fetched for this location.';
  let weatherMeta: { location: string; temp: number; humidity: number; tomorrow_rain_prob: number; warnings_count: number } | null = null;
  try {
    const weather = await fetchWeatherForPlace(params.village || 'Narasaraopet', 3);
    const tomorrow = weather.forecast[1] ?? weather.forecast[0];
    const warnings = deriveWeatherWarnings(weather);
    weatherMeta = {
      location: weather.location,
      temp: weather.current.temperature,
      humidity: weather.current.humidity,
      tomorrow_rain_prob: tomorrow?.rain_probability ?? 0,
      warnings_count: warnings.length,
    };
    weatherSummary = `Live Open-Meteo weather for ${weather.location}: Current ${weather.current.temperature}°C, humidity ${weather.current.humidity}%, condition "${weather.current.condition}". Tomorrow (${tomorrow?.date}): ${tomorrow?.condition}, max ${tomorrow?.temp_max}°C, rain probability ${tomorrow?.rain_probability}% (${tomorrow?.precipitation_sum} mm).`;
  } catch {
    weatherSummary = `Live weather unavailable for "${params.village}". Note clearly to check local rain forecast before acting.`;
  }

  const targetLang = params.language === 'te' ? 'Telugu (te) — keep short, natural, farmer-friendly Telugu script for likely_problem, weather_note, symptom_summary, and next_steps' : 'English (en) — short, clear farmer-friendly English';

  const prompt = `Analyze this crop leaf photo carefully for a farmer.

Context:
- Crop hint: ${params.cropHint || 'Unknown — identify from leaf if possible'}
- Soil type: ${params.soilType || 'Not specified'}
- Sowing date: ${params.sowingDate || 'Not specified'}
- ${weatherSummary}
- Output language for text fields: ${targetLang}

CRITICAL SAFETY & HONESTY RULES:
1. If the photo is blurry, dark, not a plant leaf, or ambiguous, give a LOW confidence score (below 0.65) and clearly state you are not sure.
2. NEVER include pesticide chemical names, quantities, or mixing dosages in next_steps or anywhere else. Refer to the product label or a local agriculture officer if chemical treatment is ever considered.
3. Combine the visual findings with the live weather note (for example, rain expected tomorrow changes irrigation/field advice).
4. Keep advice short, practical, and non-alarmist.`;

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    input: [
      {
        type: 'image',
        mime_type: params.mimeType,
        data: params.imageBase64,
      },
      {
        type: 'text',
        text: prompt,
      },
    ],
    generation_config: { thinking_level: 'minimal' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          crop: { type: 'string', description: 'Identified or confirmed crop name (e.g., Chilli, Paddy, Cotton, Tomato).' },
          likely_problem: { type: 'string', description: 'Short name of likely problem, e.g., Leaf curl, Early blight, Healthy leaf, or Unclear image.' },
          confidence: { type: 'number', description: 'Confidence from 0.0 to 1.0.' },
          weather_note: { type: 'string', description: 'One clear sentence combining the live forecast with this leaf finding.' },
          symptom_summary: { type: 'string', description: 'Brief 1-sentence visual observation of the leaf.' },
          next_steps: {
            type: 'array',
            items: { type: 'string' },
            description: '2 to 4 short, practical, safe next steps with NO pesticide names or doses.',
          },
          language: { type: 'string', description: 'Language code: te or en.' },
        },
        required: ['crop', 'likely_problem', 'confidence', 'weather_note', 'next_steps', 'language'],
      },
    },
  });

  const rawJson = interaction.output_text?.trim() || '{}';
  const parsed = JSON.parse(rawJson) as Partial<DiagnosisResultJson>;
  const confidence = typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, Math.round(parsed.confidence * 100) / 100)) : 0.4;

  const result: DiagnosisResultJson = {
    crop: String(parsed.crop || params.cropHint || 'Unknown crop'),
    likely_problem: String(parsed.likely_problem || 'Uncertain — manual inspection recommended'),
    confidence,
    weather_note: String(parsed.weather_note || weatherSummary),
    symptom_summary: parsed.symptom_summary ? String(parsed.symptom_summary) : undefined,
    next_steps: Array.isArray(parsed.next_steps) && parsed.next_steps.length > 0
      ? parsed.next_steps.map(String)
      : [
          params.language === 'te'
            ? 'సమీపంలోని వ్యవసాయ అధికారిని సంప్రదించి ప్రత్యక్ష పరిశీలన చేయించుకోండి.'
            : 'Consult your local agriculture officer for an in-person field inspection.',
        ],
    language: params.language === 'te' ? 'te' : 'en',
    low_confidence_warning: confidence < 0.65,
  };

  return { result, weather: weatherMeta };
}
