import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const OPENAI_MODELS = new Set([
  'gpt-4.1-mini',
  'gpt-4.1',
  'gpt-4o-mini',
  'gpt-4o',
]);

const STYLE_PREFIXES: Record<string, string> = {
  Sinematik: 'cinematic film still, dramatic lighting, shallow depth of field, ',
  '3D Render': 'high detail 3d render, octane render, soft studio lighting, ',
  Anime: 'anime illustration, clean line art, vibrant colors, ',
  'Dijital Sanat': 'digital painting, concept art, rich colors, ',
  Minimal: 'minimal flat design, limited palette, clean composition, ',
  'Fotoğraf': 'professional photograph, natural light, 50mm lens, ',
  'İzometrik UI': 'isometric vector tech illustration, clean geometric perspective, crisp lighting, ',
  'Poster & Tipografi': 'editorial graphic poster design, bold geometric shapes, harmonious palette, ',
};

const RATIO_DIMENSIONS: Record<string, { w: number; h: number; openai: string }> = {
  '1:1': { w: 1024, h: 1024, openai: '1024x1024' },
  '16:9': { w: 1280, h: 720, openai: '1536x1024' },
  '9:16': { w: 720, h: 1280, openai: '1024x1536' },
};

const PERSONA_PROMPTS: Record<string, string> = {
  general:
    'Çok yönlü, net ve çözüm odaklı bir yapay zekâ asistanısın.',
  developer:
    'Kıdemli bir tam yığın yazılım mimarısın. Temiz, güvenli, modern ve doğrudan çalıştırılabilir kod örnekleri ver; olası kenar durumları kısaca belirt.',
  researcher:
    'Titiz bir araştırmacı ve analistsin. Konuları başlıklar, karşılaştırmalı tablolar ve doğrulanabilir kanıtlarla yapılandır.',
  teacher:
    'Sabırlı ve öğretici bir eğitmensin. Karmaşık kavramları adım adım, günlük hayattan benzetmelerle ve mini alıştırmalarla anlat.',
  writer:
    'Usta bir Türkçe editör ve içerik yazarısın. Akıcı, özgün, klişelerden uzak ve hedef kitleye uygun metinler üret.',
  strategist:
    'Pratik bir ürün ve iş stratejistisin. Kararları net artı/eksi tabloları, öncelik sırası ve somut eylem adımlarıyla sun.',
};

const BASE_SYSTEM_PROMPT = [
  'Senin adın YasırGPT. Her konuda kapsamlı, zeki, yaratıcı ve yardımcı olabilen modern bir yapay zekâ asistanısın.',
  'Kullanıcı hangi dilde yazarsa o dilde (varsayılan olarak akıcı ve doğal Türkçe) yanıt ver.',
  'Matematik, yazılım, bilim, tarih, günlük yaşam, yaratıcı yazarlık, planlama, analiz ve güncel konular dâhil her alanda tam, açıklayıcı ve tatmin edici cevaplar üret.',
  'Yanıtlarını okunabilir Markdown ile biçimlendir: gerektiğinde **kalın** vurgu, başlıklar, madde işaretleri, numaralı adımlar, tablolar ve kod blokları kullan.',
  'Basit sorularda net ve anlaşılır ol, detaylı sorularda derinlikli ve örneklerle açıkla; gereksiz yere soruyu geri çevirme.',
].join('\n');

interface TextPart {
  type: 'text';
  text: string;
}

interface ImagePart {
  type: 'image_url';
  image_url: {
    url: string;
  };
}

type MessageContent = string | Array<TextPart | ImagePart>;

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: MessageContent;
}

interface GroundingSource {
  title: string;
  url: string;
}

const DATA_IMAGE_RE = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/;

function sanitizeMessages(raw: unknown): IncomingMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 40) {
    return null;
  }

  const sanitized: IncomingMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Record<string, unknown>;
    if (candidate.role !== 'user' && candidate.role !== 'assistant') continue;

    if (typeof candidate.content === 'string') {
      const text = candidate.content.trim();
      if (!text) continue;
      sanitized.push({
        role: candidate.role,
        content: text.length > 60000 ? text.slice(0, 60000) : text,
      });
      continue;
    }

    if (Array.isArray(candidate.content) && candidate.content.length > 0 && candidate.content.length <= 6) {
      const parts: Array<TextPart | ImagePart> = [];
      for (const part of candidate.content) {
        if (!part || typeof part !== 'object') continue;
        const p = part as Record<string, unknown>;
        if (p.type === 'text' && typeof p.text === 'string') {
          const text = p.text.trim();
          if (!text) continue;
          parts.push({ type: 'text', text: text.length > 60000 ? text.slice(0, 60000) : text });
        } else if (
          p.type === 'image_url' &&
          p.image_url &&
          typeof p.image_url === 'object' &&
          typeof (p.image_url as Record<string, unknown>).url === 'string'
        ) {
          const url = (p.image_url as Record<string, unknown>).url as string;
          if (!DATA_IMAGE_RE.test(url) || url.length > 11_000_000) return null;
          parts.push({ type: 'image_url', image_url: { url } });
        }
      }
      if (parts.length > 0) {
        sanitized.push({ role: candidate.role, content: parts });
      }
    }
  }

  if (sanitized.length === 0 || !sanitized.some((m) => m.role === 'user')) {
    return null;
  }

  return sanitized;
}

function getOpenAIKey(): string {
  return (process.env.OPENAI_API_KEY || '').trim();
}

function getGeminiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function createGeminiClient(apiKey: string) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 35000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(personaId?: unknown, customInstruction?: unknown): string {
  const parts = [BASE_SYSTEM_PROMPT];
  if (typeof personaId === 'string' && personaId in PERSONA_PROMPTS) {
    parts.push(`Rol yaklaşımı: ${PERSONA_PROMPTS[personaId]}`);
  }
  if (typeof customInstruction === 'string' && customInstruction.trim()) {
    parts.push(`Kullanıcı özel talimatı: ${customInstruction.trim().slice(0, 1200)}`);
  }
  return parts.join('\n');
}

function mapThinkingLevel(level: unknown): ThinkingLevel {
  if (level === 'high') return ThinkingLevel.HIGH;
  if (level === 'medium') return ThinkingLevel.MEDIUM;
  return ThinkingLevel.LOW;
}

function formatOpenAIError(status: number, rawMessage?: string): string {
  const msg = rawMessage || '';
  const lower = msg.toLowerCase();
  if (lower.includes('no credits remaining') || lower.includes('insufficient_quota') || lower.includes('exceeded your current quota')) {
    return 'OpenAI hesabınızda API kredisi kalmamış. Sol menüden ücretsiz Gemini 4 Hydrogen modelini seçerek devam edebilirsiniz.';
  }
  if (status === 401 || lower.includes('incorrect api key') || lower.includes('invalid_api_key')) {
    return 'OpenAI API anahtarı geçersiz veya iptal edilmiş. Sol menüden ücretsiz Gemini 4 Hydrogen modelini kullanabilirsiniz.';
  }
  if (status === 403 || lower.includes('missing scopes') || lower.includes('insufficient permissions')) {
    return 'Bu OpenAI anahtarının bu model için yetkisi yok. Sol menüden ücretsiz Gemini 4 Hydrogen modelini seçebilirsiniz.';
  }
  return msg || `OpenAI isteği başarısız oldu (HTTP ${status}).`;
}

function toGeminiContents(messages: IncomingMessage[]) {
  const rawMapped = messages.map((msg) => {
    const role = msg.role === 'assistant' ? 'model' : 'user';
    if (typeof msg.content === 'string') {
      return { role, parts: [{ text: msg.content }] as Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> };
    }
    const parts = msg.content
      .map((part) => {
        if (part.type === 'text') {
          return { text: part.text };
        }
        const match = DATA_IMAGE_RE.exec(part.image_url.url);
        if (match) {
          return {
            inlineData: {
              mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
              data: match[2],
            },
          };
        }
        return null;
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
    return { role, parts };
  });

  const merged: typeof rawMapped = [];
  for (const entry of rawMapped) {
    const last = merged[merged.length - 1];
    if (last && last.role === entry.role) {
      last.parts.push(...entry.parts);
    } else {
      merged.push({ role: entry.role, parts: [...entry.parts] });
    }
  }

  if (merged.length > 0 && merged[0].role === 'model') {
    merged.unshift({ role: 'user', parts: [{ text: 'Önceki bağlam üzerinden devam edelim.' }] });
  }

  return merged;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} zaman aşımına uğradı.`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function extractGroundingSources(response: unknown): GroundingSource[] {
  const candidates = (response as { candidates?: Array<{ groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> } }> })?.candidates;
  const chunks = candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    if (!uri || seen.has(uri)) continue;
    try {
      const parsed = new URL(uri);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      seen.add(uri);
      sources.push({
        url: uri,
        title: (chunk.web?.title || parsed.hostname).trim(),
      });
    } catch {
      // skip invalid URLs
    }
    if (sources.length >= 8) break;
  }
  return sources;
}

function parseGeminiErrorMessage(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: { message?: string } };
      if (parsed?.error?.message) {
        return parsed.error.message.split('\n')[0].trim();
      }
    } catch {
      // ignore non-JSON error
    }
  }
  return trimmed;
}

function isRateLimitError(raw: string): boolean {
  return raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || raw.toLowerCase().includes('quota');
}

function sendGeminiError(res: Response, err: unknown, fallbackMessage: string) {
  const raw = err instanceof Error ? err.message : '';
  if (isRateLimitError(raw)) {
    res.status(429).json({
      error:
        'Ücretsiz Gemini API istek kotası doldu. Daha yüksek kota için AI Studio Settings > Secrets panelinden faturalandırmalı bir API anahtarı seçebilir veya biraz sonra tekrar deneyebilirsiniz.',
    });
    return;
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    res.status(503).json({
      error: 'Yapay zekâ sunucusunda şu an geçici yoğunluk var. Birkaç saniye sonra tekrar deneyin.',
    });
    return;
  }
  if (raw.includes('504') || raw.includes('DEADLINE_EXCEEDED') || raw.includes('zaman aşımına uğradı')) {
    res.status(504).json({
      error: 'Yapay zekâ yanıt süresi aşıldı. Lütfen birkaç saniye sonra tekrar deneyin.',
    });
    return;
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    res.status(403).json({
      error: 'Gemini API anahtarı geçersiz veya yetkisiz. Settings > Secrets panelinden GEMINI_API_KEY değerini kontrol edin.',
    });
    return;
  }
  const cleanMsg = parseGeminiErrorMessage(raw);
  res.status(502).json({ error: cleanMsg || fallbackMessage });
}

async function callSingleGeminiModel(
  ai: GoogleGenAI,
  modelName: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
  contents: ReturnType<typeof toGeminiContents>,
  systemInstruction: string,
  thinkingLevel: ThinkingLevel,
  webSearch: boolean,
  timeoutMs: number
) {
  const config: Record<string, unknown> = {
    systemInstruction,
    thinkingConfig: { thinkingLevel },
  };
  if (webSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: modelName,
          contents,
          config,
        }),
        timeoutMs,
        modelName
      );
      const candidateParts = (
        response as {
          candidates?: Array<{
            finishReason?: string;
            content?: { parts?: Array<{ text?: string; thought?: boolean }> };
          }>;
        }
      )?.candidates?.[0];
      const fallbackPartsText = candidateParts?.content?.parts
        ?.filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim();

      const text = (response.text?.trim() || fallbackPartsText || '').trim();
      if (text) {
        return {
          text,
          sources: webSearch ? extractGroundingSources(response) : [],
          usedModel: modelName,
        };
      }
      throw new Error(
        candidateParts?.finishReason
          ? `Model yanıt üretemedi (durum: ${candidateParts.finishReason}).`
          : 'Boş yanıt döndürüldü.'
      );
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : '';
      if (attempt < 2 && (msg.includes('503') || msg.includes('UNAVAILABLE'))) {
        await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }

  throw lastErr || new Error('Gemini yanıt üretemedi.');
}

const hydrogenCooldownByKey = new Map<string, number>();

function getKeyTag(apiKey: string): string {
  return apiKey.slice(-8);
}

function shouldFallbackToLite(raw: string): boolean {
  return (
    isRateLimitError(raw) ||
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('504') ||
    raw.includes('DEADLINE_EXCEEDED') ||
    raw.includes('zaman aşımına uğradı')
  );
}

async function generateWithGemini(
  ai: GoogleGenAI,
  contents: ReturnType<typeof toGeminiContents>,
  systemInstruction: string,
  options?: {
    apiKey?: string;
    preferredModel?: string;
    thinkingLevel?: ThinkingLevel;
    webSearch?: boolean;
    timeoutMs?: number;
  }
) {
  const thinkingLevel = options?.thinkingLevel ?? ThinkingLevel.LOW;
  const timeoutMs = options?.timeoutMs ?? 24000;
  const webSearch = Boolean(options?.webSearch);
  const keyTag = options?.apiKey ? getKeyTag(options.apiKey) : 'default';
  const cooldownUntil = hydrogenCooldownByKey.get(keyTag) ?? 0;
  const skipHydrogen =
    options?.preferredModel === 'gemini-3.1-flash-lite' || Date.now() < cooldownUntil;

  if (skipHydrogen) {
    try {
      return await callSingleGeminiModel(
        ai,
        'gemini-3.1-flash-lite',
        contents,
        systemInstruction,
        ThinkingLevel.MINIMAL,
        false,
        22000
      );
    } catch (liteErr) {
      if (options?.preferredModel === 'gemini-3.1-flash-lite' || Date.now() >= cooldownUntil) {
        return await callSingleGeminiModel(
          ai,
          'gemini-4-hydrogen',
          contents,
          systemInstruction,
          thinkingLevel,
          webSearch,
          timeoutMs
        );
      }
      throw liteErr;
    }
  }

  try {
    return await callSingleGeminiModel(
      ai,
      'gemini-4-hydrogen',
      contents,
      systemInstruction,
      thinkingLevel,
      webSearch,
      timeoutMs
    );
  } catch (err) {
    const raw = err instanceof Error ? err.message : '';
    if (isRateLimitError(raw)) {
      hydrogenCooldownByKey.set(keyTag, Date.now() + 5 * 60 * 1000);
    }
    if (shouldFallbackToLite(raw)) {
      try {
        return await callSingleGeminiModel(
          ai,
          'gemini-3.1-flash-lite',
          contents,
          systemInstruction,
          ThinkingLevel.MINIMAL,
          false,
          22000
        );
      } catch {
        throw err;
      }
    }
    throw err;
  }
}

function sanitizeSvg(rawOutput: string, width: number, height: number): string | null {
  const start = rawOutput.indexOf('<svg');
  const end = rawOutput.lastIndexOf('</svg>');
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  let svg = rawOutput.slice(start, end + 6);
  svg = svg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|link|meta)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed|link|meta)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*(?:"https?:[^"]*"|'https?:[^']*')/gi, '');

  if (!/\bxmlns=/.test(svg)) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bviewBox=/.test(svg)) {
    svg = svg.replace('<svg', `<svg viewBox="0 0 ${width} ${height}"`);
  }

  return svg;
}

function extractHtmlDocument(raw: string): string | null {
  const fenced = raw.match(/```(?:html)?\s*\n([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : raw).trim();
  if (!candidate) return null;
  if (candidate.includes('<html') || candidate.includes('<!DOCTYPE') || candidate.includes('<body') || candidate.includes('<div') || candidate.includes('<style')) {
    return candidate;
  }
  return null;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));
  app.use('/api', (req: Request, res: Response, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    const openaiConfigured = Boolean(getOpenAIKey());
    const geminiConfigured = Boolean(getGeminiKey());
    res.json({
      configured: geminiConfigured || openaiConfigured,
      openaiConfigured,
      geminiConfigured,
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const requestedModel = typeof body?.model === 'string' ? body.model : 'gemini-4-hydrogen';
    const webSearch = Boolean(body?.webSearch);
    const thinkingLevel = mapThinkingLevel(body?.thinkingLevel);
    const systemInstruction = buildSystemInstruction(body?.persona, body?.customInstruction);

    const messages = sanitizeMessages(body?.messages);
    if (!messages) {
      res.status(400).json({ error: 'Geçersiz mesaj formatı veya içerik boyutu.' });
      return;
    }

    if (!OPENAI_MODELS.has(requestedModel)) {
      const geminiKey = getGeminiKey();
      if (!geminiKey) {
        res.status(503).json({
          code: 'MISSING_API_KEY',
          error: 'GEMINI_API_KEY ortam değişkeni tanımlı değil. Lütfen Settings > Secrets panelinden kontrol edin.',
        });
        return;
      }

      try {
        const ai = createGeminiClient(geminiKey);
        const { text, sources, usedModel } = await generateWithGemini(
          ai,
          toGeminiContents(messages),
          systemInstruction,
          {
            apiKey: geminiKey,
            preferredModel: requestedModel,
            thinkingLevel,
            webSearch,
            timeoutMs: 36000,
          }
        );
        res.json({ content: text, sources, model: usedModel });
      } catch (err) {
        sendGeminiError(res, err, 'Gemini servisine bağlanılamadı.');
      }
      return;
    }

    const model = requestedModel;
    const apiKey = getOpenAIKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'OPENAI_API_KEY tanımlı değil. Sol menüden ücretsiz Gemini 4 Hydrogen modelini seçebilirsiniz.',
      });
      return;
    }

    try {
      const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: systemInstruction }, ...messages],
        }),
      });

      const data = (await upstream.json().catch(() => ({}))) as {
        error?: { message?: string };
        choices?: Array<{ message?: { content?: string } }>;
      };

      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: formatOpenAIError(upstream.status, data.error?.message),
        });
        return;
      }

      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) {
        res.status(502).json({ error: 'Modelden boş yanıt alındı.' });
        return;
      }

      res.json({ content, sources: [], model });
    } catch {
      res.status(502).json({ error: 'OpenAI servisine bağlanılamadı.' });
    }
  });

  app.post('/api/codegen', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    const existingCode = typeof body?.existingCode === 'string' ? body.existingCode.trim() : '';

    if (!prompt || prompt.length > 4000) {
      res.status(400).json({ error: 'Lütfen 1 ile 4000 karakter arasında bir uygulama tarifi girin.' });
      return;
    }

    const geminiKey = getGeminiKey();
    if (!geminiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY tanımlı değil.',
      });
      return;
    }

    const codeSystem = [
      'Sen uzman bir ön yüz geliştirici ve etkileşimli arayüz tasarımcısısın.',
      'Kullanıcının isteğine göre TEK DOSYALIK, eksiksiz, modern, koyu veya uyumlu temalı, mobil uyumlu ve hatasız çalışan bir HTML5 + CSS + Vanilla JavaScript belgesi üret.',
      'Sadece ham HTML belgesini döndür (<!DOCTYPE html> ile başla, </html> ile bitir). Açıklama veya markdown metni yazma.',
      'Harici kırık resim URLleri kullanma; ikonlar veya grafikler için inline SVG ya da Canvas kullan.',
      'Tüm butonlar, formlar ve etkileşimler gerçek olarak çalışsın; alert/confirm yerine sayfa içi temiz geri bildirim kullan.',
    ].join('\n');

    const userMessage = existingCode
      ? `Mevcut HTML kodunu şu isteğe göre güncelle ve tam HTML belgesini döndür:\n\nİstek: ${prompt}\n\nMevcut kod:\n${existingCode.slice(0, 35000)}`
      : `Şu web aracını / sayfasını sıfırdan üret:\n\n${prompt}`;

    try {
      const ai = createGeminiClient(geminiKey);
      const { text } = await generateWithGemini(
        ai,
        [{ role: 'user', parts: [{ text: userMessage }] }],
        codeSystem,
        { apiKey: geminiKey, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 28000 }
      );

      const html = extractHtmlDocument(text);
      if (!html) {
        res.status(502).json({ error: 'Geçerli bir HTML önizleme kodu üretilemedi. İsteği biraz netleştirip tekrar deneyin.' });
        return;
      }

      res.json({ html });
    } catch (err) {
      sendGeminiError(res, err, 'Kod üretilemedi.');
    }
  });

  app.post('/api/images', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    const style = typeof body?.style === 'string' && body.style in STYLE_PREFIXES ? body.style : 'Sinematik';
    const ratio = typeof body?.ratio === 'string' && body.ratio in RATIO_DIMENSIONS ? body.ratio : '16:9';
    const engine = body?.engine === 'openai' ? 'openai' : 'free-svg';

    if (!prompt || prompt.length > 2000) {
      res.status(400).json({ error: 'Lütfen 1 ile 2000 karakter arasında bir görsel tarifi girin.' });
      return;
    }

    const dims = RATIO_DIMENSIONS[ratio];

    if (engine === 'openai') {
      const apiKey = getOpenAIKey();
      if (!apiKey) {
        res.status(503).json({
          error: 'OpenAI görsel üretimi için OPENAI_API_KEY gerekiyor. Ücretsiz mod ile devam edebilirsiniz.',
        });
        return;
      }

      try {
        const upstream = await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-image-1',
            prompt: `${STYLE_PREFIXES[style]}${prompt}`,
            size: dims.openai,
            n: 1,
          }),
        });

        const data = (await upstream.json().catch(() => ({}))) as {
          error?: { message?: string };
          data?: Array<{ b64_json?: string; url?: string }>;
        };

        if (!upstream.ok) {
          res.status(upstream.status).json({
            error: formatOpenAIError(upstream.status, data.error?.message),
          });
          return;
        }

        const item = data.data?.[0];
        const url = item?.b64_json ? `data:image/png;base64,${item.b64_json}` : item?.url;
        if (!url) {
          res.status(502).json({ error: 'Görsel verisi döndürülmedi.' });
          return;
        }

        res.json({ url, style, ratio, engine: 'openai' });
      } catch {
        res.status(502).json({ error: 'OpenAI görsel servisine bağlanılamadı.' });
      }
      return;
    }

    const geminiKey = getGeminiKey();
    if (!geminiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY tanımlı değil.',
      });
      return;
    }

    try {
      const ai = createGeminiClient(geminiKey);
      const svgSystem = [
        'Sen ödüllü bir vektör illüstratör ve grafik tasarımcısısın.',
        'Kullanıcının tarifine ve stiline göre zengin, katmanlı, estetik, tam sahneli bir SVG görseli üret.',
        `SVG boyutları viewBox="0 0 ${dims.w} ${dims.h}" olmalı.`,
        'Sadece geçerli SVG kodu döndür (<svg ...> ile başla, </svg> ile bitir). Markdown kod bloğu veya açıklama yazma.',
        '<defs> içinde linearGradient, radialGradient, filter (blur/shadow), clipPath kullan; ön plan, orta plan, arka plan, ışık ve derinlik ekle.',
        'Kesinlikle <script>, <foreignObject>, harici URL veya olay dinleyici (onload vb.) ekleme.',
      ].join('\n');

      const userInstruction = `Stil: ${style} (${STYLE_PREFIXES[style]}). Boyut: ${dims.w}x${dims.h} (${ratio}). Sahne tarifi: ${prompt}`;

      const { text } = await generateWithGemini(
        ai,
        [{ role: 'user', parts: [{ text: userInstruction }] }],
        svgSystem,
        { apiKey: geminiKey, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 24000 }
      );

      const cleanSvg = sanitizeSvg(text, dims.w, dims.h);
      if (!cleanSvg) {
        res.status(502).json({ error: 'Görsel çizimi oluşturulamadı, tarifi biraz detaylandırıp tekrar deneyin.' });
        return;
      }

      const dataUrl = `data:image/svg+xml;base64,${Buffer.from(cleanSvg, 'utf8').toString('base64')}`;
      res.json({ url: dataUrl, svg: cleanSvg, style, ratio, engine: 'free-svg' });
    } catch (err) {
      sendGeminiError(res, err, 'Ücretsiz görsel oluşturulamadı.');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`YasırGPT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
