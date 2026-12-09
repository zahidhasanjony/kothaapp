import {
  DEFAULT_STUDIO_DEPTH,
  type BengaliCadence,
  type CalmnessPace,
  type GeminiVoiceName,
  type StoryTemplate,
  type StudioDepthSettings,
  type StylePreset,
  type TtsModelInfo,
  type VoiceInfo,
} from '../types/story';

export const HERO_STUDIO_IMAGE = '/src/assets/images/hero_bengali_studio_1796780473644.jpg';
export const MONSOON_KOLKATA_IMAGE = '/src/assets/images/story_monsoon_kolkata_1796780473715.jpg';
export const PADMA_DAWN_IMAGE = '/src/assets/images/story_padma_dawn_1796780473280.jpg';

export const TTS_MODELS: TtsModelInfo[] = [
  {
    id: 'gemini-3.8-flash-tts',
    name: 'Gemini 3.8 Flash TTS',
    shortName: '3.8 Flash TTS',
    tagline: 'Free tier · Flagship voice design, calm consistency & two-speaker drama',
    bestFor: 'Calm life-story YouTube videos, emotional depth, vocal cues & dialogue',
    supportsDialogue: true,
    supportsVoiceDesign: true,
    supportsVocalCues: true,
    supportsStreaming: true,
  },
  {
    id: 'gemini-3.8-flash-lite-tts',
    name: 'Gemini 3.8 Flash Lite TTS',
    shortName: '3.8 Flash Lite TTS',
    tagline: 'Free tier · Ultra-steady, non-theatrical Bengali flow & low-latency streaming',
    bestFor: 'Long calm life-stories, audiobooks & consistent tone without dramatic swings',
    supportsDialogue: false,
    supportsVoiceDesign: true,
    supportsVocalCues: false,
    supportsStreaming: true,
  },
  {
    id: 'gemini-2.5-pro-preview-tts',
    name: 'Gemini 2.5 Pro Preview TTS',
    shortName: '2.5 Pro TTS',
    tagline: 'Paid API key required · Studio-grade depth (Playground uses separate web quota)',
    bestFor: 'Cinematic Bengali narrations & drama when a billing-enabled API key is attached',
    supportsDialogue: true,
    supportsVoiceDesign: true,
    supportsVocalCues: false,
    supportsStreaming: true,
  },
  {
    id: 'gemini-2.5-flash-preview-tts',
    name: 'Gemini 2.5 Flash Preview TTS',
    shortName: '2.5 Flash TTS',
    tagline: 'Free tier · Classic Gemini 2.5 controllable Bengali single & dual-speaker TTS',
    bestFor: 'Natural Bengali storytelling, podcasts & multi-speaker scripts',
    supportsDialogue: true,
    supportsVoiceDesign: true,
    supportsVocalCues: false,
    supportsStreaming: true,
  },
];

export function getModelDisplayName(modelId: string, short = false): string {
  const found = TTS_MODELS.find((m) => m.id === modelId);
  if (!found) return modelId;
  return short ? found.shortName : found.name;
}

export const GEMINI_VOICES: VoiceInfo[] = [
  // Featured Calm & Natural Bengali Storytellers
  {
    name: 'Puck',
    bengaliName: 'পাক',
    gender: 'male',
    recommendedCalm: true,
    tone: 'Warm · Natural · Male',
    character: 'Relatable, expressive everyday male voice—pairs wonderfully with Deep Calm',
    bestGenres: 'Bangladeshi life-stories (with Deep Calm), memories, everyday tales, adda',
  },
  {
    name: 'Umbriel',
    bengaliName: 'আম্ব্রিয়েল',
    gender: 'male',
    recommendedCalm: true,
    tone: 'Easy-going · Relaxed · Male',
    character: 'Laid-back lower-middle male timbre with natural conversational ease',
    bestGenres: 'Calm Bangladeshi life-stories (জীবনের গল্প), nostalgic memories, reflections',
  },
  {
    name: 'Algieba',
    bengaliName: 'আলজিবা',
    gender: 'male',
    recommendedCalm: true,
    tone: 'Smooth · Deep Calm · Male',
    character: 'Silky, low-register flowing voice with minimal dramatic spikes',
    bestGenres: 'Long-form YouTube calm narrations, emotional essays, midnight stories',
  },
  {
    name: 'Enceladus',
    bengaliName: 'এনসেলাডাস',
    gender: 'male',
    recommendedCalm: true,
    tone: 'Soft · Intimate · Male',
    character: 'Gentle, close-mic quiet voice for heartfelt family reflections',
    bestGenres: 'Quiet evening memories, emotional letters, soft bedtime narration',
  },
  {
    name: 'Charon',
    bengaliName: 'ক্যারন',
    gender: 'male',
    recommendedCalm: true,
    tone: 'Grounded · Baritone · Male',
    character: 'Steady, informative, empathetic baritone with consistent volume',
    bestGenres: 'Full-video calm storytelling, biographies, thoughtful reflections',
  },
  {
    name: 'Schedar',
    bengaliName: 'শেডার',
    gender: 'male',
    recommendedCalm: true,
    tone: 'Even · Steady · Male',
    character: 'Ultra-balanced, flat-energy delivery without theatrical pitch swings',
    bestGenres: 'Long consistent YouTube videos, documentaries, audiobooks',
  },
  {
    name: 'Achird',
    bengaliName: 'আকার্ড',
    gender: 'male',
    recommendedCalm: true,
    tone: 'Friendly · Warm · Male',
    character: 'Approachable, close-friend warmth that feels like real conversation',
    bestGenres: '90s childhood nostalgia, family stories, conversational Bangla',
  },
  {
    name: 'Sulafat',
    bengaliName: 'সুলাফাত',
    gender: 'female',
    recommendedCalm: true,
    tone: 'Warm · Soothing · Female',
    character: 'Comforting, empathetic female voice with smooth natural Bengali flow',
    bestGenres: 'Emotional life-stories, family nostalgia, soothing narration',
  },
  {
    name: 'Vindemiatrix',
    bengaliName: 'ভিন্দেমিয়াত্রিক্স',
    gender: 'female',
    recommendedCalm: true,
    tone: 'Gentle · Calm · Female',
    character: 'Soft, serene female timbre suited for quiet reflective prose',
    bestGenres: 'Letters, poetry, tender Bengali memories, evening reflections',
  },
  {
    name: 'Kore',
    bengaliName: 'কোরি',
    gender: 'female',
    recommendedCalm: true,
    tone: 'Clear · Lyrical · Female',
    character: 'Crisp, lyrical female articulation with balanced emotional poise',
    bestGenres: 'Folk tales, classic Bengali literature, audiobooks',
  },

  // Additional Male Natural Bengali Voices
  {
    name: 'Orus',
    bengaliName: 'ওরাস',
    gender: 'male',
    tone: 'Firm · Composed · Male',
    character: 'Confident, grounded male narrator with crisp Bengali diction',
    bestGenres: 'Life lessons, historical essays, serious narration',
  },
  {
    name: 'Alnilam',
    bengaliName: 'আলনিলাম',
    gender: 'male',
    tone: 'Firm · Steady · Male',
    character: 'Clear, authoritative yet warm male voice with even pacing',
    bestGenres: 'Documentary narration, motivational life-stories, explainers',
  },
  {
    name: 'Iapetus',
    bengaliName: 'আয়াপেটাস',
    gender: 'male',
    tone: 'Clear · Natural · Male',
    character: 'Clean, articulate everyday male voice without heavy coloration',
    bestGenres: 'Modern Bengali fiction, podcasts, clear narration',
  },
  {
    name: 'Sadaltager',
    bengaliName: 'সাদালটাগার',
    gender: 'male',
    tone: 'Knowledgeable · Calm · Male',
    character: 'Thoughtful, mentor-like tone with measured pauses',
    bestGenres: 'Philosophy, biographies, reflective life wisdom',
  },
  {
    name: 'Zubenelgenubi',
    bengaliName: 'জুবেনেলজেনুবি',
    gender: 'male',
    tone: 'Casual · Relaxed · Male',
    character: 'Unpolished, natural neighborhood-storyteller vibe',
    bestGenres: 'Village stories, realistic everyday slices of life, adda',
  },
  {
    name: 'Rasalgethi',
    bengaliName: 'রাসালগেথি',
    gender: 'male',
    tone: 'Informative · Measured · Male',
    character: 'Polished, articulate narrator with steady broadcast clarity',
    bestGenres: 'Cultural history, essays, structured storytelling',
  },
  {
    name: 'Algenib',
    bengaliName: 'আলজেনিব',
    gender: 'male',
    tone: 'Gravelly · Mature · Male',
    character: 'Deep, textured mature male voice full of lived-in gravitas',
    bestGenres: 'Elder narrator tales, gritty realism, midnight suspense',
  },
  {
    name: 'Fenrir',
    bengaliName: 'ফেনরির',
    gender: 'male',
    tone: 'Deep · Dramatic · Male',
    character: 'Rich low resonance with cinematic intensity for tense moments',
    bestGenres: 'Midnight suspense, mystery thrillers, dramatic monologues',
  },
  {
    name: 'Sadachbia',
    bengaliName: 'সাদাচবিয়া',
    gender: 'male',
    tone: 'Lively · Energetic · Male',
    character: 'Animated, buoyant male delivery with vivid expression',
    bestGenres: 'Comedy, Gopal Bhar satire, lively dialogue',
  },

  // Additional Female Natural Bengali Voices
  {
    name: 'Despina',
    bengaliName: 'ডেসপিনা',
    gender: 'female',
    tone: 'Smooth · Flowing · Female',
    character: 'Silky, uninterrupted cadence ideal for long audiobooks',
    bestGenres: 'Long Bengali novels, romantic fiction, serene essays',
  },
  {
    name: 'Achernar',
    bengaliName: 'আকারনার',
    gender: 'female',
    tone: 'Soft · Delicate · Female',
    character: 'Light, tender voice with gentle evening intimacy',
    bestGenres: 'Lullabies, quiet reflections, nostalgic short stories',
  },
  {
    name: 'Gacrux',
    bengaliName: 'গ্যাক্রাক্স',
    gender: 'female',
    tone: 'Mature · Wise · Female',
    character: 'Grounded, dignified mature female voice with steady warmth',
    bestGenres: 'Thakurmar Jhuli, family histories, timeless wisdom tales',
  },
  {
    name: 'Callirrhoe',
    bengaliName: 'ক্যালিরোই',
    gender: 'female',
    tone: 'Easy-going · Natural · Female',
    character: 'Relaxed, conversational female voice with organic pauses',
    bestGenres: 'Everyday stories, personal diaries, relaxed podcasts',
  },
  {
    name: 'Aoede',
    bengaliName: 'আওইদি',
    gender: 'female',
    tone: 'Breezy · Melodic · Female',
    character: 'Graceful, airy rhythm with subtle musicality',
    bestGenres: 'Rabindrik prose, monsoon poetry, light fiction',
  },
  {
    name: 'Zephyr',
    bengaliName: 'জেফার',
    gender: 'female',
    tone: 'Bright · Conversational · Female',
    character: 'Crisp contemporary female voice for lively dialogue',
    bestGenres: 'Modern fiction, podcasts, cultural commentary',
  },
  {
    name: 'Erinome',
    bengaliName: 'এরিনোমি',
    gender: 'female',
    tone: 'Clear · Articulate · Female',
    character: 'Precise, clean pronunciation with poised pacing',
    bestGenres: 'Educational stories, essays, literary readings',
  },
  {
    name: 'Leda',
    bengaliName: 'লেদা',
    gender: 'female',
    tone: 'Youthful · Fresh · Female',
    character: 'Warm younger voice full of curiosity and sincerity',
    bestGenres: 'Coming-of-age stories, campus memories, youth fiction',
  },
  {
    name: 'Autonoe',
    bengaliName: 'অটোনোই',
    gender: 'female',
    tone: 'Bright · Warm · Female',
    character: 'Cheerful, welcoming voice with clear articulation',
    bestGenres: 'Children’s stories, uplifting family tales',
  },
  {
    name: 'Laomedeia',
    bengaliName: 'লাওমেদিয়া',
    gender: 'female',
    tone: 'Upbeat · Expressive · Female',
    character: 'Spirited, engaging female voice for animated scenes',
    bestGenres: 'Dual-speaker banter, lighthearted comedy',
  },
  {
    name: 'Pulcherrima',
    bengaliName: 'পালচেরিমা',
    gender: 'female',
    tone: 'Forward · Crisp · Female',
    character: 'Direct, confident voice with strong presence',
    bestGenres: 'Commentary, strong character dialogues, dramas',
  },
];

/**
 * Calibrated best-outcome Bengali studio depth defaults for every single Gemini voice.
 * Tuned individually for each voice's natural register, brightness, sibilance, and chest/alto body.
 */
export const VOICE_OPTIMAL_DEPTH_MAP: Record<GeminiVoiceName, StudioDepthSettings> = {
  // Featured Calm & Natural Bengali Storytellers
  Puck: {
    presetId: 'voice-optimal',
    warmthDb: 3.0,
    presenceDb: 1.5,
    deEsser: 40,
    compression: 45,
    analogWarmth: 30,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Umbriel: {
    presetId: 'voice-optimal',
    warmthDb: 2.4,
    presenceDb: 1.8,
    deEsser: 35,
    compression: 40,
    analogWarmth: 25,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Algieba: {
    presetId: 'voice-optimal',
    warmthDb: 2.0,
    presenceDb: 2.0,
    deEsser: 30,
    compression: 40,
    analogWarmth: 25,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Enceladus: {
    presetId: 'voice-optimal',
    warmthDb: 2.6,
    presenceDb: 1.4,
    deEsser: 45,
    compression: 50,
    analogWarmth: 25,
    roomDepth: 14,
    targetLoudnessDb: -16,
  },
  Charon: {
    presetId: 'voice-optimal',
    warmthDb: 2.2,
    presenceDb: 1.9,
    deEsser: 35,
    compression: 40,
    analogWarmth: 25,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Schedar: {
    presetId: 'voice-optimal',
    warmthDb: 2.5,
    presenceDb: 1.7,
    deEsser: 35,
    compression: 40,
    analogWarmth: 25,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Achird: {
    presetId: 'voice-optimal',
    warmthDb: 2.8,
    presenceDb: 1.6,
    deEsser: 40,
    compression: 45,
    analogWarmth: 28,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Sulafat: {
    presetId: 'voice-optimal',
    warmthDb: 2.2,
    presenceDb: 1.4,
    deEsser: 45,
    compression: 45,
    analogWarmth: 25,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Vindemiatrix: {
    presetId: 'voice-optimal',
    warmthDb: 2.4,
    presenceDb: 1.3,
    deEsser: 45,
    compression: 48,
    analogWarmth: 25,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Kore: {
    presetId: 'voice-optimal',
    warmthDb: 2.5,
    presenceDb: 1.2,
    deEsser: 45,
    compression: 45,
    analogWarmth: 25,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },

  // Additional Male Natural Bengali Voices
  Orus: {
    presetId: 'voice-optimal',
    warmthDb: 2.1,
    presenceDb: 1.6,
    deEsser: 35,
    compression: 40,
    analogWarmth: 22,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Alnilam: {
    presetId: 'voice-optimal',
    warmthDb: 2.0,
    presenceDb: 1.7,
    deEsser: 35,
    compression: 40,
    analogWarmth: 22,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Iapetus: {
    presetId: 'voice-optimal',
    warmthDb: 2.6,
    presenceDb: 1.6,
    deEsser: 35,
    compression: 42,
    analogWarmth: 28,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Sadaltager: {
    presetId: 'voice-optimal',
    warmthDb: 2.5,
    presenceDb: 1.7,
    deEsser: 35,
    compression: 40,
    analogWarmth: 26,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Zubenelgenubi: {
    presetId: 'voice-optimal',
    warmthDb: 2.7,
    presenceDb: 1.7,
    deEsser: 40,
    compression: 45,
    analogWarmth: 25,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Rasalgethi: {
    presetId: 'voice-optimal',
    warmthDb: 2.4,
    presenceDb: 1.6,
    deEsser: 35,
    compression: 42,
    analogWarmth: 24,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Algenib: {
    presetId: 'voice-optimal',
    warmthDb: 1.5,
    presenceDb: 2.2,
    deEsser: 30,
    compression: 40,
    analogWarmth: 20,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Fenrir: {
    presetId: 'voice-optimal',
    warmthDb: 1.6,
    presenceDb: 2.1,
    deEsser: 30,
    compression: 42,
    analogWarmth: 20,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Sadachbia: {
    presetId: 'voice-optimal',
    warmthDb: 3.2,
    presenceDb: 1.2,
    deEsser: 45,
    compression: 48,
    analogWarmth: 30,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },

  // Additional Female Natural Bengali Voices
  Despina: {
    presetId: 'voice-optimal',
    warmthDb: 2.2,
    presenceDb: 1.4,
    deEsser: 45,
    compression: 44,
    analogWarmth: 25,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Achernar: {
    presetId: 'voice-optimal',
    warmthDb: 2.5,
    presenceDb: 1.2,
    deEsser: 50,
    compression: 50,
    analogWarmth: 28,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Gacrux: {
    presetId: 'voice-optimal',
    warmthDb: 1.9,
    presenceDb: 1.6,
    deEsser: 40,
    compression: 42,
    analogWarmth: 24,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Callirrhoe: {
    presetId: 'voice-optimal',
    warmthDb: 2.3,
    presenceDb: 1.5,
    deEsser: 45,
    compression: 45,
    analogWarmth: 26,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Aoede: {
    presetId: 'voice-optimal',
    warmthDb: 2.5,
    presenceDb: 1.2,
    deEsser: 50,
    compression: 45,
    analogWarmth: 28,
    roomDepth: 18,
    targetLoudnessDb: -16,
  },
  Zephyr: {
    presetId: 'voice-optimal',
    warmthDb: 2.7,
    presenceDb: 1.0,
    deEsser: 50,
    compression: 45,
    analogWarmth: 28,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Erinome: {
    presetId: 'voice-optimal',
    warmthDb: 2.3,
    presenceDb: 1.3,
    deEsser: 45,
    compression: 44,
    analogWarmth: 24,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Leda: {
    presetId: 'voice-optimal',
    warmthDb: 2.8,
    presenceDb: 1.0,
    deEsser: 50,
    compression: 46,
    analogWarmth: 28,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Autonoe: {
    presetId: 'voice-optimal',
    warmthDb: 2.6,
    presenceDb: 1.1,
    deEsser: 50,
    compression: 45,
    analogWarmth: 26,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Laomedeia: {
    presetId: 'voice-optimal',
    warmthDb: 2.8,
    presenceDb: 0.9,
    deEsser: 55,
    compression: 48,
    analogWarmth: 28,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
  Pulcherrima: {
    presetId: 'voice-optimal',
    warmthDb: 2.4,
    presenceDb: 0.9,
    deEsser: 50,
    compression: 45,
    analogWarmth: 25,
    roomDepth: 16,
    targetLoudnessDb: -16,
  },
};

export function getVoiceInfo(voiceName: GeminiVoiceName): VoiceInfo {
  return GEMINI_VOICES.find((v) => v.name === voiceName) ?? GEMINI_VOICES[0];
}

export function getOptimalDepthForVoice(voiceName: GeminiVoiceName): StudioDepthSettings {
  const profile = VOICE_OPTIMAL_DEPTH_MAP[voiceName];
  return profile ? { ...profile } : { ...DEFAULT_STUDIO_DEPTH };
}

/**
 * Keeps the Voice Direction Blueprint strictly aligned with the selected narrator's gender.
 * Switching to any female voice updates "adult male / mid-baritone" phrasing to "adult female / warm alto"
 * (and adds explicit female phrasing if the prompt was gender-neutral); switching back restores male phrasing.
 */
export function adaptVoiceDirectionForGender(
  prompt: string,
  gender: 'male' | 'female',
): string {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return gender === 'female'
      ? 'Calm, warm, grounded adult female Bangladeshi storyteller speaking directly to the listener like a close friend in a quiet room. Clear close-mic warm alto in everyday Bangladeshi Bangla (প্রমিত বাংলাদেশী কথ্য বাংলা) with steady unhurried flow.'
      : 'Calm, warm, grounded adult male Bangladeshi storyteller speaking directly to the listener like a close friend in a quiet room. Clear close-mic mid-baritone in everyday Bangladeshi Bangla (প্রমিত বাংলাদেশী কথ্য বাংলা) with steady unhurried flow.';
  }

  if (gender === 'female') {
    let out = trimmed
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

    if (!/\bfemale\b/i.test(out)) {
      if (/\bBengali (folk )?(storyteller|narrator|speaker|voice)\b/i.test(out)) {
        out = out.replace(
          /\bBengali (folk )?(storyteller|narrator|speaker|voice)\b/i,
          'female Bengali $1$2',
        );
      } else if (/\bBangladeshi (storyteller|narrator|speaker|voice)\b/i.test(out)) {
        out = out.replace(
          /\bBangladeshi (storyteller|narrator|speaker|voice)\b/i,
          'female Bangladeshi $1',
        );
      } else {
        out = `Warm female narrator voice. ${out}`;
      }
    }
    return out;
  }

  let out = trimmed
    .replace(/\badult female\b/gi, 'adult male')
    .replace(/\bfemale Bangladeshi\b/gi, 'male Bangladeshi')
    .replace(/\bfemale Bengali\b/gi, 'male Bengali')
    .replace(/\bfemale storyteller\b/gi, 'male storyteller')
    .replace(/\bfemale narrator\b/gi, 'male narrator')
    .replace(/\bfemale speaker\b/gi, 'male speaker')
    .replace(/\bfemale voice\b/gi, 'male voice')
    .replace(/\bwarm alto\b/gi, 'mid-baritone')
    .replace(/\bsoft alto\b/gi, 'mid-baritone')
    .replace(/\bmezzo-soprano\b/gi, 'mid-baritone')
    .replace(/^Warm female narrator voice\.\s*/i, '');

  return out;
}

export const CALMNESS_PACE_OPTIONS: Array<{
  id: CalmnessPace;
  label: string;
  note: string;
}> = [
  {
    id: 'deep-calm',
    label: 'Deep Calm',
    note: 'Slow, soft-spoken & meditative (~115 WPM) with reflective pauses',
  },
  {
    id: 'steady',
    label: 'Steady Story',
    note: 'Balanced, composed storytelling flow (~130 WPM) with even volume',
  },
  {
    id: 'warm-conversational',
    label: 'Warm Natural',
    note: 'Gentle everyday conversational rhythm (~145 WPM)',
  },
];

export const BENGALI_CADENCE_OPTIONS: Array<{
  id: BengaliCadence;
  label: string;
  bengaliLabel: string;
}> = [
  {
    id: 'bangladeshi-standard',
    label: 'Bangladeshi Standard',
    bengaliLabel: 'বাংলাদেশী প্রমিত বাংলা',
  },
  {
    id: 'kolkata-literary',
    label: 'Kolkata Literary',
    bengaliLabel: 'কলকাতা সাহিত্যিক বাংলা',
  },
  {
    id: 'neutral-bengali',
    label: 'Neutral Natural Bangla',
    bengaliLabel: 'স্বাভাবিক প্রমিত বাংলা',
  },
];

export interface StudioDepthPresetOption {
  id: 'jiboner-golpo' | 'velvet-night' | 'crisp-documentary' | 'natural-raw';
  label: string;
  tagline: string;
  settings: {
    presetId: 'jiboner-golpo' | 'velvet-night' | 'crisp-documentary' | 'natural-raw';
    warmthDb: number;
    presenceDb: number;
    deEsser: number;
    compression: number;
    analogWarmth: number;
    roomDepth: number;
    targetLoudnessDb: -18 | -16 | -14;
  };
}

export const STUDIO_DEPTH_PRESETS: StudioDepthPresetOption[] = [
  {
    id: 'jiboner-golpo',
    label: 'Jiboner Golpo',
    tagline: 'SM7B close-mic warmth, silky highs & intimate studio booth depth',
    settings: {
      presetId: 'jiboner-golpo',
      warmthDb: 2.5,
      presenceDb: 1.8,
      deEsser: 35,
      compression: 40,
      analogWarmth: 25,
      roomDepth: 18,
      targetLoudnessDb: -16,
    },
  },
  {
    id: 'velvet-night',
    label: 'Deep Velvet',
    tagline: 'Extra-rich baritone chest depth, softer highs & warm tube body',
    settings: {
      presetId: 'velvet-night',
      warmthDb: 4.2,
      presenceDb: 1.0,
      deEsser: 55,
      compression: 50,
      analogWarmth: 40,
      roomDepth: 24,
      targetLoudnessDb: -16,
    },
  },
  {
    id: 'crisp-documentary',
    label: 'Crisp Broadcast',
    tagline: 'Tight chest punch, forward Bengali articulation & firm radio density',
    settings: {
      presetId: 'crisp-documentary',
      warmthDb: 1.2,
      presenceDb: 2.6,
      deEsser: 30,
      compression: 55,
      analogWarmth: 15,
      roomDepth: 10,
      targetLoudnessDb: -14,
    },
  },
  {
    id: 'natural-raw',
    label: 'Clean Studio',
    tagline: 'Transparent vocal clarity with minimal coloration & dry booth',
    settings: {
      presetId: 'natural-raw',
      warmthDb: 0.5,
      presenceDb: 0.5,
      deEsser: 15,
      compression: 20,
      analogWarmth: 0,
      roomDepth: 0,
      targetLoudnessDb: -18,
    },
  },
];

export const LOUDNESS_TARGET_OPTIONS: Array<{
  db: -18 | -16 | -14;
  label: string;
  note: string;
}> = [
  { db: -18, label: '-18 dB', note: 'Gentle audiobook dynamics' },
  { db: -16, label: '-16 dB', note: 'YouTube & Podcast broadcast standard' },
  { db: -14, label: '-14 dB', note: 'Forward & loud for mobile speakers' },
];

export const STORYTELLING_PRESETS: StylePreset[] = [
  {
    id: 'calm-life-story',
    label: 'Calm Nostalgic Life-Story',
    bengaliLabel: 'জীবনের গল্প — শান্ত ও আবেগঘন',
    description:
      'Grounded, calm everyday Bangladeshi storyteller style — warm, steady, non-breathy & consistent throughout full videos',
    stylePrompt:
      'Calm, warm, grounded adult male Bangladeshi storyteller speaking directly to the listener like a close friend in a quiet room. Clear close-mic mid-baritone in everyday Bangladeshi Bangla (প্রমিত বাংলাদেশী কথ্য বাংলা) with steady unhurried flow and understated warmth. Keep quoted lines soft and calm—never act them out loudly, never whisper breathily, and never recite like poetry (আবৃত্তি).',
    recommendedModel: 'gemini-3.8-flash-tts',
    recommendedVoice: 'Puck',
    recommendedPace: 'deep-calm',
    recommendedCadence: 'bangladeshi-standard',
  },
  {
    id: 'thakurmar-jhuli',
    label: 'Thakurmar Jhuli Folk Tale',
    bengaliLabel: 'ঠাকুরমার ঝুলি',
    description: 'Affectionate, rhythmic Bengali folk storytelling with gentle wonder',
    stylePrompt:
      'Warm, affectionate traditional Bengali folk storyteller speaking softly with gentle wonder, rhythmic pauses, and fireside intimacy.',
    recommendedModel: 'gemini-3.8-flash-lite-tts',
    recommendedVoice: 'Kore',
    recommendedPace: 'steady',
    recommendedCadence: 'neutral-bengali',
  },
  {
    id: 'sunday-suspense',
    label: 'Midnight Suspense & Mystery',
    bengaliLabel: 'সাসপেন্স ও রহস্য',
    description: 'Hushed, cinematic radio-thriller pacing with quiet tension',
    stylePrompt:
      'Deep, hushed, atmospheric Bengali suspense radio narrator. Speak slowly with eerie calm, deliberate dramatic pauses, and rising tension.',
    recommendedModel: 'gemini-3.8-flash-tts',
    recommendedVoice: 'Fenrir',
    recommendedPace: 'deep-calm',
    recommendedCadence: 'kolkata-literary',
  },
  {
    id: 'rabindrik-sahitya',
    label: 'Literary Prose & Poetry',
    bengaliLabel: 'সাহিত্য ও কবিতা',
    description: 'Contemplative, lyrical Bengali recitation with delicate phrasing',
    stylePrompt:
      'Poetic, contemplative Bengali literary voice. Articulate each phrase gracefully with nostalgic warmth and unhurried musical flow.',
    recommendedModel: 'gemini-3.8-flash-lite-tts',
    recommendedVoice: 'Kore',
    recommendedPace: 'deep-calm',
    recommendedCadence: 'kolkata-literary',
  },
  {
    id: 'kolkata-adda',
    label: 'Conversational Adda',
    bengaliLabel: 'আড্ডা ও গল্প',
    description: 'Lively colloquial Bengali (চলিত ভাষা) with natural warmth and wit',
    stylePrompt:
      'Natural, spontaneous colloquial Bengali speaker chatting warmly over evening tea, expressive and relatable with light humor.',
    recommendedModel: 'gemini-3.8-flash-tts',
    recommendedVoice: 'Zephyr',
    recommendedPace: 'warm-conversational',
    recommendedCadence: 'kolkata-literary',
  },
  {
    id: 'shishu-sahitya',
    label: 'Children’s Storytime',
    bengaliLabel: 'শিশু সাহিত্য',
    description: 'Cheerful, clear, animated Bengali narration for young listeners',
    stylePrompt:
      'Cheerful, bright, animated Bengali storyteller reading to children with playful curiosity and crystal-clear articulation.',
    recommendedModel: 'gemini-3.8-flash-lite-tts',
    recommendedVoice: 'Puck',
    recommendedPace: 'warm-conversational',
    recommendedCadence: 'neutral-bengali',
  },
  {
    id: 'custom',
    label: 'Custom Voice Direction',
    bengaliLabel: 'নিজস্ব নির্দেশনা',
    description: 'Write your own Bengali or English voice design prompt below',
    stylePrompt:
      'Natural native Bengali storyteller with warm, unhurried conversational rhythm and subtle emotional depth.',
    recommendedModel: 'gemini-3.8-flash-tts',
    recommendedVoice: 'Puck',
    recommendedPace: 'steady',
    recommendedCadence: 'bangladeshi-standard',
  },
];

export const VOCAL_EXPRESSION_CUES = [
  { token: '<breath>', label: 'Breath', note: 'Natural inhale pause' },
  { token: '<laugh>', label: 'Laugh', note: 'Soft chuckle' },
  { token: '<gasp>', label: 'Gasp', note: 'Sudden suspense gasp' },
  { token: '|হ্যাঁ|', label: '|হ্যাঁ|', note: 'Bengali backchannel' },
  { token: '|আচ্ছা|', label: '|আচ্ছা|', note: 'Conversational nod' },
  { token: '|mhm|', label: '|mhm|', note: 'Subtle hum' },
] as const;

export const STORY_TEMPLATES: StoryTemplate[] = [
  {
    id: 'calm-jiboner-golpo-ammar-dak',
    title: 'নব্বইয়ের দশকের সেই বিকেল আর আম্মার ডাক',
    englishSubtitle: 'A 90s Afternoon & Amma’s Quiet Call (Calm Life-Story)',
    genre: 'Calm Nostalgic Life-Story',
    mode: 'single',
    model: 'gemini-3.8-flash-tts',
    voiceName: 'Puck',
    stylePreset: 'calm-life-story',
    recommendedPace: 'deep-calm',
    recommendedCadence: 'bangladeshi-standard',
    stylePrompt:
      'Calm, warm, grounded adult male Bangladeshi storyteller speaking directly to the listener like a close friend in a quiet room. Clear close-mic mid-baritone in everyday Bangladeshi Bangla (প্রমিত বাংলাদেশী কথ্য বাংলা) with steady unhurried flow and understated warmth. Keep quoted lines soft and calm—never act them out loudly, never whisper breathily, and never recite like poetry (আবৃত্তি).',
    scriptText:
      'মানুষ বড় হয়ে যাওয়ার পর সবচেয়ে বেশি যে জিনিসটা মিস করে, তা হলো কোনো দামি জিনিস নয়—বরং শৈশবের সেই সাধারণ বিকেলগুলো। নব্বইয়ের দশকে তখন আমাদের মফস্বল শহরের বাড়িতে কোনো স্মার্টফোন ছিল না, ছিল শুধু উঠোনের কোণে একটা পেয়ারা গাছ আর বিকেলের নরম রোদ।\n\nসন্ধ্যার আজান পড়ার ঠিক আগে বারান্দা থেকে আম্মার সেই পরিচিত ডাক ভেসে আসত—হাত-মুখ ধুয়ে পড়তে বস। তখন সেই ডাকটা বিরক্তিকর লাগত, মনে হতো আর একটু খেলতে দিলে কী এমন ক্ষতি হতো। অথচ আজ এত বছর পর, শহরের এই কোলাহলের মাঝে বসে মনে হয়, পৃথিবীর সবচেয়ে শান্তির শব্দ ছিল আম্মার ওই সাধারণ ডাকটুকুই।\n\nসময় বদলে যায়, বাড়ির পুরনো দেয়ালগুলো ভেঙে নতুন দালান ওঠে, কিন্তু মানুষের ভেতরে সেই ছোট্ট বিকেলটা চিরদিন চুপচাপ বেঁচে থাকে।',
    speakerOneName: 'রাহাত',
    speakerOneVoice: 'Charon',
    speakerOneStyle: 'Deeply calm, nostalgic Bangladeshi storyteller',
    speakerTwoName: 'তানভীর',
    speakerTwoVoice: 'Zephyr',
    speakerTwoStyle: 'Quiet, empathetic listener',
    imageUrl: PADMA_DAWN_IMAGE,
    imageAlt: 'Serene misty Bengal river at dawn evoking quiet nostalgia',
  },
  {
    id: 'monsoon-north-kolkata',
    title: 'বর্ষার সন্ধ্যায় উত্তর কলকাতা',
    englishSubtitle: 'Monsoon Evening in North Kolkata',
    genre: 'Literary Nostalgia',
    mode: 'single',
    model: 'gemini-3.8-flash-lite-tts',
    voiceName: 'Kore',
    stylePreset: 'rabindrik-sahitya',
    recommendedPace: 'deep-calm',
    recommendedCadence: 'kolkata-literary',
    stylePrompt:
      'Poetic, contemplative Bengali literary voice. Articulate each phrase gracefully with nostalgic warmth, soft rain-evening intimacy, and unhurried musical flow.',
    scriptText:
      'শ্রাবণের সন্ধ্যা নামলেই উত্তর কলকাতার সরু গলিগুলো কেমন যেন চুপ করে যায়। পুরনো খড়খড়ি জানালার ফাঁক দিয়ে ভেজা মাটির গন্ধ ভেসে আসে, আর দূরের ট্রাম লাইনের ওপর বৃষ্টির ফোঁটা পড়ে রূপোলী আলোয় চিকচিক করে।\n\nবারান্দার কোণে চায়ের কাপ হাতে দাঁড়িয়ে থাকলে মনে হয়, সময় যেন এখানে এখনও থমকে আছে। হারিয়ে যাওয়া চিঠি, পুরনো গ্রামোফোনের সুর, আর ছেলেবেলার সেই পরিচিত ডাক—সব যেন এই বৃষ্টির শব্দে আবার ফিরে আসে।',
    speakerOneName: 'অনন্যা',
    speakerOneVoice: 'Kore',
    speakerOneStyle: 'Warm, nostalgic Bengali narrator',
    speakerTwoName: 'সুবীর',
    speakerTwoVoice: 'Charon',
    speakerTwoStyle: 'Calm, thoughtful Bengali listener',
    imageUrl: MONSOON_KOLKATA_IMAGE,
    imageAlt: 'Rain-slicked historic Kolkata lane at dusk with glowing streetlamps',
  },
  {
    id: 'locked-door-suspense',
    title: 'পুরনো বাড়ির বন্ধ দরজা',
    englishSubtitle: 'The Locked Door of the Old Mansion',
    genre: 'Midnight Suspense',
    mode: 'single',
    model: 'gemini-3.8-flash-tts',
    voiceName: 'Fenrir',
    stylePreset: 'sunday-suspense',
    recommendedPace: 'deep-calm',
    recommendedCadence: 'kolkata-literary',
    stylePrompt:
      'Hushed, cinematic Bengali thriller narrator like a late-night radio mystery. Slow down before revelations, lower pitch on eerie details, and build quiet tension.',
    scriptText:
      'রাত তখন ঠিক বারোটা বেজে পাঁচ। <breath> বাইরে ঝোড়ো বাতাসে পাইন গাছগুলো দুলে উঠছে, আর বাড়ির তিনতলার সেই বন্ধ ঘরটা থেকে আবার ভেসে এল হালকা পায়ের শব্দ। অথচ দারোয়ান বলেছিল, গত বিশ বছরে কেউ ওই ঘরের তালা খোলেনি।\n\nহাতের টর্চটা জ্বালিয়ে সিঁড়ি দিয়ে ওপরে উঠতেই, হঠাৎ ঘরের ভেতর থেকে পুরনো ঘড়িটা ঢং করে বেজে উঠল। <gasp> আর ঠিক তখনই, দরজার নিচের ফাঁক দিয়ে ঠান্ডা বাতাসের সাথে ভেসে এল অচেনা কর্পূরের গন্ধ।',
    speakerOneName: 'সৌম্য',
    speakerOneVoice: 'Fenrir',
    speakerOneStyle: 'Tense, hushed thriller narrator',
    speakerTwoName: 'তানিয়া',
    speakerTwoVoice: 'Kore',
    speakerTwoStyle: 'Whispering, anxious companion',
    imageUrl: HERO_STUDIO_IMAGE,
    imageAlt: 'Broadcast microphone beside a handwritten Bengali literary notebook on a walnut desk',
  },
  {
    id: 'tea-stall-adda-dialogue',
    title: 'চায়ের দোকানে বৃষ্টির আড্ডা',
    englishSubtitle: 'Rainy Afternoon Tea-Stall Adda',
    genre: 'Dual-Speaker Adda',
    mode: 'dialogue',
    model: 'gemini-3.8-flash-tts',
    voiceName: 'Puck',
    stylePreset: 'kolkata-adda',
    recommendedPace: 'warm-conversational',
    recommendedCadence: 'kolkata-literary',
    stylePrompt: 'Lively colloquial Bengali banter between two old friends at a roadside tea stall.',
    scriptText:
      'সুবীর: আরে অনন্যা, এই তুমুল বৃষ্টির মধ্যে তুমি ছাতা না নিয়েই চলে এলে? <laugh> ভিজে তো একদম কাক হয়ে গেছ!\nঅনন্যা: আর বলো না সুবীর, |হ্যাঁ| বাড়ি থেকে বেরোনোর সময় আকাশটা একদম পরিষ্কার ছিল। মাঝরাস্তায় হঠাৎ ঝমঝমিয়ে বৃষ্টি নামল!\nসুবীর: যাক, ভালোই হয়েছে। এইরকম দিনে মাটির ভাঁড়ে গরম আদা-চা আর পুরনো দিনের গল্প না হলে জমেই না। <breath> মনে আছে কলেজ স্ট্রিটের সেই বইমেলার বিকেলটা?\nঅনন্যা: |আচ্ছা| মনে থাকবে না আবার! সেদিনও ঠিক এমনই বৃষ্টি নেমেছিল, আর আমরা দুজনেই নতুন বইগুলো বাঁচাতে গিয়ে পুরো ভিজে গিয়েছিলাম। <laugh>',
    speakerOneName: 'সুবীর',
    speakerOneVoice: 'Puck',
    speakerOneStyle: 'Warm, cheerful, playful Bengali friend speaking naturally in colloquial Bangla',
    speakerTwoName: 'অনন্যা',
    speakerTwoVoice: 'Zephyr',
    speakerTwoStyle: 'Bright, expressive, affectionate Bengali friend with lively conversational rhythm',
  },
  {
    id: 'thakurmar-jhuli-folk',
    title: 'সোনার কাঠি ও রূপার কাঠি',
    englishSubtitle: 'The Golden Wand and the Silver Wand',
    genre: 'Classic Folk Tale',
    mode: 'single',
    model: 'gemini-3.8-flash-lite-tts',
    voiceName: 'Kore',
    stylePreset: 'thakurmar-jhuli',
    recommendedPace: 'steady',
    recommendedCadence: 'neutral-bengali',
    stylePrompt:
      'Warm, affectionate traditional Bengali grandmotherly storyteller narrating a classic fairy tale with gentle melody and clear pauses.',
    scriptText:
      'অনেক অনেক দিন আগে, সাত সমুদ্র তেরো নদীর ওপারে ছিল এক শান্ত রাজপুরী। সেখানে পাখিরা গাইত ভোরের গান, আর বাতাসে ভেসে বেড়াত শিউলি ফুলের মিষ্টি সুবাস।\n\nকিন্তু এক শীতের রাতে অচেনা জাদুর ঘুমে পুরো রাজপুরী নিস্তব্ধ হয়ে গেল। তখন ছোট্ট রাজপুত্র ঘোড়ায় চেপে বেরিয়ে পড়ল সোনার কাঠি আর রূপার কাঠির খোঁজে—যে কাঠির ছোঁয়ায় আবার প্রাণ ফিরে পাবে তার প্রিয় দেশ।',
    speakerOneName: 'ঠাকুমা',
    speakerOneVoice: 'Kore',
    speakerOneStyle: 'Affectionate traditional Bengali folk narrator',
    speakerTwoName: 'রাজপুত্র',
    speakerTwoVoice: 'Puck',
    speakerTwoStyle: 'Brave, youthful voice',
  },
  {
    id: 'morning-train-mystery-dialogue',
    title: 'সকালের ট্রেনে অচেনা যাত্রী',
    englishSubtitle: 'The Stranger on the Morning Train',
    genre: 'Dual-Speaker Mystery Drama',
    mode: 'dialogue',
    model: 'gemini-3.8-flash-tts',
    voiceName: 'Charon',
    stylePreset: 'sunday-suspense',
    recommendedPace: 'deep-calm',
    recommendedCadence: 'kolkata-literary',
    stylePrompt: 'Atmospheric two-speaker Bengali radio mystery inside a misty morning train compartment.',
    scriptText:
      'অর্ণব: শুনুন, আপনি কি শিলিগুড়ি যাচ্ছেন? <breath> জানালার পাশে রাখা ওই পিতলের বাক্সটা দেখে আমার বড় চেনা মনে হচ্ছে।\nনন্দিনী: |আচ্ছা| তাই নাকি? কিন্তু এই বাক্সটা তো আমার দাদুর আমলের, তিরিশ বছর পর আজ প্রথম আলমারি থেকে বার করেছি।\nঅর্ণব: ঠিক সেই কারণেই তো অবাক হলাম। বাক্সের ঢাকনার ওপর যে ছোট্ট পদ্মফুলের নকশাটা আছে—ওটা ১৯৬২ সালে শান্তিনিকেতনের এক শিল্পী মাত্র দুটো বানিয়েছিলেন।\nনন্দিনী: <gasp> আপনি এত কথা জানলেন কীভাবে? দ্বিতীয় বাক্সটা কি তবে আপনার কাছে আছে?',
    speakerOneName: 'অর্ণব',
    speakerOneVoice: 'Charon',
    speakerOneStyle: 'Calm, observant, mysterious Bengali detective voice with measured pauses',
    speakerTwoName: 'নন্দিনী',
    speakerTwoVoice: 'Kore',
    speakerTwoStyle: 'Articulate, intrigued Bengali woman shifting from calm politeness to quiet astonishment',
  },
];

export function parseDialogueTurns(
  scriptText: string,
  speakerOneName: string,
  speakerTwoName: string,
): Array<{ id: string; speakerSlot: 1 | 2; text: string }> {
  const lines = scriptText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [
      { id: 'turn-1', speakerSlot: 1, text: '' },
      { id: 'turn-2', speakerSlot: 2, text: '' },
    ];
  }

  return lines.map((line, idx) => {
    if (line.startsWith(`${speakerOneName}:`)) {
      return {
        id: `turn-${idx + 1}`,
        speakerSlot: 1,
        text: line.slice(speakerOneName.length + 1).trim(),
      };
    }
    if (line.startsWith(`${speakerTwoName}:`)) {
      return {
        id: `turn-${idx + 1}`,
        speakerSlot: 2,
        text: line.slice(speakerTwoName.length + 1).trim(),
      };
    }
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx < 32) {
      const label = line.slice(0, colonIdx).trim();
      const text = line.slice(colonIdx + 1).trim();
      const slot: 1 | 2 = label === speakerTwoName ? 2 : idx % 2 === 0 ? 1 : 2;
      return { id: `turn-${idx + 1}`, speakerSlot: slot, text };
    }
    return {
      id: `turn-${idx + 1}`,
      speakerSlot: idx % 2 === 0 ? 1 : 2,
      text: line,
    };
  });
}

export function serializeDialogueTurns(
  turns: Array<{ speakerSlot: 1 | 2; text: string }>,
  speakerOneName: string,
  speakerTwoName: string,
): string {
  return turns
    .filter((t) => t.text.trim().length > 0)
    .map((t) => `${t.speakerSlot === 1 ? speakerOneName : speakerTwoName}: ${t.text.trim()}`)
    .join('\n');
}
