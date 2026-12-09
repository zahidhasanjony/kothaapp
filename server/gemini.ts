import { GoogleGenAI } from '@google/genai';
import {
  DEFAULT_STUDIO_DEPTH,
  sanitizeStudioDepth,
  type BengaliCadence,
  type CalmnessPace,
  type GeminiVoiceName,
  type NarrationMode,
  type StudioDepthSettings,
  type TtsModelId,
} from '../src/types/story.ts';

// Shared general Gemini client (for Bengali script writing, narration polish, and Banglish transliteration)
let ai: GoogleGenAI | undefined;
function getAi() {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured.');
  return (ai ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));
}

// Dedicated v1beta client for Gemini 3.8 TTS models (speechMetadata & speechConfig require v1beta)
let ttsAi: GoogleGenAI | undefined;
function getTtsAi() {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured.');
  return (ttsAi ??= new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
  }));
}

export interface SingleTtsParams {
  mode: 'single';
  model: TtsModelId;
  scriptText: string;
  voiceName: GeminiVoiceName;
  stylePrompt: string;
  pace?: CalmnessPace;
  cadence?: BengaliCadence;
  seed?: number;
  studioMastering?: boolean;
  studioDepth?: StudioDepthSettings;
  continuationIndex?: number;
}

export interface DialogueTtsParams {
  mode: 'dialogue';
  model: 'gemini-3.8-flash-tts' | 'gemini-2.5-pro-preview-tts' | 'gemini-2.5-flash-preview-tts';
  speakerOneName: string;
  speakerOneVoice: GeminiVoiceName;
  speakerOneStyle: string;
  speakerTwoName: string;
  speakerTwoVoice: GeminiVoiceName;
  speakerTwoStyle: string;
  turns: Array<{ speakerSlot: 1 | 2; text: string }>;
  pace?: CalmnessPace;
  cadence?: BengaliCadence;
  seed?: number;
}

export type TtsRequestParams = SingleTtsParams | DialogueTtsParams;

const FEMALE_VOICES: ReadonlySet<GeminiVoiceName> = new Set<GeminiVoiceName>([
  'Sulafat',
  'Vindemiatrix',
  'Achernar',
  'Despina',
  'Kore',
  'Gacrux',
  'Callirrhoe',
  'Aoede',
  'Zephyr',
  'Erinome',
  'Leda',
  'Autonoe',
  'Laomedeia',
  'Pulcherrima',
]);

function getVoiceGender(voiceName: GeminiVoiceName): 'male' | 'female' {
  return FEMALE_VOICES.has(voiceName) ? 'female' : 'male';
}

function syncGenderInDirection(rawStyle: string, gender: 'male' | 'female'): string {
  const trimmed = rawStyle.trim();
  if (!trimmed) return '';
  if (gender === 'female') {
    return trimmed
      .replace(/\badult male\b/gi, 'adult female')
      .replace(/\bmale Bangladeshi\b/gi, 'female Bangladeshi')
      .replace(/\bmale Bengali\b/gi, 'female Bengali')
      .replace(/\bmale storyteller\b/gi, 'female storyteller')
      .replace(/\bmale narrator\b/gi, 'female narrator')
      .replace(/\bmale speaker\b/gi, 'female speaker')
      .replace(/\bmale voice\b/gi, 'female voice')
      .replace(/\blow-medium baritone\b/gi, 'warm alto')
      .replace(/\bmid-baritone\b/gi, 'warm alto')
      .replace(/\bbaritone\b/gi, 'warm alto');
  }
  return trimmed
    .replace(/\badult female\b/gi, 'adult male')
    .replace(/\bfemale Bangladeshi\b/gi, 'male Bangladeshi')
    .replace(/\bfemale Bengali\b/gi, 'male Bengali')
    .replace(/\bfemale storyteller\b/gi, 'male storyteller')
    .replace(/\bfemale narrator\b/gi, 'male narrator')
    .replace(/\bfemale speaker\b/gi, 'male speaker')
    .replace(/\bfemale voice\b/gi, 'male voice')
    .replace(/\bwarm alto\b/gi, 'mid-baritone')
    .replace(/\bsoft alto\b/gi, 'mid-baritone');
}

function isGemini25TtsModel(model: TtsModelId): boolean {
  return model === 'gemini-2.5-pro-preview-tts' || model === 'gemini-2.5-flash-preview-tts';
}

function describePace(pace?: CalmnessPace): string {
  switch (pace) {
    case 'deep-calm':
      return 'Unhurried, deeply calm storytelling pace (~118 WPM) with clean natural pauses at Bengali দাঁড়ি (।) and steady soft studio volume.';
    case 'warm-conversational':
      return 'Warm, relaxed everyday spoken pace (~140 WPM) with natural conversational rhythm and even volume.';
    case 'steady':
    default:
      return 'Steady, composed storytelling pace (~128 WPM) with balanced pauses and even close-mic volume.';
  }
}

function describeCadence(cadence?: BengaliCadence): string {
  switch (cadence) {
    case 'bangladeshi-standard':
      return 'Authentic everyday Bangladeshi standard spoken Bengali (প্রমিত বাংলাদেশী কথ্য বাংলা), warm and grounded—never stylized poetry recitation (আবৃত্তি) or theatrical radio drama.';
    case 'kolkata-literary':
      return 'Refined, natural Kolkata literary Bengali (কলকাতা চলিত ও সাহিত্যিক বাংলা) with clear, graceful phrasing.';
    case 'neutral-bengali':
    default:
      return 'Clear, natural native standard Bengali (স্বাভাবিক প্রমিত বাংলা) with organic everyday cadence.';
  }
}

function isCalmNarrationContext(rawStyle: string, pace?: CalmnessPace): boolean {
  if (pace === 'deep-calm') return true;
  const lower = rawStyle.toLowerCase();
  return (
    (lower.includes('calm') || lower.includes('nostalgic') || lower.includes('life-story') || lower.includes('শান্ত')) &&
    !lower.includes('suspense') &&
    !lower.includes('thriller') &&
    !lower.includes('eerie')
  );
}

function buildBengaliStyleInstruction(
  rawStyle: string,
  pace?: CalmnessPace,
  cadence?: BengaliCadence,
  studioDepth?: StudioDepthSettings,
  voiceGender?: 'male' | 'female',
): string {
  // Keep prompt concise, concrete, and strictly identical across chapters so seed locking holds timbre steady.
  const parts: string[] = [
    describeCadence(cadence),
    describePace(pace),
    'Maintain one constant close-mic vocal timbre, pitch register, and room tone from the first word to the last. Avoid whispery breathiness, sing-song recitation, and sudden volume or acting shifts on quoted dialogue.',
  ];

  if (studioDepth && studioDepth.warmthDb >= 2.8) {
    parts.push(
      voiceGender === 'female'
        ? 'Speak with warm, grounded close-mic female alto richness and unhurried studio intimacy.'
        : 'Speak with deep, grounded close-mic chest resonance and unhurried studio intimacy.',
    );
  }

  const synced = voiceGender ? syncGenderInDirection(rawStyle, voiceGender) : rawStyle.trim();
  if (synced) {
    parts.push(synced);
  }

  return parts.join(' ');
}

function prepareBengaliTextForClarity(text: string, isCalm: boolean): string {
  let out = text
    // Remove stray Markdown headings, bold/italic markers, and backticks that break natural reading
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    // Replace excessive ellipses (....) with a steady Bengali pause dash
    .replace(/\.{3,}/g, '— ')
    .replace(/…+/g, '— ');

  if (isCalm) {
    // Strip explicit <breath> tags that trigger sharp microphone gasps on 3.8 Flash TTS
    out = out.replace(/\s*<breath>\s*/gi, ' ');
  }

  return out
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .trim();
}

function strip38OnlyTags(text: string): string {
  // Gemini 2.5 TTS models do not support 3.8 XML/pipe vocal burst syntax; preserve paragraph newlines
  return text
    .replace(/<(breath|laugh|gasp|sigh)>/gi, ' ')
    .replace(/\|([^|]+)\|/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .trim();
}

export function buildTtsPayload(params: TtsRequestParams) {
  const is25 = isGemini25TtsModel(params.model);
  const seedConfig =
    typeof params.seed === 'number' && Number.isInteger(params.seed) && params.seed > 0
      ? { seed: params.seed }
      : {};

  if (params.mode === 'single') {
    const voiceGender = getVoiceGender(params.voiceName);
    const styleInstruction = buildBengaliStyleInstruction(
      params.stylePrompt,
      params.pace,
      params.cadence,
      params.studioMastering !== false ? params.studioDepth : undefined,
      voiceGender,
    );
    const isCalm = isCalmNarrationContext(params.stylePrompt, params.pace);
    const preparedText = prepareBengaliTextForClarity(params.scriptText, isCalm);

    if (is25) {
      const cleanScript = strip38OnlyTags(preparedText);
      const steeredPrompt = `Read the following Bengali story aloud strictly following this voice direction—do not read the direction itself.\n[Style: ${styleInstruction}]\n\n${cleanScript}`;
      return {
        model: params.model,
        contents: [
          {
            role: 'user',
            parts: [{ text: steeredPrompt }],
          },
        ],
        config: {
          ...seedConfig,
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: params.voiceName,
              },
            },
          },
        },
      };
    }

    return {
      model: params.model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: preparedText,
              speechMetadata: {
                style: styleInstruction,
              },
            },
          ],
        },
      ],
      config: {
        ...seedConfig,
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: params.voiceName,
            },
          },
        },
      },
    };
  }

  // Dual-speaker Bengali dialogue
  const speakerConfigs = [
    {
      speaker: params.speakerOneName.trim(),
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: params.speakerOneVoice,
        },
      },
    },
    {
      speaker: params.speakerTwoName.trim(),
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: params.speakerTwoVoice,
        },
      },
    },
  ];

  if (is25) {
    const s1 = params.speakerOneName.trim();
    const s2 = params.speakerTwoName.trim();
    const s1Style = buildBengaliStyleInstruction(params.speakerOneStyle, params.pace, params.cadence);
    const s2Style = buildBengaliStyleInstruction(params.speakerTwoStyle, params.pace, params.cadence);
    const transcript = params.turns
      .filter((t) => t.text.trim().length > 0)
      .map((turn) => {
        const speaker = turn.speakerSlot === 1 ? s1 : s2;
        return `${speaker}: ${strip38OnlyTags(turn.text)}`;
      })
      .join('\n');

    const steeredDialoguePrompt = `TTS the following two-speaker Bengali conversation naturally without reading the style notes.\n[${s1} style: ${s1Style}]\n[${s2} style: ${s2Style}]\n\n${transcript}`;

    return {
      model: params.model,
      contents: [
        {
          role: 'user',
          parts: [{ text: steeredDialoguePrompt }],
        },
      ],
      config: {
        ...seedConfig,
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: speakerConfigs,
          },
        },
      },
    };
  }

  const parts = params.turns
    .filter((t) => t.text.trim().length > 0)
    .map((turn) => {
      const isFirst = turn.speakerSlot === 1;
      const speaker = isFirst ? params.speakerOneName.trim() : params.speakerTwoName.trim();
      const style = isFirst ? params.speakerOneStyle.trim() : params.speakerTwoStyle.trim();
      return {
        text: `${speaker}: ${turn.text.trim()}`,
        speechMetadata: {
          speaker,
          style: buildBengaliStyleInstruction(style, params.pace, params.cadence),
        },
      };
    });

  return {
    model: params.model,
    contents: [
      {
        role: 'user',
        parts,
      },
    ],
    config: {
      ...seedConfig,
      responseModalities: ['AUDIO'],
      speechConfig: {
        multiSpeakerVoiceConfig: {
          speakerVoiceConfigs: speakerConfigs,
        },
      },
    },
  };
}

export function parseWavDurationSeconds(wavBuffer: Buffer): number {
  if (wavBuffer.length <= 44) return 0;
  const isRiff = wavBuffer.subarray(0, 4).toString('ascii') === 'RIFF';
  if (isRiff && wavBuffer.length >= 44) {
    const byteRate = wavBuffer.readUInt32LE(28);
    if (byteRate > 0) {
      return Number(((wavBuffer.length - 44) / byteRate).toFixed(2));
    }
  }
  return Number((wavBuffer.length / (24000 * 2)).toFixed(2));
}

/**
 * Extracts raw 16-bit LE PCM bytes from a Gemini unary WAV buffer (handles standard 44-byte or extended RIFF chunks).
 */
export function extractWavPcmData(wavBuffer: Buffer): { pcm: Buffer; sampleRate: number } {
  if (wavBuffer.length < 44 || wavBuffer.subarray(0, 4).toString('ascii') !== 'RIFF') {
    return { pcm: wavBuffer, sampleRate: 24000 };
  }

  const sampleRate = wavBuffer.readUInt32LE(24) || 24000;
  let offset = 12;
  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      const start = offset + 8;
      const end = Math.min(wavBuffer.length, start + chunkSize);
      return { pcm: wavBuffer.subarray(start, end), sampleRate };
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return { pcm: wavBuffer.subarray(44), sampleRate };
}

interface BiquadCoeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function makeHighPassBiquad(freqHz: number, sampleRate: number, q = 0.7071): BiquadCoeffs {
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: ((1 + cosW0) / 2) / a0,
    b1: -(1 + cosW0) / a0,
    b2: ((1 + cosW0) / 2) / a0,
    a1: (-2 * cosW0) / a0,
    a2: (1 - alpha) / a0,
  };
}

function makePeakingEqBiquad(
  freqHz: number,
  sampleRate: number,
  gainDb: number,
  q = 1.0,
): BiquadCoeffs {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha / A;
  return {
    b0: (1 + alpha * A) / a0,
    b1: (-2 * cosW0) / a0,
    b2: (1 - alpha * A) / a0,
    a1: (-2 * cosW0) / a0,
    a2: (1 - alpha / A) / a0,
  };
}

function makeHighShelfBiquad(
  freqHz: number,
  sampleRate: number,
  gainDb: number,
  s = 0.7071,
): BiquadCoeffs {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = (Math.sin(w0) / 2) * Math.sqrt((A + 1 / A) * (1 / s - 1) + 2);
  const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
  const a0 = A + 1 - (A - 1) * cosW0 + twoSqrtAAlpha;
  return {
    b0: (A * (A + 1 + (A - 1) * cosW0 + twoSqrtAAlpha)) / a0,
    b1: (-2 * A * (A - 1 + (A + 1) * cosW0)) / a0,
    b2: (A * (A + 1 + (A - 1) * cosW0 - twoSqrtAAlpha)) / a0,
    a1: (2 * (A - 1 - (A + 1) * cosW0)) / a0,
    a2: (A + 1 - (A - 1) * cosW0 - twoSqrtAAlpha) / a0,
  };
}

function makeBandPassBiquad(freqHz: number, sampleRate: number, q = 1.35): BiquadCoeffs {
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: alpha / a0,
    b1: 0,
    b2: -alpha / a0,
    a1: (-2 * cosW0) / a0,
    a2: (1 - alpha) / a0,
  };
}

function makeLowPassBiquad(freqHz: number, sampleRate: number, q = 0.7071): BiquadCoeffs {
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: ((1 - cosW0) / 2) / a0,
    b1: (1 - cosW0) / a0,
    b2: ((1 - cosW0) / 2) / a0,
    a1: (-2 * cosW0) / a0,
    a2: (1 - alpha) / a0,
  };
}

function applyBiquadInPlace(samples: Float32Array, c: BiquadCoeffs): void {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x0 = samples[i];
    const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    samples[i] = y0;
  }
}

/**
 * Split-band dynamic de-esser: extracts sibilance (5–8.5 kHz) and gently ducks ONLY harsh
 * sibilant transients (স / শ / ছ) while leaving chest warmth and vowels untouched.
 */
function applyDynamicDeEsser(samples: Float32Array, sampleRate: number, amountPct: number): void {
  const amt = Math.max(0, Math.min(1, amountPct / 100));
  if (amt <= 0.01) return;

  const sib = new Float32Array(samples);
  applyBiquadInPlace(sib, makeBandPassBiquad(6500, sampleRate, 1.3));

  const attack = Math.exp(-1 / (sampleRate * 0.002));
  const release = Math.exp(-1 / (sampleRate * 0.038));
  const threshold = 0.022 - amt * 0.01;
  const maxReduction = 0.72 * amt;

  let env = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = sib[i];
    const level = Math.abs(s);
    env = level > env ? attack * env + (1 - attack) * level : release * env + (1 - release) * level;

    if (env > threshold) {
      const over = (env - threshold) / (threshold + 0.045);
      const duck = Math.min(maxReduction, over * maxReduction * 1.45);
      samples[i] -= s * duck;
    }
  }
}

/**
 * Optical-style broadcast vocal compressor (LA-2A inspired): brings soft reflective phrases up
 * into warm intimate presence while smoothing louder syllables across 16–20 minute stories.
 */
function applyOpticalVocalCompressor(
  samples: Float32Array,
  sampleRate: number,
  amountPct: number,
): void {
  const amt = Math.max(0, Math.min(1, amountPct / 100));
  if (amt <= 0.01) return;

  const thresholdDb = -16 - amt * 8; // -16 dB down to -24 dB
  const ratio = 1.4 + amt * 1.8; // 1.4:1 up to 3.2:1
  const kneeDb = 6;
  const attack = Math.exp(-1 / (sampleRate * 0.016));
  const release = Math.exp(-1 / (sampleRate * 0.145));
  const makeupLinear = Math.pow(10, (amt * 2.2) / 20);

  let envSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const sq = x * x;
    envSq = sq > envSq ? attack * envSq + (1 - attack) * sq : release * envSq + (1 - release) * sq;
    const rms = Math.sqrt(envSq + 1e-12);
    const db = 20 * Math.log10(rms);

    let gainDb = 0;
    const diff = db - thresholdDb;
    if (diff > kneeDb / 2) {
      gainDb = (1 / ratio - 1) * diff;
    } else if (diff > -kneeDb / 2) {
      const xk = diff + kneeDb / 2;
      gainDb = ((1 / ratio - 1) * xk * xk) / (2 * kneeDb);
    }

    const gain = Math.pow(10, gainDb / 20) * makeupLinear;
    samples[i] = x * gain;
  }
}

/**
 * Subtle even-harmonic analog tube preamp warmth (adds gentle 2nd-harmonic richness that removes
 * flat digital TTS thinness without audible distortion).
 */
function applyAnalogTubeWarmth(samples: Float32Array, amountPct: number): void {
  const amt = Math.max(0, Math.min(1, amountPct / 100));
  if (amt <= 0.01) return;

  const drive = 0.28 * amt;
  const asym = 0.09 * amt;
  let prevX = 0;
  let prevY = 0;

  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const driven = x * (1 + drive);
    // Soft odd + subtle 2nd-harmonic asymmetric warmth
    const shaped = Math.tanh(driven + asym * driven * driven) / (1 + drive * 0.72);
    // Gentle 1-pole DC blocker to eliminate any asymmetric DC bias
    const y = shaped - prevX + 0.996 * prevY;
    prevX = shaped;
    prevY = y;
    samples[i] = y;
  }
}

/**
 * Acoustic-treated vocal booth early reflections (9–53ms prime-spaced warm reflections filtered
 * at 3.2 kHz). Adds studio-booth 3D depth and air around the voice—never cathedral echo.
 */
function applyStudioBoothDepth(
  samples: Float32Array,
  sampleRate: number,
  amountPct: number,
): void {
  const amt = Math.max(0, Math.min(1, amountPct / 100));
  if (amt <= 0.01) return;

  const taps = [
    { ms: 9.2, gain: 0.36 },
    { ms: 15.7, gain: -0.28 },
    { ms: 23.1, gain: 0.22 },
    { ms: 31.4, gain: -0.17 },
    { ms: 41.3, gain: 0.13 },
    { ms: 52.8, gain: -0.09 },
  ].map((t) => ({
    delay: Math.max(1, Math.round((t.ms / 1000) * sampleRate)),
    gain: t.gain,
  }));

  const wet = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    let acc = 0;
    for (let t = 0; t < taps.length; t++) {
      const idx = i - taps[t].delay;
      if (idx >= 0) {
        acc += samples[idx] * taps[t].gain;
      }
    }
    wet[i] = acc;
  }

  // Warm damped booth walls (roll off above 3.2 kHz and sub-120 Hz on reflections)
  applyBiquadInPlace(wet, makeHighPassBiquad(140, sampleRate, 0.7071));
  applyBiquadInPlace(wet, makeLowPassBiquad(3200, sampleRate, 0.7071));

  const wetMix = 0.14 * amt;
  const dryMix = 1 - wetMix * 0.25;
  for (let i = 0; i < samples.length; i++) {
    samples[i] = samples[i] * dryMix + wet[i] * wetMix;
  }
}

/**
 * Broadcast Studio Depth & Voice Mastering Chain for long-form Bengali storytelling:
 * 1. DC offset removal + 65 Hz sub-rumble high-pass filter (preserves baritone chest fundamentals).
 * 2. Proximity Chest Warmth (135 Hz) + Anti-Boxiness Carve (270 Hz) + Consonant Presence (3.1 kHz) + Studio Air (7.4 kHz).
 * 3. Split-band dynamic De-Esser (smooths harsh স/শ/ছ sibilance).
 * 4. Optical-style Broadcast Vocal Compressor (velvety consistent vocal density).
 * 5. Even-harmonic Analog Tube Preamp Warmth + Acoustic-Treated Studio Booth Early Reflections.
 * 6. Leading/trailing dead-air clamp + Target Broadcast Loudness (-18 / -16 / -14 dB) + Soft True-Peak Limiter.
 */
function masterBengaliVoicePcm16(
  pcm: Buffer,
  sampleRate = 24000,
  options: {
    studioMastering?: boolean;
    studioDepth?: StudioDepthSettings;
    voiceGender?: 'male' | 'female';
    matchLoudness?: boolean;
    trimEdges?: boolean;
  } = {},
): Buffer {
  const {
    studioMastering = true,
    voiceGender = 'male',
    matchLoudness = true,
    trimEdges = true,
  } = options;
  const depth = sanitizeStudioDepth(options.studioDepth ?? DEFAULT_STUDIO_DEPTH);
  const rawCount = Math.floor(pcm.length / 2);
  if (rawCount === 0) return Buffer.alloc(0);

  const floats = new Float32Array(rawCount);
  let dcSum = 0;
  for (let i = 0; i < rawCount; i++) {
    const v = pcm.readInt16LE(i * 2) / 32768;
    floats[i] = v;
    dcSum += v;
  }

  // 1. Remove DC offset
  const dcMean = dcSum / rawCount;
  for (let i = 0; i < rawCount; i++) {
    floats[i] -= dcMean;
  }

  // 2. Full Studio Depth & Broadcast Mastering Chain (calibrated per male/female fundamental range)
  if (studioMastering) {
    const hpfHz = voiceGender === 'female' ? 85 : 65;
    const warmthHz = voiceGender === 'female' ? 185 : 135;
    const antiMudHz = voiceGender === 'female' ? 320 : 270;

    // Sub-rumble clean cut while preserving natural vocal fundamental resonance
    applyBiquadInPlace(floats, makeHighPassBiquad(hpfHz, sampleRate, 0.7071));

    // Close-mic chest/alto proximity warmth
    if (depth.warmthDb > 0.05) {
      applyBiquadInPlace(floats, makePeakingEqBiquad(warmthHz, sampleRate, depth.warmthDb, 0.85));
    }

    // Dynamic anti-boxiness carve so added warmth stays velvety, never muddy
    const mudCutDb = -(1.1 + depth.warmthDb * 0.16);
    applyBiquadInPlace(floats, makePeakingEqBiquad(antiMudHz, sampleRate, mudCutDb, 1.15));

    // Bengali consonant articulation @ 3.1 kHz + smooth condenser air shimmer @ 7.4 kHz
    if (Math.abs(depth.presenceDb) > 0.05) {
      applyBiquadInPlace(floats, makePeakingEqBiquad(3100, sampleRate, depth.presenceDb, 1.0));
      applyBiquadInPlace(
        floats,
        makeHighShelfBiquad(7400, sampleRate, depth.presenceDb * 0.45, 0.7071),
      );
    }

    // Dynamic split-band de-esser for non-fatiguing 20-min listening
    applyDynamicDeEsser(floats, sampleRate, depth.deEsser);

    // Optical-style vocal density & quiet-whisper leveling
    applyOpticalVocalCompressor(floats, sampleRate, depth.compression);

    // Subtle analog tube preamp harmonic warmth
    applyAnalogTubeWarmth(floats, depth.analogWarmth);

    // Treated vocal-booth early reflections for natural 3D depth without echo
    applyStudioBoothDepth(floats, sampleRate, depth.roomDepth);
  }

  // 3. Trim excessive leading/trailing dead air (>160ms) down to 60ms so stitched chapters pace evenly
  let startIdx = 0;
  let endIdx = rawCount;
  if (trimEdges && rawCount > sampleRate * 0.5) {
    const silenceThreshold = 0.008;
    const padSamples = Math.floor(sampleRate * 0.06);
    const maxLeadSamples = Math.floor(sampleRate * 0.16);

    let firstActive = 0;
    while (firstActive < rawCount && Math.abs(floats[firstActive]) < silenceThreshold) {
      firstActive++;
    }
    if (firstActive > maxLeadSamples && firstActive < rawCount - padSamples) {
      startIdx = Math.max(0, firstActive - padSamples);
    }

    let lastActive = rawCount - 1;
    while (lastActive > startIdx && Math.abs(floats[lastActive]) < silenceThreshold) {
      lastActive--;
    }
    if (rawCount - 1 - lastActive > maxLeadSamples && lastActive > startIdx + padSamples) {
      endIdx = Math.min(rawCount, lastActive + padSamples);
    }
  }

  const sliceLen = Math.max(0, endIdx - startIdx);
  if (sliceLen === 0) return Buffer.alloc(0);

  // 4. Active-speech RMS measurement & tightly bounded broadcast loudness match
  let sumSq = 0;
  let activeCount = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const v = floats[i];
    if (Math.abs(v) > 0.015) {
      sumSq += v * v;
      activeCount++;
    }
  }

  let clampedGain = 1.0;
  if (matchLoudness) {
    // Map targetLoudnessDb (-18 / -16 / -14) to linear active-speech RMS target
    const targetDb = studioMastering ? depth.targetLoudnessDb : -17.5;
    const targetRms = Math.pow(10, targetDb / 20);
    const currentRms = activeCount > 0 ? Math.sqrt(sumSq / activeCount) : targetRms;
    const rawGain = currentRms > 0.008 ? targetRms / currentRms : 1.0;
    clampedGain = Math.max(0.68, Math.min(1.48, rawGain));
  }

  // 5. Soft true-peak limiter (-1.0 dBTP ceiling) + 12ms smooth fade-in/out
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.012), Math.floor(sliceLen / 4));
  const out = Buffer.alloc(sliceLen * 2);

  for (let i = 0; i < sliceLen; i++) {
    let val = floats[startIdx + i] * clampedGain;

    if (val > 0.88) val = 0.88 + Math.tanh((val - 0.88) * 4.5) * 0.09;
    else if (val < -0.88) val = -0.88 + Math.tanh((val + 0.88) * 4.5) * 0.09;

    if (i < fadeSamples) {
      val *= i / fadeSamples;
    } else if (i >= sliceLen - fadeSamples) {
      val *= (sliceLen - 1 - i) / fadeSamples;
    }

    const int16 = Math.max(-32768, Math.min(32767, Math.round(val * 32767)));
    out.writeInt16LE(int16, i * 2);
  }

  return out;
}

function buildWavFromPcm16(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // Linear PCM
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  header.writeUInt16LE(2, 32); // Block align
  header.writeUInt16LE(16, 34); // Bits per sample
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * Packs consecutive Bengali paragraphs into balanced chapters (~1,550 chars ≈ ~1.8–2.1 minutes).
 * Keeps every chapter inside Gemini TTS's highest-clarity prosody sweet spot without late-chunk speed drift.
 */
export function splitBengaliIntoConsistentSegments(scriptText: string, maxChars = 1550): string[] {
  const paragraphs = scriptText
    .split(/\n\s*\n+/)
    .map((p) => p.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);

  if (paragraphs.length === 0) {
    return [scriptText.trim()];
  }

  const segments: string[] = [];
  let currentChapter = '';

  const pushOversizedParagraph = (para: string) => {
    const sentences = para
      .split(/(?<=[।?!.])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    let chunk = '';
    for (const sentence of sentences) {
      if (!chunk) {
        chunk = sentence;
      } else if (chunk.length + 1 + sentence.length <= maxChars) {
        chunk = `${chunk} ${sentence}`;
      } else {
        segments.push(chunk);
        chunk = sentence;
      }
    }
    if (chunk) {
      segments.push(chunk);
    }
  };

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (currentChapter) {
        segments.push(currentChapter);
        currentChapter = '';
      }
      pushOversizedParagraph(para);
      continue;
    }

    if (!currentChapter) {
      currentChapter = para;
    } else if (currentChapter.length + 2 + para.length <= maxChars) {
      currentChapter = `${currentChapter}\n\n${para}`;
    } else {
      segments.push(currentChapter);
      currentChapter = para;
    }
  }

  if (currentChapter) {
    segments.push(currentChapter);
  }

  return segments.length > 0 ? segments : [scriptText.trim()];
}

export async function generateBengaliTtsUnary(params: TtsRequestParams) {
  const payload = buildTtsPayload(params);
  const useMastering = params.mode === 'single' ? params.studioMastering !== false : false;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await getTtsAi().models.generateContent(payload as never);
      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;

      if (!base64Audio) {
        throw new Error(
          'The Gemini TTS model did not return audio data. Try shortening or simplifying the Bengali passage.',
        );
      }

      const rawBuffer = Buffer.from(base64Audio, 'base64');
      const hasRiffHeader =
        rawBuffer.length >= 44 && rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF';
      let wavBuffer = hasRiffHeader ? rawBuffer : buildWavFromPcm16(rawBuffer, 24000);
      let sampleRate = 24000;

      if (useMastering) {
        const extracted = extractWavPcmData(wavBuffer);
        sampleRate = extracted.sampleRate || 24000;
        const masteredPcm = masterBengaliVoicePcm16(extracted.pcm, sampleRate, {
          studioMastering: true,
          studioDepth: params.mode === 'single' ? params.studioDepth : undefined,
          voiceGender: params.mode === 'single' ? getVoiceGender(params.voiceName) : 'male',
          matchLoudness: true,
          trimEdges: true,
        });
        wavBuffer = buildWavFromPcm16(masteredPcm, sampleRate);
      }

      const durationSec = parseWavDurationSeconds(wavBuffer);

      return {
        audioBase64: wavBuffer.toString('base64'),
        wavBuffer,
        mimeType: 'audio/wav',
        model: payload.model,
        durationSec,
        sampleRate,
      };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransientServer =
        msg.includes('503') || msg.includes('500') || msg.includes('ECONNRESET');
      const isTransientRateLimit =
        (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) &&
        !msg.includes('limit: 0') &&
        !msg.includes('limit:0');
      if (attempt === 0 && (isTransientServer || isTransientRateLimit)) {
        await new Promise((r) => setTimeout(r, isTransientRateLimit ? 1500 : 700));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

/**
 * Generates and studio-masters one single chapter returning raw binary WAV Buffer
 * (eliminates huge Base64 JSON payloads for 16–20 minute stories).
 */
export async function generateMasteredChapterWav(params: SingleTtsParams): Promise<{
  wavBuffer: Buffer;
  durationSec: number;
  sampleRate: number;
  model: TtsModelId;
  seed: number;
}> {
  const lockedSeed =
    typeof params.seed === 'number' && Number.isInteger(params.seed) && params.seed > 0
      ? params.seed
      : 4281;

  const result = await generateBengaliTtsUnary({
    ...params,
    seed: lockedSeed,
    studioMastering: params.studioMastering !== false,
  });

  return {
    wavBuffer: result.wavBuffer,
    durationSec: result.durationSec,
    sampleRate: result.sampleRate,
    model: result.model,
    seed: lockedSeed,
  };
}

export type VideoProgressEvent =
  | { type: 'progress'; current: number; total: number; preview: string }
  | {
      type: 'complete';
      audioBase64: string;
      mimeType: string;
      model: TtsModelId;
      durationSec: number;
      sampleRate: number;
      segmentsCount: number;
      seed: number;
    };

/**
 * Legacy SSE Full-Video Consistency Pipeline (kept for compatibility; long 16–20 min videos
 * should use /api/tts/plan-chapters + /api/tts/chapter for zero-OOM binary stitching & resume).
 */
export async function* generateConsistentLongVideoTts(
  params: SingleTtsParams & { paragraphPauseMs?: number },
): AsyncGenerator<VideoProgressEvent> {
  const segments = splitBengaliIntoConsistentSegments(params.scriptText, 1550);
  const lockedSeed =
    typeof params.seed === 'number' && Number.isInteger(params.seed) && params.seed > 0
      ? params.seed
      : 4281;
  const pauseMs = Math.max(250, Math.min(2000, Number(params.paragraphPauseMs ?? 1000)));
  const useMastering = params.studioMastering !== false;

  const normalizedPcmParts: Buffer[] = [];
  let detectedSampleRate = 24000;

  for (let idx = 0; idx < segments.length; idx++) {
    const segText = segments[idx];
    yield {
      type: 'progress',
      current: idx + 1,
      total: segments.length,
      preview: segText.replace(/\s+/g, ' ').slice(0, 72),
    };

    const result = await generateBengaliTtsUnary({
      ...params,
      scriptText: segText,
      seed: lockedSeed,
      studioMastering: useMastering,
    });

    const { pcm, sampleRate } = extractWavPcmData(result.wavBuffer);
    detectedSampleRate = sampleRate || 24000;
    normalizedPcmParts.push(pcm);

    if (idx < segments.length - 1) {
      const silenceSamples = Math.floor((detectedSampleRate * pauseMs) / 1000);
      normalizedPcmParts.push(Buffer.alloc(silenceSamples * 2));
    }
  }

  const stitchedPcm = Buffer.concat(normalizedPcmParts);
  const finalWav = buildWavFromPcm16(stitchedPcm, detectedSampleRate);
  const durationSec = parseWavDurationSeconds(finalWav);

  yield {
    type: 'complete',
    audioBase64: finalWav.toString('base64'),
    mimeType: 'audio/wav',
    model: params.model,
    durationSec,
    sampleRate: detectedSampleRate,
    segmentsCount: segments.length,
    seed: lockedSeed,
  };
}

export async function* streamBengaliTtsPcm(params: TtsRequestParams): AsyncGenerator<string> {
  const payload = buildTtsPayload(params);
  const stream = await getTtsAi().models.generateContentStream(payload as never);
  for await (const chunk of stream) {
    const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (data) {
      yield data;
    }
  }
}

export interface StoryAssistParams {
  action: 'write' | 'polish' | 'transliterate';
  mode: NarrationMode;
  promptOrDraft: string;
  genreLabel?: string;
  cadence?: BengaliCadence;
  includeVocalCues?: boolean;
  speakerOneName?: string;
  speakerTwoName?: string;
}

export async function runBengaliStoryAssist(params: StoryAssistParams): Promise<{
  title?: string;
  scriptText: string;
  turns?: Array<{ speakerSlot: 1 | 2; text: string }>;
}> {
  const {
    action,
    mode,
    promptOrDraft,
    genreLabel = 'Calm nostalgic Bangladeshi life-storytelling (জীবনের গল্প)',
    cadence = 'bangladeshi-standard',
    includeVocalCues = false,
    speakerOneName = 'সুবীর',
    speakerTwoName = 'অনন্যা',
  } = params;

  const isCalmLifeStory = genreLabel.toLowerCase().includes('life-story') || genreLabel.includes('জীবনের গল্প');
  const dialectGuidance =
    cadence === 'bangladeshi-standard'
      ? 'Write in warm, natural Bangladeshi standard colloquial Bengali (প্রমিত বাংলাদেশী চলিত বাংলা, e.g., আম্মা/আব্বা/মফস্বল/উঠোন where natural).'
      : cadence === 'kolkata-literary'
        ? 'Write in refined, natural Kolkata literary colloquial Bengali.'
        : 'Write in warm, natural standard colloquial Bengali.';

  const cueGuidance =
    includeVocalCues && !isCalmLifeStory
      ? 'Where emotionally natural (1–2 times max), weave subtle <laugh> or <gasp> only if genuinely fitting the mood.'
      : 'Do NOT include any <breath>, angle-bracket tags, or stage directions; create calm natural breathing room purely through clean Bengali punctuation (। , —) and blank lines between paragraphs.';

  let systemInstruction = '';
  let userPrompt = '';

  if (action === 'transliterate') {
    systemInstruction =
      'You are an expert Bengali linguist. Convert the user’s Romanized Bengali (Banglish) or mixed Bengali text into completely natural, accurate Unicode Bengali script (চলিত বাংলা). Preserve meaning, warmth, and natural spoken punctuation (দাঁড়ি ।, কমা, প্রশ্নবোধক চিহ্ন). Output ONLY the Bengali text with no explanations or markdown.';
    userPrompt = promptOrDraft;
  } else if (action === 'polish') {
    systemInstruction =
      mode === 'dialogue'
        ? `You are a veteran Bengali audio-drama director. ${dialectGuidance} Polish the following two-speaker Bengali dialogue between "${speakerOneName}" and "${speakerTwoName}" so it sounds deeply natural, calm, and vivid when read aloud. Keep every line prefixed as "${speakerOneName}: ..." or "${speakerTwoName}: ...". ${cueGuidance} Output ONLY the polished dialogue lines, one turn per line, with no markdown fences or extra commentary.`
        : `You are an acclaimed Bengali audiobook & YouTube storytelling director. ${dialectGuidance} Polish the user's Bengali passage so it flows with effortless calmness, reflective breathing room, and steady emotional warmth—breaking overly long lines into clear paragraphs separated by blank lines, refining punctuation (। , —) for natural pauses, and removing stiff or theatrical wording while preserving the exact meaning. ${cueGuidance} Output ONLY the polished Bengali text with no commentary.`;
    userPrompt = promptOrDraft;
  } else {
    systemInstruction =
      mode === 'dialogue'
        ? `You are an acclaimed Bengali audio-drama writer. ${dialectGuidance} Write an atmospheric, natural 6-to-8 turn Bengali conversation/mini-drama (about 130–180 Bengali words total) between "${speakerOneName}" and "${speakerTwoName}" in the genre: ${genreLabel}. ${cueGuidance} Format STRICTLY as one turn per line starting with "${speakerOneName}:" or "${speakerTwoName}:". Do not add titles, headings, or markdown.`
        : isCalmLifeStory
          ? `You are a master Bangladeshi life-storyteller known for quiet, deeply relatable, nostalgic YouTube audio stories ("জীবনের গল্প, মানুষের গল্প"). ${dialectGuidance} Write a deeply moving, calm, grounded 3-paragraph Bengali narrative (about 150–210 Bengali words, separated by blank lines between paragraphs) with an unforgettable quiet opening hook, realistic everyday details of family or 90s memories, and a gentle reflective closing thought. Keep sentences clean, unhurried, and human—never melodramatic. ${cueGuidance} Output ONLY the Bengali story text with no title, preamble, or markdown.`
          : `You are an acclaimed Bengali storyteller. ${dialectGuidance} Write a captivating, natural spoken Bengali short story (about 130–180 Bengali words across 2–3 paragraphs separated by blank lines) in the genre: ${genreLabel}. ${cueGuidance} Output ONLY the Bengali story text with no title, preamble, or markdown.`;
    userPrompt = `Write a Bengali storytelling script about: ${promptOrDraft}`;
  }

  const response = await getAi().models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: userPrompt,
    config: {
      systemInstruction,
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('Could not generate Bengali script text. Please try again.');
  }

  if (mode === 'dialogue' && action !== 'transliterate') {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const turns: Array<{ speakerSlot: 1 | 2; text: string }> = [];
    for (const line of lines) {
      if (line.startsWith(`${speakerOneName}:`)) {
        turns.push({ speakerSlot: 1, text: line.slice(speakerOneName.length + 1).trim() });
      } else if (line.startsWith(`${speakerTwoName}:`)) {
        turns.push({ speakerSlot: 2, text: line.slice(speakerTwoName.length + 1).trim() });
      } else if (line.includes(':')) {
        const idx = line.indexOf(':');
        const label = line.slice(0, idx).trim();
        const body = line.slice(idx + 1).trim();
        const slot: 1 | 2 =
          label === speakerTwoName ||
          (turns.length > 0 && turns[turns.length - 1].speakerSlot === 1 && label !== speakerOneName)
            ? 2
            : 1;
        if (body) turns.push({ speakerSlot: slot, text: body });
      } else if (turns.length > 0) {
        turns[turns.length - 1].text = `${turns[turns.length - 1].text} ${line}`;
      } else {
        turns.push({ speakerSlot: 1, text: line });
      }
    }

    return {
      scriptText: text,
      turns: turns.length > 0 ? turns : [{ speakerSlot: 1, text }],
    };
  }

  return { scriptText: text };
}
