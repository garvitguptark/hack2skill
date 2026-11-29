// Vercel serverless function: reads one citizen message with Gemini, using a key kept in the
// GEMINI_API_KEY environment variable, so visitors to the public site never see it.
import { geminiExtract } from '../engine.js';

const ALLOWED = ['https://garvitguptark.github.io'];
const hits = new Map(); // ponytail: per-instance memory only; use Vercel KV/Upstash if abuse appears

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED.includes(origin) || origin.endsWith('.vercel.app')) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'not configured' });

  // 20 requests per IP per 10 minutes.
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'unknown', now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 600000);
  if (recent.length >= 20) return res.status(429).json({ error: 'slow down' });
  hits.set(ip, [...recent, now]);

  const text = typeof req.body?.text === 'string' ? req.body.text.slice(0, 2000) : '';
  if (!text.trim()) return res.status(400).json({ error: 'text required' });
  // Try each model in turn: a busy (503), rate-limited (429) or retired (404) model falls through to the next.
  const models = (process.env.GEMINI_MODEL || 'gemini-flash-latest,gemini-flash-lite-latest').split(',');
  let e;
  for (const m of models) {
    try { return res.status(200).json(await geminiExtract(text, process.env.GEMINI_API_KEY, m.trim())); }
    catch (err) { e = err; if (!/LLM (404|429|5\d\d)/.test(err.message)) break; }
  }
  {
    res.status(502).json({ error: 'model unavailable', reason: String(e.message).slice(0, 40) }); // e.g. "LLM 404", never the key
  }
}
