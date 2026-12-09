export type TtsModelId =
  | 'gemini-3.8-flash-lite-tts'
  | 'gemini-3.8-flash-tts'
  | 'gemini-2.5-pro-preview-tts'
  | 'gemini-2.5-flash-preview-tts';

export type GeminiVoiceName =
  | 'Puck'
  | 'Umbriel'
  | 'Algieba'
  | 'Enceladus'
  | 'Charon'
  | 'Schedar'
  | 'Achird'
  | 'Orus'
  | 'Alnilam'
  | 'Iapetus'
  | 'Sadaltager'
  | 'Zubenelgenubi'
  | 'Rasalgethi'
  | 'Algenib'
  | 'Fenrir'
  | 'Sadachbia'
  | 'Sulafat'
  | 'Vindemiatrix'
  | 'Achernar'
  | 'Despina'
  | 'Kore'
  | 'Gacrux'
  | 'Callirrhoe'
  | 'Aoede'
  | 'Zephyr'
  | 'Erinome'
  | 'Leda'
  | 'Autonoe'
  | 'Laomedeia'
  | 'Pulcherrima';

export type NarrationMode = 'single' | 'dialogue';

export type CalmnessPace = 'deep-calm' | 'steady' | 'warm-conversational';

export type BengaliCadence = 'bangladeshi-standard' | 'kolkata-literary' | 'neutral-bengali';

export type StudioDepthPresetId =
  | 'voice-optimal'
  | 'jiboner-golpo'
  | 'velvet-night'
  | 'crisp-documentary'
  | 'natural-raw'
  | 'custom';

export type LoudnessTargetDb = -18 | -16 | -14;

export interface StudioDepthSettings {
  presetId: StudioDepthPresetId;
  /** Close-mic chest/vocal warmth @ 135 Hz (male) or 185 Hz (female) (0 to +6 dB) */
  warmthDb: number;
  /** Bengali consonant clarity @ 3.1 kHz + studio air @ 7.4 kHz (-2 to +4 dB) */
  presenceDb: number;
  /** Split-band dynamic sibilance control for smooth স/শ/ছ (0 to 100%) */
  deEsser: number;
  /** Optical-style vocal density & quiet-whisper leveling (0 to 100%) */
  compression: number;
  /** Even-harmonic analog tube preamp warmth (0 to 100%) */
  analogWarmth: number;
  /** Acoustic-treated booth early reflections for 3D depth without echo (0 to 100%) */
  roomDepth: number;
  /** Broadcast active-speech loudness target (-18 Quiet, -16 YouTube/Podcast, -14 Punchy) */
  targetLoudnessDb: LoudnessTargetDb;
}

export const DEFAULT_STUDIO_DEPTH: StudioDepthSettings = {
  presetId: 'voice-optimal',
  warmthDb: 3.0,
  presenceDb: 1.5,
  deEsser: 40,
  compression: 45,
  analogWarmth: 30,
  roomDepth: 18,
  targetLoudnessDb: -16,
};

export function sanitizeStudioDepth(raw: unknown): StudioDepthSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_STUDIO_DEPTH };
  }
  const rec = raw as Record<string, unknown>;
  const clamp = (val: unknown, min: number, max: number, fallback: number) => {
    const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
    return Math.max(min, Math.min(max, n));
  };
  const validPresets: readonly StudioDepthPresetId[] = [
    'voice-optimal',
    'jiboner-golpo',
    'velvet-night',
    'crisp-documentary',
    'natural-raw',
    'custom',
  ];
  const presetId = validPresets.includes(rec.presetId as StudioDepthPresetId)
    ? (rec.presetId as StudioDepthPresetId)
    : 'custom';
  const rawLoudness = rec.targetLoudnessDb;
  const targetLoudnessDb: LoudnessTargetDb =
    rawLoudness === -18 || rawLoudness === -16 || rawLoudness === -14 ? rawLoudness : -16;

  return {
    presetId,
    warmthDb: Number(clamp(rec.warmthDb, 0, 6, DEFAULT_STUDIO_DEPTH.warmthDb).toFixed(1)),
    presenceDb: Number(clamp(rec.presenceDb, -2, 4, DEFAULT_STUDIO_DEPTH.presenceDb).toFixed(1)),
    deEsser: Math.round(clamp(rec.deEsser, 0, 100, DEFAULT_STUDIO_DEPTH.deEsser)),
    compression: Math.round(clamp(rec.compression, 0, 100, DEFAULT_STUDIO_DEPTH.compression)),
    analogWarmth: Math.round(clamp(rec.analogWarmth, 0, 100, DEFAULT_STUDIO_DEPTH.analogWarmth)),
    roomDepth: Math.round(clamp(rec.roomDepth, 0, 100, DEFAULT_STUDIO_DEPTH.roomDepth)),
    targetLoudnessDb,
  };
}

export const ALLOWED_TTS_MODELS: readonly TtsModelId[] = [
  'gemini-3.8-flash-tts',
  'gemini-3.8-flash-lite-tts',
  'gemini-2.5-pro-preview-tts',
  'gemini-2.5-flash-preview-tts',
] as const;

export const DIALOGUE_CAPABLE_MODELS: readonly TtsModelId[] = [
  'gemini-3.8-flash-tts',
  'gemini-2.5-pro-preview-tts',
  'gemini-2.5-flash-preview-tts',
] as const;

export const ALLOWED_VOICES: readonly GeminiVoiceName[] = [
  'Puck',
  'Umbriel',
  'Algieba',
  'Enceladus',
  'Charon',
  'Schedar',
  'Achird',
  'Orus',
  'Alnilam',
  'Iapetus',
  'Sadaltager',
  'Zubenelgenubi',
  'Rasalgethi',
  'Algenib',
  'Fenrir',
  'Sadachbia',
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
] as const;

export const ALLOWED_PACES: readonly CalmnessPace[] = [
  'deep-calm',
  'steady',
  'warm-conversational',
] as const;

export const ALLOWED_CADENCES: readonly BengaliCadence[] = [
  'bangladeshi-standard',
  'kolkata-literary',
  'neutral-bengali',
] as const;

// Synchronized verbatim with firebase-blueprint.json and firestore.rules
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 120,
  EMAIL_MAX: 254,
  PHOTO_URL_MAX: 512,
  TITLE_MAX: 140,
  STYLE_PRESET_MAX: 64,
  STYLE_PROMPT_MAX: 500,
  SCRIPT_TEXT_MAX: 30000,
  SPEAKER_NAME_MAX: 40,
  SPEAKER_STYLE_MAX: 240,
  DURATION_MAX_SEC: 7200,
} as const;

export interface DialogueTurn {
  id: string;
  speakerSlot: 1 | 2;
  text: string;
}

export interface StoryScriptRecord {
  id: string;
  ownerId: string;
  title: string;
  mode: NarrationMode;
  model: TtsModelId;
  voiceName: GeminiVoiceName;
  stylePreset: string;
  stylePrompt: string;
  scriptText: string;
  speakerOneName: string;
  speakerOneVoice: GeminiVoiceName;
  speakerOneStyle: string;
  speakerTwoName: string;
  speakerTwoVoice: GeminiVoiceName;
  speakerTwoStyle: string;
  characterCount: number;
  lastDurationSec: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export const AUDIO_RETENTION_DAYS = 3;
export const AUDIO_RETENTION_MS = AUDIO_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export interface GeneratedAudioTake {
  id: string;
  title: string;
  model: TtsModelId;
  mode: NarrationMode;
  voiceLabel: string;
  styleLabel: string;
  audioUrl: string;
  audioBlob: Blob;
  durationSec: number;
  sampleRate: number;
  streamed: boolean;
  segmentsCount?: number;
  seed?: number;
  createdAtMs: number;
}

export interface SavedAudioRecord {
  id: string;
  ownerId: string;
  title: string;
  model: TtsModelId;
  mode: NarrationMode;
  voiceLabel: string;
  styleLabel: string;
  scriptPreview: string;
  audioBlob: Blob;
  durationSec: number;
  sampleRate: number;
  sizeBytes: number;
  segmentsCount?: number;
  seed?: number;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface SavedAudioItem extends SavedAudioRecord {
  audioUrl: string;
}

export interface ChapterAudioState {
  index: number;
  text: string;
  preview: string;
  status: 'pending' | 'generating' | 'cooldown' | 'done' | 'error';
  audioBlob?: Blob;
  audioUrl?: string;
  durationSec?: number;
  errorMessage?: string;
}

export interface TtsModelInfo {
  id: TtsModelId;
  name: string;
  shortName: string;
  tagline: string;
  bestFor: string;
  supportsDialogue: boolean;
  supportsVoiceDesign: boolean;
  supportsVocalCues: boolean;
  supportsStreaming: boolean;
}

export interface VoiceInfo {
  name: GeminiVoiceName;
  bengaliName: string;
  gender: 'male' | 'female';
  recommendedCalm?: boolean;
  tone: string;
  character: string;
  bestGenres: string;
}

export interface StylePreset {
  id: string;
  label: string;
  bengaliLabel: string;
  description: string;
  stylePrompt: string;
  recommendedModel: TtsModelId;
  recommendedVoice: GeminiVoiceName;
  recommendedPace?: CalmnessPace;
  recommendedCadence?: BengaliCadence;
}

export interface StoryTemplate {
  id: string;
  title: string;
  englishSubtitle: string;
  genre: string;
  mode: NarrationMode;
  model: TtsModelId;
  voiceName: GeminiVoiceName;
  stylePreset: string;
  stylePrompt: string;
  scriptText: string;
  speakerOneName: string;
  speakerOneVoice: GeminiVoiceName;
  speakerOneStyle: string;
  speakerTwoName: string;
  speakerTwoVoice: GeminiVoiceName;
  speakerTwoStyle: string;
  recommendedPace?: CalmnessPace;
  recommendedCadence?: BengaliCadence;
  imageUrl?: string;
  imageAlt?: string;
}
