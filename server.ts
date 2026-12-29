import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { fetchWeatherForPlace, deriveWeatherWarnings } from './server/weatherService.js';
import {
  getDatabase,
  findCrop,
  findOfficerByMandal,
  recommendCropsBySoilAndSeason,
  saveFarmerProfile,
  addFieldRecord,
  removeFieldRecord,
  addDiagnosisRecord,
} from './server/db.js';
import { discoverMcpTools, getMcpClient } from './server/mcpServer.js';
import { runFarmerAgent, diagnoseLeafImage } from './server/geminiAgent.js';
import { queryLiveMarkets, AgmarknetUnavailableError } from './server/agmarknetService.js';

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Warm up genuine MCP Server + Client link on boot
  getMcpClient()
    .then(() => discoverMcpTools())
    .then((tools) => {
      console.log(`[MCP] Connected to farmer-helper-mcp with ${tools.length} discovered tools.`);
    })
    .catch((err) => {
      console.error('[MCP] Failed to initialize MCP server:', err);
    });

  // ── MCP tool discovery endpoint ──────────────────────────────────────────
  app.get('/api/mcp/tools', async (_req, res) => {
    try {
      const tools = await discoverMcpTools();
      res.json({
        server: 'farmer-helper-mcp',
        protocol: 'Model Context Protocol (@modelcontextprotocol/sdk)',
        transport: 'InMemoryTransport (JSON-RPC)',
        tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'MCP unavailable' });
    }
  });

  // ── Live Open-Meteo Weather endpoint ─────────────────────────────────────
  app.get('/api/weather', async (req, res) => {
    const place = String(req.query.place || 'Narasaraopet').trim();
    const days = Math.min(Math.max(Number(req.query.days || 7) || 7, 1), 7);
    if (!place || place.length > 100) {
      res.status(400).json({ error: 'Please enter a valid location name.' });
      return;
    }
    try {
      const weather = await fetchWeatherForPlace(place, days);
      const warnings = deriveWeatherWarnings(weather);
      res.json({
        ...weather,
        warnings,
        warnings_disclaimer:
          'These are weather-based threshold warnings derived from Open-Meteo forecast data, not official government-issued alerts.',
      });
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : 'Could not fetch live weather data.',
      });
    }
  });

  // ── Crops & Soil/Season Recommendations ──────────────────────────────────
  app.get('/api/crops', (req, res) => {
    const db = getDatabase();
    const search = String(req.query.q || '').trim().toLowerCase();
    const season = String(req.query.season || '').trim().toLowerCase();
    const soil = String(req.query.soil || '').trim().toLowerCase();

    let crops = db.crops;
    if (search) {
      crops = crops.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.telugu_name.toLowerCase().includes(search) ||
          c.summary.toLowerCase().includes(search)
      );
    }
    if (season && season !== 'all') {
      crops = crops.filter((c) => c.seasons.some((s) => s.toLowerCase() === season));
    }
    if (soil && soil !== 'all') {
      crops = crops.filter((c) => c.soil_types.some((s) => s.toLowerCase() === soil));
    }
    res.json({ crops, total: crops.length });
  });

  app.get('/api/crops/recommend', (req, res) => {
    const soil = String(req.query.soil_type || '').trim();
    const season = String(req.query.season || '').trim();
    const recommendations = recommendCropsBySoilAndSeason(soil, season);
    res.json({ soil_type: soil, season, recommendations });
  });

  app.get('/api/crops/:id', (req, res) => {
    const crop = findCrop(req.params.id);
    if (!crop) {
      res.status(404).json({ error: `Crop "${req.params.id}" not found.` });
      return;
    }
    res.json({ crop });
  });

  // ── Live Market Prices via Official AGMARKNET (data.gov.in) ──────────────
  app.get('/api/markets', async (req, res) => {
    const cropFilter = String(req.query.crop || '').trim();
    const districtFilter = String(req.query.district || '').trim();
    const marketFilter = String(req.query.market || '').trim();
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

    try {
      const payload = await queryLiveMarkets({
        crop: cropFilter,
        district: districtFilter,
        market: marketFilter,
        forceRefresh,
      });
      res.json(payload);
    } catch (err) {
      const reason =
        err instanceof AgmarknetUnavailableError ? err.reason : 'upstream_error';
      res.status(503).json({
        error: 'Live market data temporarily unavailable',
        reason,
        data_source: 'AGMARKNET (data.gov.in)',
        state: 'Andhra Pradesh',
        last_updated: null,
        available_districts: [],
        available_markets: [],
        prices: [],
        comparison: null,
      });
    }
  });

  // ── Agriculture Officers (fictional sample contacts) ─────────────────────
  app.get('/api/officers', (req, res) => {
    const db = getDatabase();
    const district = String(req.query.district || '').trim().toLowerCase();
    const mandal = String(req.query.mandal || '').trim();

    let officers = db.officers;
    if (mandal && mandal.toLowerCase() !== 'all') {
      officers = findOfficerByMandal(mandal);
    }
    if (district && district !== 'all') {
      officers = officers.filter((o) => o.district.toLowerCase() === district);
    }

    const districts = Array.from(new Set(db.officers.map((o) => o.district)));
    const mandals = Array.from(new Set(db.officers.map((o) => o.mandal)));

    res.json({
      notice: 'Fictional sample officer contacts for demonstration only.',
      districts,
      mandals,
      officers,
    });
  });

  // ── Farmer Profiles, Fields & Diagnoses DB ───────────────────────────────
  app.get('/api/farm', (_req, res) => {
    const db = getDatabase();
    res.json({
      farmer: db.farmers[0] ?? null,
      fields: db.fields,
      diagnoses: db.diagnoses,
    });
  });

  app.post('/api/farmers', (req, res) => {
    const body = req.body as {
      name?: string;
      village?: string;
      language?: 'en' | 'te';
      crops?: string[];
    };
    const name = String(body.name || '').trim();
    const village = String(body.village || '').trim();
    const language = body.language === 'en' ? 'en' : 'te';
    const crops = Array.isArray(body.crops) ? body.crops.map(String).filter(Boolean) : [];

    if (!name || name.length > 100 || !village || village.length > 100) {
      res.status(400).json({ error: 'Please provide valid farmer name and village/place.' });
      return;
    }
    const saved = saveFarmerProfile({ name, village, language, crops });
    res.json({ saved: true, farmer: saved });
  });

  app.post('/api/fields', (req, res) => {
    const body = req.body as { crop?: string; soil_type?: string; sowing_date?: string };
    const crop = String(body.crop || '').trim();
    const soil_type = String(body.soil_type || '').trim();
    const sowing_date = String(body.sowing_date || '').trim();

    if (!crop || !soil_type || !sowing_date) {
      res.status(400).json({ error: 'Crop, soil type, and sowing date are required.' });
      return;
    }
    const field = addFieldRecord({ crop, soil_type, sowing_date });
    res.json({ saved: true, field });
  });

  app.delete('/api/fields/:id', (req, res) => {
    const deleted = removeFieldRecord(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Field record not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // ── Gemini AI Farmer Assistant (autonomous MCP tool loop) ──────────────
  app.post('/api/assistant/chat', async (req, res) => {
    const body = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      language?: 'en' | 'te';
    };
    const message = String(body.message || '').trim();
    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Please enter a message (under 2000 characters).' });
      return;
    }

    const db = getDatabase();
    const farmer = db.farmers[0];

    try {
      const response = await runFarmerAgent({
        message,
        history: Array.isArray(body.history) ? body.history : [],
        preferredLanguage: body.language === 'te' ? 'te' : 'en',
        farmerContext: farmer
          ? { name: farmer.name, village: farmer.village, crops: farmer.crops }
          : undefined,
      });
      res.json(response);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI assistant request failed.';
      console.error('[Assistant Error]', msg);
      res.status(500).json({ error: msg });
    }
  });

  // ── Multimodal Crop Leaf Disease Detection + Live Weather ────────────────
  app.post('/api/diagnose', async (req, res) => {
    const body = req.body as {
      imageDataUrl?: string;
      crop?: string;
      village?: string;
      soil_type?: string;
      sowing_date?: string;
      field_id?: string | null;
      language?: 'en' | 'te';
    };

    const dataUrl = String(body.imageDataUrl || '');
    const match = /^data:(image\/[a-zA-Z+]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Please upload a valid PNG, JPEG, or WebP leaf image.' });
      return;
    }
    const mimeType = match[1].toLowerCase();
    const base64Data = match[2];
    if (!ALLOWED_IMAGE_TYPES.has(mimeType)) {
      res.status(400).json({ error: 'Unsupported image format. Please use JPEG, PNG, or WebP.' });
      return;
    }

    const village = String(body.village || getDatabase().farmers[0]?.village || 'Narasaraopet').trim();
    const language = body.language === 'te' ? 'te' : 'en';

    try {
      const { result, weather } = await diagnoseLeafImage({
        imageBase64: base64Data,
        mimeType,
        cropHint: body.crop ? String(body.crop).trim() : undefined,
        village,
        soilType: body.soil_type ? String(body.soil_type).trim() : undefined,
        sowingDate: body.sowing_date ? String(body.sowing_date).trim() : undefined,
        language,
      });

      // Store thumbnail safely as bounded data URL only if under 1.5MB, otherwise omit image bytes
      const storedUrl = dataUrl.length < 1_500_000 ? dataUrl : '/src/assets/images/crop_chilli_field_1798525290428.jpg';
      const saved = addDiagnosisRecord({
        field_id: body.field_id ?? null,
        village,
        soil_type: body.soil_type,
        image_url: storedUrl,
        result_json: result,
      });

      res.json({
        diagnosis: saved,
        result,
        weather,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Leaf disease analysis failed.';
      console.error('[Diagnose Error]', msg);
      res.status(500).json({ error: msg });
    }
  });

  // ── Vite Middleware (Dev) or Static Dist (Prod) ──────────────────────────
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Farmer Helper server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server error:', err);
  process.exit(1);
});
