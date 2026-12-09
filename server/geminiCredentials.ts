import { AsyncLocalStorage } from 'node:async_hooks';
import { GoogleGenAI } from '@google/genai';
import type { NextFunction, Request, Response } from 'express';

interface GeminiRequestContext {
  apiKey: string;
  generalClient?: GoogleGenAI;
  ttsClient?: GoogleGenAI;
}

const requestCredentials = new AsyncLocalStorage<GeminiRequestContext>();

function isValidKeyFormat(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 20 && value.length <= 512 &&
    !/[\s\p{C}]/u.test(value);
}

export function hostedGeminiKeyAvailable(): boolean {
  return isValidKeyFormat(process.env.GEMINI_API_KEY);
}

export function requireGeminiCredentials(req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store, no-transform');
  const personalKey = req.headers['x-gemini-api-key'];
  // An explicitly supplied key always wins, including when it is invalid.
  const selectedKey = personalKey === undefined ? process.env.GEMINI_API_KEY : personalKey;
  if (!isValidKeyFormat(selectedKey)) {
    if (personalKey !== undefined) {
      res.status(400).json({
        error: 'Enter a valid Gemini API key without spaces.',
        code: 'INVALID_GEMINI_API_KEY',
      });
    } else {
      res.status(503).json({
        error: 'Connect your Gemini key using the Gemini key button to continue.',
        code: 'GEMINI_API_KEY_REQUIRED',
      });
    }
    return;
  }

  // Each request owns its key and clients. Nothing is cached between users.
  requestCredentials.run({ apiKey: selectedKey }, next);
}

export function getGeminiClient(tts = false): GoogleGenAI {
  const context = requestCredentials.getStore();
  if (!context) throw new Error('Gemini request credentials are unavailable.');
  if (tts) {
    return (context.ttsClient ??= new GoogleGenAI({
      apiKey: context.apiKey,
      apiVersion: 'v1beta',
    }));
  }
  return (context.generalClient ??= new GoogleGenAI({ apiKey: context.apiKey }));
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const details = error as { status?: unknown; code?: unknown; message?: unknown } | null;
  const status = typeof details?.status === 'number' ? details.status :
    typeof details?.code === 'number' ? details.code : undefined;
  // Read upstream details only to classify the failure. Never return or log them.
  const message = typeof details?.message === 'string' ? details.message : '';
  const matches = (expected: number, pattern: RegExp) =>
    status === expected || (status === undefined && pattern.test(message));
  if (matches(429, /RESOURCE_EXHAUSTED|\b429\b/)) {
    return {
      status: 429,
      message: 'Google reports a quota or rate limit for this key and model. Wait for your quota to reset or choose a model available on your project’s free tier.',
    };
  }
  if (matches(401, /UNAUTHENTICATED|\b401\b/)) {
    return { status: 401, message: 'Google could not authenticate this Gemini API key. Update the key in your Gemini connection.' };
  }
  if (matches(403, /PERMISSION_DENIED|\b403\b/)) {
    return { status: 403, message: 'This Gemini API key does not have access. Check its API restrictions and project permissions.' };
  }
  if (matches(400, /API_KEY_INVALID|INVALID_ARGUMENT|\b400\b/)) {
    return { status: 400, message: 'Google could not accept this request. Check your Gemini API key, text, and selected model.' };
  }
  if (matches(404, /NOT_FOUND|\b404\b/)) {
    return { status: 404, message: 'The selected Gemini model is unavailable for this key. Choose another supported model.' };
  }
  if (status === 408 || matches(504, /TimeoutError|timed?\s*out/i)) {
    return { status: 504, message: 'Google took too long to respond. Please try again.' };
  }
  return { status: 502, message: 'Gemini is unavailable right now. Please try again.' };
}
