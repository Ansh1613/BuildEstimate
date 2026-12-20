import { Router } from 'express';
import { auth, type AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { generateBOQ, parseBriefWithRules, resolveParams, type Extracted } from '../lib/boqGenerator';

const router = Router();
router.use(auth);

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

function buildPrompt(action: string, payload: any) {
  const project = payload.project || {};
  const estimate = payload.estimate || {};
  const boq = Array.isArray(project.boq) ? project.boq : [];
  const projectContext = JSON.stringify({
    name: project.name, client: project.client, location: project.location,
    area: project.area, type: project.type, status: project.status, boq
  }, null, 2);

  if (action === 'brief') return `You are an AI assistant inside a construction estimation application. Extract useful project parameters from the user's description. Do not calculate engineering quantities and do not invent missing facts. Return a concise structured summary with: project type, floors, area, structural system, wall system, location, assumptions, missing information, and recommended next inputs. User description: ${payload.text}`;

  if (action === 'review') return `You are reviewing a construction BOQ. Identify possible anomalies, missing items, inconsistent units, suspicious zero/very-high quantities, and items that deserve human verification. Do NOT declare something structurally unsafe or mathematically wrong unless the supplied data proves it. Give each finding a severity (high/medium/low), the relevant item, why it was flagged, and what an engineer should verify. This is an estimation QA tool, not a structural design approval. Project: ${projectContext}`;

  if (action === 'explain') return `Explain the following construction estimate to a civil engineer/student in plain language. Use only the supplied numbers. Highlight the largest cost drivers and how overhead, profit, discount and tax affect the final total. Do not invent rates or quantities. Project: ${projectContext}
Estimate: ${JSON.stringify(estimate, null, 2)}`;

  return `You are an assistant for a construction estimation application. Answer the user's scenario question using only the project and estimate data supplied below. If the question requires a new calculation, state the formula/assumption clearly and distinguish it from the application's existing calculated values. Never fabricate BOQ quantities or rates. Project: ${projectContext}
Estimate: ${JSON.stringify(estimate, null, 2)}
Question: ${payload.text}`;
}


/** Call Gemini and return the raw text. Throws an Error with a user-facing message. */
async function callGemini(prompt: string, json?: object): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw Object.assign(new Error('Gemini is not configured. Add GEMINI_API_KEY to your server environment.'), { status: 503 });
  const response = await fetch(`${API_URL}/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      ...(json ? { generationConfig: { responseMimeType: 'application/json', responseSchema: json, temperature: 0.1 } } : {}),
    }),
  });
  const data: any = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data?.error?.message || 'Gemini request failed.'), { status: response.status });
  const out = data?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || '').join('') || '';
  if (!out) throw Object.assign(new Error('Gemini returned an empty response.'), { status: 502 });
  return out;
}

const PARAM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    floors: { type: 'NUMBER', nullable: true, description: 'Total number of storeys. G+1 means 2.' },
    areaSqft: { type: 'NUMBER', nullable: true, description: 'Total built-up area in square feet.' },
    wall: { type: 'STRING', nullable: true, enum: ['brick', 'block', 'aac'] },
    quality: { type: 'STRING', nullable: true, enum: ['basic', 'standard', 'premium'] },
    bathrooms: { type: 'NUMBER', nullable: true },
    location: { type: 'STRING', nullable: true },
  },
};

/** Brief -> draft BOQ. The AI only extracts parameters; the quantities come from boqGenerator rules. */
router.post('/generate-boq', async (req: AuthRequest, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 2000);
  if (!text) return res.status(400).json({ error: 'Please describe the project first.' });

  let extracted: Extracted = {};
  let source: 'gemini' | 'rules' = 'rules';
  let note = '';
  try {
    const raw = await callGemini(
      `Extract construction project parameters from the description. Use null for anything not explicitly stated; never guess. Convert areas to square feet and G+N to N+1 floors.\nDescription: ${text}`,
      PARAM_SCHEMA,
    );
    extracted = JSON.parse(raw);
    source = 'gemini';
  } catch (error: any) {
    // No key, quota, or network problem: fall back to the built-in parser so the feature still works.
    extracted = parseBriefWithRules(text);
    note = error?.status === 503 ? 'Gemini is not configured, so a built-in parser read your description.' : `Gemini was unavailable (${error?.message || 'error'}); a built-in parser read your description.`;
  }

  const { params, assumptions } = resolveParams(extracted);
  const rates = await prisma.rate.findMany({ where: { userId: req.userId! } });
  const items = generateBOQ(params, rates);
  res.json({ source, note, params, assumptions, items });
});

/** Structured AI BOQ review: JSON findings tied to real item ids. Advisory only. */
router.post('/review', async (req: AuthRequest, res) => {
  const project = req.body?.project || {};
  const boq = Array.isArray(project.boq) ? project.boq.slice(0, 200) : [];
  if (!boq.length) return res.status(400).json({ error: 'Add BOQ items before requesting a review.' });
  const ids = new Set(boq.map((item: any) => String(item.id)));
  const schema = {
    type: 'ARRAY',
    items: {
      type: 'OBJECT',
      properties: {
        itemId: { type: 'STRING', nullable: true, description: 'id of the BOQ row, or null for a project-level finding' },
        severity: { type: 'STRING', enum: ['high', 'medium', 'low'] },
        title: { type: 'STRING' }, detail: { type: 'STRING' },
      },
      required: ['severity', 'title', 'detail'],
    },
  };
  try {
    const raw = await callGemini(
      `You are reviewing a construction BOQ as a QA assistant. Find anomalies, missing items, inconsistent units, and values worth human verification. Do NOT claim anything is structurally unsafe or mathematically wrong unless the data proves it. Report at most 8 findings; reference rows by their exact "id". Keep titles under 8 words and details under 40 words.\nProject: ${JSON.stringify({ name: project.name, type: project.type, area: project.area, boq })}`,
      schema,
    );
    const parsed = JSON.parse(raw);
    const findings = (Array.isArray(parsed) ? parsed : []).slice(0, 8)
      .filter((f: any) => f && ['high', 'medium', 'low'].includes(f.severity) && f.title && f.detail)
      .map((f: any, index: number) => ({
        id: `ai-${index}`, itemId: f.itemId && ids.has(String(f.itemId)) ? String(f.itemId) : undefined,
        severity: f.severity, title: String(f.title).slice(0, 120), detail: String(f.detail).slice(0, 500), source: 'ai',
      }));
    res.json({ findings, model: MODEL });
  } catch (error: any) {
    console.error('AI review failed:', error?.message || error);
    res.status(error?.status && error.status >= 400 && error.status < 600 ? error.status : 502).json({ error: error?.message || 'AI review failed.' });
  }
});

router.post('/', async (req: AuthRequest, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Gemini is not configured. Add GEMINI_API_KEY to your server environment.' });

  const { action = 'scenario', text = '', project = {}, estimate = {} } = req.body || {};
  if (!['brief', 'review', 'explain', 'scenario'].includes(action)) return res.status(400).json({ error: 'Unsupported AI action.' });
  if ((action === 'brief' || action === 'scenario') && !String(text).trim()) return res.status(400).json({ error: 'Please provide a question or project description.' });

  const prompt = buildPrompt(action, { text: String(text), project, estimate });
  try {
    const response = await fetch(`${API_URL}/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] })
    });
    const data: any = await response.json();
    if (!response.ok) {
      console.error('Gemini error:', data);
      return res.status(response.status).json({ error: data?.error?.message || 'Gemini request failed.' });
    }
    const textOut = data?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || '').join('') || '';
    if (!textOut) return res.status(502).json({ error: 'Gemini returned an empty response.' });
    res.json({ text: textOut, model: MODEL });
  } catch (error) {
    console.error('AI request failed:', error);
    res.status(502).json({ error: 'Could not reach Gemini. Check your internet connection and API key.' });
  }
});

export default router;
