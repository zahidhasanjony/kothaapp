import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ALLOWED_TTS_MODELS,
  ALLOWED_VOICES,
  DIALOGUE_CAPABLE_MODELS,
  SCHEMA_LIMITS,
  type GeminiVoiceName,
  type NarrationMode,
  type StoryScriptRecord,
  type TtsModelId,
} from '../types/story';
import { OperationType, db, handleFirestoreError } from './firebase';

export interface SaveStoryInput {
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
  lastDurationSec: number;
}

function clampString(value: string, maxLen: number, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function safeModel(model: string): TtsModelId {
  return ALLOWED_TTS_MODELS.includes(model as TtsModelId)
    ? (model as TtsModelId)
    : 'gemini-3.8-flash-lite-tts';
}

function safeVoice(voice: string): GeminiVoiceName {
  return ALLOWED_VOICES.includes(voice as GeminiVoiceName)
    ? (voice as GeminiVoiceName)
    : 'Kore';
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export async function ensureUserProfile(
  user: User,
  defaultModel: TtsModelId = 'gemini-3.8-flash-lite-tts',
  defaultVoice: GeminiVoiceName = 'Kore',
): Promise<{ preferredModel: TtsModelId; preferredVoice: GeminiVoiceName }> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!existingSnap.exists()) {
    const displayName = clampString(
      user.displayName || user.email?.split('@')[0] || 'Bengali Storyteller',
      SCHEMA_LIMITS.DISPLAY_NAME_MAX,
      'Bengali Storyteller',
    );
    const email = clampString(
      user.email || 'user@gmail.com',
      SCHEMA_LIMITS.EMAIL_MAX,
      'user@gmail.com',
    );
    const photoURL = (user.photoURL || '').slice(0, SCHEMA_LIMITS.PHOTO_URL_MAX);

    const payload: Record<string, unknown> = {
      ownerId: user.uid,
      displayName,
      email,
      preferredModel: safeModel(defaultModel),
      preferredVoice: safeVoice(defaultVoice),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (photoURL) {
      payload.photoURL = photoURL;
    }

    try {
      await setDoc(ref, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }

    return { preferredModel: safeModel(defaultModel), preferredVoice: safeVoice(defaultVoice) };
  }

  const data = existingSnap.data();
  return {
    preferredModel: safeModel(String(data.preferredModel || defaultModel)),
    preferredVoice: safeVoice(String(data.preferredVoice || defaultVoice)),
  };
}

export async function updateUserPreferences(
  uid: string,
  preferredModel: TtsModelId,
  preferredVoice: GeminiVoiceName,
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      preferredModel: safeModel(preferredModel),
      preferredVoice: safeVoice(preferredVoice),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserStories(uid: string): Promise<StoryScriptRecord[]> {
  const path = `users/${uid}/stories`;
  try {
    const q = query(
      collection(db, 'users', uid, 'stories'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId || uid),
          title: String(d.title || 'Untitled Story'),
          mode: (d.mode === 'dialogue' ? 'dialogue' : 'single') as NarrationMode,
          model: safeModel(String(d.model || 'gemini-3.8-flash-lite-tts')),
          voiceName: safeVoice(String(d.voiceName || 'Kore')),
          stylePreset: String(d.stylePreset || 'custom'),
          stylePrompt: String(d.stylePrompt || ''),
          scriptText: String(d.scriptText || ''),
          speakerOneName: String(d.speakerOneName || 'সুবীর'),
          speakerOneVoice: safeVoice(String(d.speakerOneVoice || 'Puck')),
          speakerOneStyle: String(d.speakerOneStyle || ''),
          speakerTwoName: String(d.speakerTwoName || 'অনন্যা'),
          speakerTwoVoice: safeVoice(String(d.speakerTwoVoice || 'Zephyr')),
          speakerTwoStyle: String(d.speakerTwoStyle || ''),
          characterCount: typeof d.characterCount === 'number' ? d.characterCount : 0,
          lastDurationSec: typeof d.lastDurationSec === 'number' ? d.lastDurationSec : 0,
          createdAtMs: toMillis(d.createdAt),
          updatedAtMs: toMillis(d.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function generateSafeStoryId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `story_${Date.now()}_${rand}`;
}

export async function saveUserStory(
  uid: string,
  existingStoryId: string | null,
  input: SaveStoryInput,
): Promise<StoryScriptRecord> {
  const sanitizedTitle = clampString(input.title, SCHEMA_LIMITS.TITLE_MAX, 'নতুন বাংলা গল্প');
  const sanitizedScript = clampString(input.scriptText, SCHEMA_LIMITS.SCRIPT_TEXT_MAX, 'একদিন...');
  const sanitizedStylePreset = clampString(input.stylePreset, SCHEMA_LIMITS.STYLE_PRESET_MAX, 'custom');
  const sanitizedStylePrompt = clampString(
    input.stylePrompt,
    SCHEMA_LIMITS.STYLE_PROMPT_MAX,
    'Natural native Bengali storyteller',
  );
  const sanitizedSpeakerOneName = clampString(
    input.speakerOneName,
    SCHEMA_LIMITS.SPEAKER_NAME_MAX,
    'সুবীর',
  );
  const sanitizedSpeakerTwoName = clampString(
    input.speakerTwoName,
    SCHEMA_LIMITS.SPEAKER_NAME_MAX,
    'অনন্যা',
  );
  const sanitizedSpeakerOneStyle = clampString(
    input.speakerOneStyle,
    SCHEMA_LIMITS.SPEAKER_STYLE_MAX,
    'Warm conversational Bengali voice',
  );
  const sanitizedSpeakerTwoStyle = clampString(
    input.speakerTwoStyle,
    SCHEMA_LIMITS.SPEAKER_STYLE_MAX,
    'Expressive, attentive Bengali voice',
  );
  const safeMode: NarrationMode = input.mode === 'dialogue' ? 'dialogue' : 'single';
  const normalizedModel = safeModel(input.model);
  const safeModelId: TtsModelId =
    safeMode === 'dialogue' && !DIALOGUE_CAPABLE_MODELS.includes(normalizedModel)
      ? 'gemini-3.8-flash-tts'
      : normalizedModel;
  const safePrimaryVoice = safeVoice(input.voiceName);
  const safeSp1Voice = safeVoice(input.speakerOneVoice);
  const safeSp2Voice = safeVoice(input.speakerTwoVoice);
  const characterCount = Math.min(SCHEMA_LIMITS.SCRIPT_TEXT_MAX, sanitizedScript.length);
  const lastDurationSec = Math.max(
    0,
    Math.min(SCHEMA_LIMITS.DURATION_MAX_SEC, Number(input.lastDurationSec || 0)),
  );

  const storyId =
    existingStoryId && SCHEMA_LIMITS.ID_PATTERN.test(existingStoryId)
      ? existingStoryId
      : generateSafeStoryId();
  const path = `users/${uid}/stories/${storyId}`;
  const ref = doc(db, 'users', uid, 'stories', storyId);

  const editableFields = {
    title: sanitizedTitle,
    mode: safeMode,
    model: safeModelId,
    voiceName: safePrimaryVoice,
    stylePreset: sanitizedStylePreset,
    stylePrompt: sanitizedStylePrompt,
    scriptText: sanitizedScript,
    speakerOneName: sanitizedSpeakerOneName,
    speakerOneVoice: safeSp1Voice,
    speakerOneStyle: sanitizedSpeakerOneStyle,
    speakerTwoName: sanitizedSpeakerTwoName,
    speakerTwoVoice: safeSp2Voice,
    speakerTwoStyle: sanitizedSpeakerTwoStyle,
    characterCount,
    lastDurationSec,
    updatedAt: serverTimestamp(),
  };

  if (existingStoryId) {
    try {
      await updateDoc(ref, editableFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...editableFields,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const now = Date.now();
  return {
    id: storyId,
    ownerId: uid,
    title: sanitizedTitle,
    mode: safeMode,
    model: safeModelId,
    voiceName: safePrimaryVoice,
    stylePreset: sanitizedStylePreset,
    stylePrompt: sanitizedStylePrompt,
    scriptText: sanitizedScript,
    speakerOneName: sanitizedSpeakerOneName,
    speakerOneVoice: safeSp1Voice,
    speakerOneStyle: sanitizedSpeakerOneStyle,
    speakerTwoName: sanitizedSpeakerTwoName,
    speakerTwoVoice: safeSp2Voice,
    speakerTwoStyle: sanitizedSpeakerTwoStyle,
    characterCount,
    lastDurationSec,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function deleteUserStory(uid: string, storyId: string): Promise<void> {
  const path = `users/${uid}/stories/${storyId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
