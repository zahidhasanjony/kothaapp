import 'dotenv/config';
import express, { type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireGoogleUser, type AuthenticatedRequest } from './server/auth.ts';
import {
  ALLOWED_CADENCES,
  ALLOWED_PACES,
  ALLOWED_TTS_MODELS,
  ALLOWED_VOICES,
  DIALOGUE_CAPABLE_MODELS,
  SCHEMA_LIMITS,
  sanitizeStudioDepth,
  type BengaliCadence,
  type CalmnessPace,
  type GeminiVoiceName,
  type TtsModelId,
} from './src/types/story.ts';
import {
  generateBengaliTtsUnary,
  generateConsistentLongVideoTts,
  generateMasteredChapterWav,
  runBengaliStoryAssist,
  splitBengaliIntoConsistentSegments,
  streamBengaliTtsPcm,
  type TtsRequestParams,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function formatGeminiError(err: unknown, model?: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API key permission error. Please verify your API key in the Settings > Secrets panel.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    const isZeroFreeLimit =
      raw.includes('limit: 0') ||
      raw.includes('limit:0') ||
      model === 'gemini-2.5-pro-preview-tts';

    if (model === 'gemini-2.5-pro-preview-tts' && isZeroFreeLimit) {
      return {
        status: 429,
        message:
          'Google sets free-tier Gemini API quota for Gemini 2.5 Pro Preview TTS to 0 (AI Studio Playground uses a separate browser-only web quota, not your API key). To use 2.5 Pro TTS inside this app, attach a billing-enabled key in Settings > Secrets—or switch to Gemini 3.8 Flash TTS or Gemini 2.5 Flash Preview TTS on the free tier.',
      };
    }

    return {
      status: 429,
      message:
        'Free-tier requests-per-minute quota reached briefly for this model. Wait ~15 seconds and click Generate again, or switch to Gemini 3.8 Flash Lite TTS.',
    };
  }
  if (raw.includes('INVALID_ARGUMENT') || raw.includes('400')) {
    return {
      status: 400,
      message: 'The TTS request could not be processed. Check your text and selected voice model.',
    };
  }
  return {
    status: 500,
    message: 'An unexpected error occurred while generating Bengali speech. Please try again.',
  };
}

function parseOptionalSeed(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw > 0 && raw <= 2147483647) {
    return raw;
  }
  return undefined;
}

function parsePace(raw: unknown): CalmnessPace {
  return ALLOWED_PACES.includes(raw as CalmnessPace) ? (raw as CalmnessPace) : 'deep-calm';
}

function parseCadence(raw: unknown): BengaliCadence {
  return ALLOWED_CADENCES.includes(raw as BengaliCadence)
    ? (raw as BengaliCadence)
    : 'bangladeshi-standard';
}

function validateTtsBody(
  body: Record<string, unknown>,
): { ok: true; data: TtsRequestParams } | { ok: false; error: string } {
  const mode = body.mode === 'dialogue' ? 'dialogue' : 'single';
  const model = body.model as TtsModelId;
  const pace = parsePace(body.pace);
  const cadence = parseCadence(body.cadence);
  const seed = parseOptionalSeed(body.seed);

  if (!ALLOWED_TTS_MODELS.includes(model)) {
    return {
      ok: false,
      error: `Unsupported TTS model. Choose one of: ${ALLOWED_TTS_MODELS.join(', ')}`,
    };
  }

  if (mode === 'single') {
    const scriptText = typeof body.scriptText === 'string' ? body.scriptText.trim() : '';
    const voiceName = body.voiceName as GeminiVoiceName;
    const stylePrompt = typeof body.stylePrompt === 'string' ? body.stylePrompt.trim() : '';

    if (!scriptText) {
      return { ok: false, error: 'Please enter a Bengali story or script to narrate.' };
    }
    if (scriptText.length > SCHEMA_LIMITS.SCRIPT_TEXT_MAX) {
      return {
        ok: false,
        error: `Script exceeds maximum length of ${SCHEMA_LIMITS.SCRIPT_TEXT_MAX} characters.`,
      };
    }
    if (!ALLOWED_VOICES.includes(voiceName)) {
      return { ok: false, error: 'Please select a valid Gemini voice.' };
    }
    if (stylePrompt.length > SCHEMA_LIMITS.STYLE_PROMPT_MAX) {
      return { ok: false, error: 'Voice style direction is too long.' };
    }

    const studioMastering = body.studioMastering !== false;
    const studioDepth = sanitizeStudioDepth(body.studioDepth);

    return {
      ok: true,
      data: {
        mode: 'single',
        model,
        scriptText,
        voiceName,
        stylePrompt,
        pace,
        cadence,
        seed,
        studioMastering,
        studioDepth,
      },
    };
  }

  if (!DIALOGUE_CAPABLE_MODELS.includes(model)) {
    return {
      ok: false,
      error:
        'Two-speaker Bengali dialogue mode requires Gemini 3.8 Flash TTS, Gemini 2.5 Pro Preview TTS, or Gemini 2.5 Flash Preview TTS.',
    };
  }

  const speakerOneName = typeof body.speakerOneName === 'string' ? body.speakerOneName.trim() : '';
  const speakerTwoName = typeof body.speakerTwoName === 'string' ? body.speakerTwoName.trim() : '';
  const speakerOneVoice = body.speakerOneVoice as GeminiVoiceName;
  const speakerTwoVoice = body.speakerTwoVoice as GeminiVoiceName;
  const speakerOneStyle =
    typeof body.speakerOneStyle === 'string' ? body.speakerOneStyle.trim() : '';
  const speakerTwoStyle =
    typeof body.speakerTwoStyle === 'string' ? body.speakerTwoStyle.trim() : '';
  const rawTurns = Array.isArray(body.turns) ? body.turns : [];

  if (!speakerOneName || !speakerTwoName) {
    return { ok: false, error: 'Both speaker names are required for dialogue narration.' };
  }
  if (speakerOneName.toLowerCase() === speakerTwoName.toLowerCase()) {
    return { ok: false, error: 'Please give Speaker 1 and Speaker 2 distinct names.' };
  }
  if (!ALLOWED_VOICES.includes(speakerOneVoice) || !ALLOWED_VOICES.includes(speakerTwoVoice)) {
    return { ok: false, error: 'Please select valid voices for both speakers.' };
  }

  const turns = rawTurns
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const slot = rec.speakerSlot === 2 ? 2 : 1;
      const text = typeof rec.text === 'string' ? rec.text.trim() : '';
      if (!text) return null;
      return { speakerSlot: slot as 1 | 2, text };
    })
    .filter((t): t is { speakerSlot: 1 | 2; text: string } => t !== null);

  if (turns.length === 0) {
    return { ok: false, error: 'Add at least one spoken Bengali dialogue line.' };
  }

  const totalChars = turns.reduce((sum, t) => sum + t.text.length, 0);
  if (totalChars > SCHEMA_LIMITS.SCRIPT_TEXT_MAX) {
    return {
      ok: false,
      error: `Total dialogue exceeds maximum length of ${SCHEMA_LIMITS.SCRIPT_TEXT_MAX} characters.`,
    };
  }

  return {
    ok: true,
    data: {
      mode: 'dialogue',
      model: model as
        | 'gemini-3.8-flash-tts'
        | 'gemini-2.5-pro-preview-tts'
        | 'gemini-2.5-flash-preview-tts',
      speakerOneName: speakerOneName.slice(0, SCHEMA_LIMITS.SPEAKER_NAME_MAX),
      speakerOneVoice,
      speakerOneStyle: speakerOneStyle.slice(0, SCHEMA_LIMITS.SPEAKER_STYLE_MAX),
      speakerTwoName: speakerTwoName.slice(0, SCHEMA_LIMITS.SPEAKER_NAME_MAX),
      speakerTwoVoice,
      speakerTwoStyle: speakerTwoStyle.slice(0, SCHEMA_LIMITS.SPEAKER_STYLE_MAX),
      turns,
      pace,
      cadence,
      seed,
    },
  };
}

export const app = express();

async function sendStreamedBody(res: Response, body: Buffer | string) {
  const buffer = typeof body === 'string' ? Buffer.from(body) : body;
  res.flushHeaders();
  for (let offset = 0; offset < buffer.length; offset += 64 * 1024) {
    if (res.destroyed) return;
    if (!res.write(buffer.subarray(offset, offset + 64 * 1024))) {
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          res.off('drain', done);
          res.off('close', done);
          res.off('error', failed);
        };
        const done = () => { cleanup(); resolve(); };
        const failed = (error: Error) => { cleanup(); reject(error); };
        res.once('drain', done);
        res.once('close', done);
        res.once('error', failed);
      });
    }
  }
  res.end();
}

function registerApiRoutes() {
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      models: ALLOWED_TTS_MODELS,
      voices: ALLOWED_VOICES,
    });
  });

  // Splits a long 16–20 min Bengali script into balanced ~1,550-char paragraph-aligned chapters
  app.post('/api/tts/plan-chapters', requireGoogleUser, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const scriptText = typeof body.scriptText === 'string' ? body.scriptText.trim() : '';
    if (!scriptText) {
      res.status(400).json({ error: 'Please enter a Bengali story script first.' });
      return;
    }
    if (scriptText.length > SCHEMA_LIMITS.SCRIPT_TEXT_MAX) {
      res.status(400).json({
        error: `Script exceeds maximum length of ${SCHEMA_LIMITS.SCRIPT_TEXT_MAX.toLocaleString()} characters.`,
      });
      return;
    }
    const maxChars =
      typeof body.maxChapterChars === 'number' &&
      body.maxChapterChars >= 800 &&
      body.maxChapterChars <= 2400
        ? Math.floor(body.maxChapterChars)
        : 1550;

    const chapters = splitBengaliIntoConsistentSegments(scriptText, maxChars);
    res.json({
      chapters,
      totalChapters: chapters.length,
    });
  });

  // Synthesizes & broadcast-masters ONE chapter and returns raw binary audio/wav (zero Base64 bloat!)
  app.post('/api/tts/chapter', requireGoogleUser, async (req: AuthenticatedRequest, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const validation = validateTtsBody({ ...body, mode: 'single' });
    if (!validation.ok || validation.data.mode !== 'single') {
      res.status(400).json({
        error: !validation.ok ? validation.error : 'Chapter synthesis requires single-narrator text.',
      });
      return;
    }

    try {
      const result = await generateMasteredChapterWav(validation.data);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('X-Duration-Sec', String(result.durationSec));
      res.setHeader('X-Sample-Rate', String(result.sampleRate));
      res.setHeader('X-Model', result.model);
      res.setHeader('X-Seed', String(result.seed));
      await sendStreamedBody(res, result.wavBuffer);
    } catch (err) {
      if (res.headersSent) { res.destroy(); return; }
      const formatted = formatGeminiError(err, validation.data.model);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tts/generate', requireGoogleUser, async (req: AuthenticatedRequest, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const validation = validateTtsBody((req.body ?? {}) as Record<string, unknown>);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      const result = await generateBengaliTtsUnary(validation.data);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      await sendStreamedBody(res, JSON.stringify({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        model: result.model,
        durationSec: result.durationSec,
        sampleRate: result.sampleRate,
      }));
    } catch (err) {
      if (res.headersSent) { res.destroy(); return; }
      const formatted = formatGeminiError(err, validation.data.model);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Full-Video Consistency Route: chapter-chunks long Bengali scripts, locks voice seed + acoustic blueprint,
  // RMS loudness-matches every paragraph, and stitches into one seamless 24kHz WAV with SSE progress.
  app.post(
    '/api/tts/generate-video',
    requireGoogleUser,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const validation = validateTtsBody({ ...body, mode: 'single' });
      if (!validation.ok || validation.data.mode !== 'single') {
        res.status(400).json({
          error: !validation.ok ? validation.error : 'Full-Video Consistency Mode requires single-narrator script.',
        });
        return;
      }

      const paragraphPauseMs =
        typeof body.paragraphPauseMs === 'number' ? body.paragraphPauseMs : 850;

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      try {
        for await (const evt of generateConsistentLongVideoTts({
          ...validation.data,
          paragraphPauseMs,
        })) {
          res.write(`data: ${JSON.stringify(evt)}\n\n`);
        }
        res.end();
      } catch (err) {
        const formatted = formatGeminiError(err, validation.data.model);
        res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.message })}\n\n`);
        res.end();
      }
    },
  );

  app.post('/api/tts/stream', requireGoogleUser, async (req: AuthenticatedRequest, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const validation = validateTtsBody((req.body ?? {}) as Record<string, unknown>);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let totalBytes = 0;
    try {
      for await (const pcmBase64 of streamBengaliTtsPcm(validation.data)) {
        totalBytes += Buffer.from(pcmBase64, 'base64').length;
        res.write(`data: ${JSON.stringify({ type: 'chunk', pcmBase64 })}\n\n`);
      }
      const durationSec = Number((totalBytes / (24000 * 2)).toFixed(2));
      res.write(`data: ${JSON.stringify({ type: 'done', totalBytes, durationSec, sampleRate: 24000 })}\n\n`);
      res.end();
    } catch (err) {
      const formatted = formatGeminiError(err, validation.data.model);
      res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.message })}\n\n`);
      res.end();
    }
  });

  app.post('/api/story/assist', requireGoogleUser, async (req: AuthenticatedRequest, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const action = body.action;
    if (action !== 'write' && action !== 'polish' && action !== 'transliterate') {
      res.status(400).json({ error: 'Invalid story assistant action.' });
      return;
    }

    const promptOrDraft = typeof body.promptOrDraft === 'string' ? body.promptOrDraft.trim() : '';
    if (!promptOrDraft) {
      res.status(400).json({ error: 'Please provide a Bengali draft or story topic first.' });
      return;
    }
    if (promptOrDraft.length > SCHEMA_LIMITS.SCRIPT_TEXT_MAX) {
      res.status(400).json({ error: 'Input exceeds maximum allowed script length.' });
    return;
    }

    try {
      const result = await runBengaliStoryAssist({
        action,
        mode: body.mode === 'dialogue' ? 'dialogue' : 'single',
        promptOrDraft,
        genreLabel: typeof body.genreLabel === 'string' ? body.genreLabel.slice(0, 120) : undefined,
        cadence: parseCadence(body.cadence),
        includeVocalCues: Boolean(body.includeVocalCues),
        speakerOneName:
          typeof body.speakerOneName === 'string' && body.speakerOneName.trim()
            ? body.speakerOneName.trim().slice(0, 40)
            : 'সুবীর',
        speakerTwoName:
          typeof body.speakerTwoName === 'string' && body.speakerTwoName.trim()
            ? body.speakerTwoName.trim().slice(0, 40)
            : 'অনন্যা',
      });
      res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });
}

registerApiRoutes();

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`KothaKatha server running at http://0.0.0.0:${port}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch(() => {
    console.error('Failed to start the application server.');
    process.exit(1);
  });
}

export default app;
