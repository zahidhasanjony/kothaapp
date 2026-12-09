import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoryLibrary } from './components/StoryLibrary';
import { StudioWorkspace, type VideoProgressState } from './components/StudioWorkspace';
import { TemplatesGallery } from './components/TemplatesGallery';
import { TopBar, type NavTab } from './components/TopBar';
import { GeminiKeyDialog } from './components/GeminiKeyDialog';
import {
  STORYTELLING_PRESETS,
  STORY_TEMPLATES,
  adaptVoiceDirectionForGender,
  getOptimalDepthForVoice,
  getVoiceInfo,
  parseDialogueTurns,
  serializeDialogueTurns,
} from './data/catalog';
import {
  deleteSavedAudioRecord,
  listUserSavedAudio,
  purgeExpiredAudioRecords,
  saveGeneratedAudioFor3Days,
} from './lib/audioArchiveStore';
import { auth, googleProvider } from './lib/firebase';
import {
  deleteUserStory,
  ensureUserProfile,
  listUserStories,
  saveUserStory,
  updateUserPreferences,
} from './lib/storyStore';
import {
  DEFAULT_STUDIO_DEPTH,
  DIALOGUE_CAPABLE_MODELS,
  sanitizeStudioDepth,
  type BengaliCadence,
  type CalmnessPace,
  type ChapterAudioState,
  type DialogueTurn,
  type GeminiVoiceName,
  type GeneratedAudioTake,
  type NarrationMode,
  type SavedAudioItem,
  type StoryScriptRecord,
  type StoryTemplate,
  type StudioDepthSettings,
  type TtsModelId,
} from './types/story';
import {
  ProgressivePcmPlayer,
  base64ToUint8Array,
  pcmChunksToWavBlob,
  stitchWavBlobsWithPause,
  wavBase64ToBlob,
} from './utils/audio';

const INITIAL_TEMPLATE = STORY_TEMPLATES[0];

function StudioApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [hasPersonalKey, setHasPersonalKey] = useState(false);
  const [hostedKeyAvailable, setHostedKeyAvailable] = useState(false);
  const [geminiKeyDialogOpen, setGeminiKeyDialogOpen] = useState(false);
  const [isCheckingGeminiKey, setIsCheckingGeminiKey] = useState(false);
  const [geminiKeyError, setGeminiKeyError] = useState<string | null>(null);
  // Personal credentials are deliberately kept out of persistent storage and user profiles.
  const personalGeminiKeyRef = useRef<{ uid: string; key: string } | null>(null);
  const authUserRef = useRef<User | null>(null);
  const credentialVersionRef = useRef(0);
  const keyCheckControllerRef = useRef<AbortController | null>(null);
  const assistControllerRef = useRef<AbortController | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('studio');
  const [savedStories, setSavedStories] = useState<StoryScriptRecord[]>([]);
  const [savedAudios, setSavedAudios] = useState<SavedAudioItem[]>([]);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(false);

  // Active studio manuscript state (defaults to Calm Nostalgic Bangladeshi Life-Story)
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [title, setTitle] = useState(INITIAL_TEMPLATE.title);
  const [mode, setMode] = useState<NarrationMode>(INITIAL_TEMPLATE.mode);
  const [model, setModel] = useState<TtsModelId>(INITIAL_TEMPLATE.model);
  const [voiceName, setVoiceName] = useState<GeminiVoiceName>(INITIAL_TEMPLATE.voiceName);
  const [stylePreset, setStylePreset] = useState(INITIAL_TEMPLATE.stylePreset);
  const [stylePrompt, setStylePrompt] = useState(INITIAL_TEMPLATE.stylePrompt);
  const [pace, setPace] = useState<CalmnessPace>(INITIAL_TEMPLATE.recommendedPace || 'deep-calm');
  const [cadence, setCadence] = useState<BengaliCadence>(
    INITIAL_TEMPLATE.recommendedCadence || 'bangladeshi-standard',
  );
  const [consistencyMode, setConsistencyMode] = useState(true);
  const [studioMastering, setStudioMastering] = useState(true);
  const [autoDepthPerVoice, setAutoDepthPerVoice] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('kothakatha_auto_depth_per_voice_v1');
      if (saved !== null) return saved !== 'false';
    } catch {
      // Ignore storage errors
    }
    return true;
  });
  const [studioDepth, setStudioDepth] = useState<StudioDepthSettings>(() => {
    try {
      const saved = window.localStorage.getItem('kothakatha_studio_depth_v1');
      if (saved) return sanitizeStudioDepth(JSON.parse(saved));
    } catch {
      // Ignore storage errors
    }
    return getOptimalDepthForVoice(INITIAL_TEMPLATE.voiceName);
  });
  const [voiceSeed, setVoiceSeed] = useState(4281);
  const [paragraphPauseMs, setParagraphPauseMs] = useState(1000);
  const [videoProgress, setVideoProgress] = useState<VideoProgressState | null>(null);
  const [chapters, setChapters] = useState<ChapterAudioState[]>([]);
  const [retakingChapterIdx, setRetakingChapterIdx] = useState<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('kothakatha_studio_depth_v1', JSON.stringify(studioDepth));
    } catch {
      // Ignore storage errors
    }
  }, [studioDepth]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'kothakatha_auto_depth_per_voice_v1',
        autoDepthPerVoice ? 'true' : 'false',
      );
    } catch {
      // Ignore storage errors
    }
  }, [autoDepthPerVoice]);

  const [scriptText, setScriptText] = useState(INITIAL_TEMPLATE.scriptText);

  const [speakerOneName, setSpeakerOneName] = useState('সুবীর');
  const [speakerOneVoice, setSpeakerOneVoice] = useState<GeminiVoiceName>('Puck');
  const [speakerOneStyle, setSpeakerOneStyle] = useState(
    'Warm, cheerful, natural colloquial Bengali storyteller',
  );
  const [speakerTwoName, setSpeakerTwoName] = useState('অনন্যা');
  const [speakerTwoVoice, setSpeakerTwoVoice] = useState<GeminiVoiceName>('Zephyr');
  const [speakerTwoStyle, setSpeakerTwoStyle] = useState(
    'Expressive, bright, affectionate Bengali speaker',
  );
  const [dialogueTurns, setDialogueTurns] = useState<DialogueTurn[]>(() =>
    parseDialogueTurns(STORY_TEMPLATES[3].scriptText, 'সুবীর', 'অনন্যা'),
  );

  // Synthesis & streaming state
  const [useStreaming, setUseStreaming] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [liveStreamLevels, setLiveStreamLevels] = useState<number[]>([]);
  const [takes, setTakes] = useState<GeneratedAudioTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [isAssisting, setIsAssisting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const pcmPlayerRef = useRef<ProgressivePcmPlayer | null>(null);

  const clearPersonalGeminiKey = useCallback(() => {
    credentialVersionRef.current += 1;
    personalGeminiKeyRef.current = null;
    keyCheckControllerRef.current?.abort();
    assistControllerRef.current?.abort();
    abortControllerRef.current?.abort();
    pcmPlayerRef.current?.stop();
    setHasPersonalKey(false);
    setIsCheckingGeminiKey(false);
    setGeminiKeyError(null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/config', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const config = (await response.json()) as { hostedKeyAvailable?: boolean };
        setHostedKeyAvailable(config.hostedKeyAvailable === true);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const ensureGeminiConnection = () => {
    if ((user && personalGeminiKeyRef.current?.uid === user.uid) || hostedKeyAvailable) return true;
    setGeminiKeyError(null);
    setGeminiKeyDialogOpen(true);
    return false;
  };

  const getApiHeaders = async (): Promise<Record<string, string>> => {
    const requestUser = user;
    const version = credentialVersionRef.current;
    if (!requestUser || authUserRef.current?.uid !== requestUser.uid) {
      throw new DOMException('Your sign-in session changed.', 'AbortError');
    }
    const idToken = await requestUser.getIdToken();
    if (authUserRef.current?.uid !== requestUser.uid || version !== credentialVersionRef.current) {
      throw new DOMException('Your Gemini connection changed.', 'AbortError');
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    };
    const credential = personalGeminiKeyRef.current;
    if (credential?.uid === requestUser.uid) {
      headers['X-Gemini-API-Key'] = credential.key;
    } else if (!hostedKeyAvailable) {
      setGeminiKeyDialogOpen(true);
      throw new Error('Connect your Gemini API key to use your project’s quota.');
    }
    return headers;
  };

  const handleConnectGeminiKey = async (rawKey: string) => {
    const requestUser = authUserRef.current;
    if (!requestUser) {
      setGeminiKeyError('Sign in with Google before connecting your key.');
      return;
    }
    const key = rawKey.trim();
    if (key.length < 20 || key.length > 512 || /\s/.test(key)) {
      setGeminiKeyError('Paste a complete Gemini API key without spaces.');
      return;
    }
    keyCheckControllerRef.current?.abort();
    const controller = new AbortController();
    keyCheckControllerRef.current = controller;
    const version = ++credentialVersionRef.current;
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    setGeminiKeyError(null);
    setIsCheckingGeminiKey(true);
    try {
      const idToken = await requestUser.getIdToken();
      if (controller.signal.aborted || authUserRef.current?.uid !== requestUser.uid) return;
      const response = await fetch('/api/gemini/check', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
          'X-Gemini-API-Key': key,
        },
        body: '{}',
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (controller.signal.aborted || version !== credentialVersionRef.current ||
          authUserRef.current?.uid !== requestUser.uid) return;
      if (!response.ok || data.ok !== true) {
        setGeminiKeyError(data.error || 'Could not connect this Gemini key. Please try again.');
        return;
      }
      personalGeminiKeyRef.current = { uid: requestUser.uid, key };
      setHasPersonalKey(true);
      setGeminiKeyDialogOpen(false);
      setErrorMessage(null);
    } catch {
      if (version === credentialVersionRef.current) {
        setGeminiKeyError(controller.signal.aborted
          ? 'Checking your key took too long. Please try again.'
          : 'Could not check your key. Check your connection and try again.');
      }
    } finally {
      window.clearTimeout(timeout);
      if (version === credentialVersionRef.current) setIsCheckingGeminiKey(false);
    }
  };

  const handleDisconnectGeminiKey = () => {
    clearPersonalGeminiKey();
    setGeminiKeyDialogOpen(false);
  };

  const takesRef = useRef<GeneratedAudioTake[]>([]);
  takesRef.current = takes;
  const savedAudiosRef = useRef<SavedAudioItem[]>([]);
  savedAudiosRef.current = savedAudios;
  const chaptersRef = useRef<ChapterAudioState[]>([]);
  chaptersRef.current = chapters;

  useEffect(() => {
    return () => {
      pcmPlayerRef.current?.stop();
      abortControllerRef.current?.abort();
      keyCheckControllerRef.current?.abort();
      assistControllerRef.current?.abort();
      personalGeminiKeyRef.current = null;
      takesRef.current.forEach((t) => URL.revokeObjectURL(t.audioUrl));
      savedAudiosRef.current.forEach((a) => URL.revokeObjectURL(a.audioUrl));
      chaptersRef.current.forEach((c) => {
        if (c.audioUrl) URL.revokeObjectURL(c.audioUrl);
      });
    };
  }, []);

  // Periodic expiration check so 3-day audio items auto-remove on schedule
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setSavedAudios((prev) => {
        const expired = prev.filter((item) => item.expiresAtMs <= now);
        if (expired.length === 0) return prev;
        expired.forEach((item) => URL.revokeObjectURL(item.audioUrl));
        void purgeExpiredAudioRecords(now).catch(() => {});
        return prev.filter((item) => item.expiresAtMs > now);
      });
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (authUserRef.current?.uid !== nextUser?.uid) clearPersonalGeminiKey();
      authUserRef.current = nextUser;
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setSavedStories([]);
        setSavedAudios((prev) => {
          prev.forEach((a) => URL.revokeObjectURL(a.audioUrl));
          return [];
        });
        return;
      }

      setIsLoadingLibrary(true);
      try {
        await ensureUserProfile(nextUser, INITIAL_TEMPLATE.model, INITIAL_TEMPLATE.voiceName);
        const [stories, archivedRecords] = await Promise.all([
          listUserStories(nextUser.uid),
          listUserSavedAudio(nextUser.uid).catch(() => []),
        ]);
        setSavedStories(stories);
        setSavedAudios((prev) => {
          prev.forEach((a) => URL.revokeObjectURL(a.audioUrl));
          return archivedRecords.map((rec) => ({
            ...rec,
            audioUrl: URL.createObjectURL(rec.audioBlob),
          }));
        });
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? 'Signed in, but could not load your saved stories yet. Please refresh.'
            : 'Could not load your saved stories.',
        );
      } finally {
        setIsLoadingLibrary(false);
      }
    });

    return unsubscribe;
  }, [clearPersonalGeminiKey]);

  const handleSignIn = useCallback(async () => {
    setErrorMessage(null);
    setGeminiKeyError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        const code = (err as { code?: string })?.code;
        const signInError = code === 'auth/unauthorized-domain'
          ? 'Google sign-in is not enabled on this website yet. The site owner needs to authorize this domain in Firebase Authentication.'
          : 'Google sign-in could not complete. Please allow popups and try again.';
        setErrorMessage(signInError);
        setGeminiKeyError(signInError);
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    clearPersonalGeminiKey();
    try {
      await signOut(auth);
      setActiveStoryId(null);
      setSavedStories([]);
      setSavedAudios((prev) => {
        prev.forEach((a) => URL.revokeObjectURL(a.audioUrl));
        return [];
      });
    } catch {
      setErrorMessage('Could not sign out cleanly. Please try again.');
    }
  }, [clearPersonalGeminiKey]);

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    if (tab === 'dialogue') {
      setMode('dialogue');
      if (!DIALOGUE_CAPABLE_MODELS.includes(model)) {
        setModel('gemini-3.8-flash-tts');
      }
    } else if (tab === 'studio' && activeTab === 'dialogue') {
      setMode('single');
    }
  };

  const handleModeChange = (nextMode: NarrationMode) => {
    setMode(nextMode);
    if (nextMode === 'dialogue') {
      if (!DIALOGUE_CAPABLE_MODELS.includes(model)) {
        setModel('gemini-3.8-flash-tts');
      }
      setActiveTab('dialogue');
    } else {
      setActiveTab('studio');
    }
  };

  const handleModelChange = (nextModel: TtsModelId) => {
    setModel(nextModel);
    if (user) {
      void updateUserPreferences(user.uid, nextModel, voiceName).catch(() => {});
    }
  };

  const handleVoiceChange = (nextVoice: GeminiVoiceName) => {
    const nextVoiceInfo = getVoiceInfo(nextVoice);
    setVoiceName(nextVoice);
    // Keep Voice Direction Blueprint strictly aligned with selected male/female voice
    setStylePrompt((prev) => adaptVoiceDirectionForGender(prev, nextVoiceInfo.gender));
    // Auto-apply calibrated best Bengali studio depth defaults for this voice when enabled
    if (autoDepthPerVoice || studioDepth.presetId === 'voice-optimal') {
      setStudioDepth(getOptimalDepthForVoice(nextVoice));
    }
    if (user) {
      void updateUserPreferences(user.uid, model, nextVoice).catch(() => {});
    }
  };

  const handleApplyVoiceOptimalDepth = () => {
    setStudioDepth(getOptimalDepthForVoice(voiceName));
  };

  const handleToggleAutoDepthPerVoice = (enabled: boolean) => {
    setAutoDepthPerVoice(enabled);
    if (enabled) {
      setStudioDepth(getOptimalDepthForVoice(voiceName));
    }
  };

  const handleSelectStylePreset = (presetId: string) => {
    setStylePreset(presetId);
    const found = STORYTELLING_PRESETS.find((p) => p.id === presetId);
    if (found) {
      const currentGender = getVoiceInfo(voiceName).gender;
      setStylePrompt(adaptVoiceDirectionForGender(found.stylePrompt, currentGender));
      if (found.recommendedPace) setPace(found.recommendedPace);
      if (found.recommendedCadence) setCadence(found.recommendedCadence);
      if (presetId === 'calm-life-story') {
        setModel('gemini-3.8-flash-tts');
        setConsistencyMode(true);
      }
    }
  };

  const handleApplyCalmLock = () => {
    const calmPreset = STORYTELLING_PRESETS.find((p) => p.id === 'calm-life-story');
    const currentGender = getVoiceInfo(voiceName).gender;
    setStylePreset('calm-life-story');
    setPace('deep-calm');
    setCadence('bangladeshi-standard');
    setConsistencyMode(true);
    setStudioMastering(true);
    setStudioDepth(getOptimalDepthForVoice(voiceName));
    setParagraphPauseMs(1000);
    setUseStreaming(false);
    if (calmPreset) {
      setStylePrompt(adaptVoiceDirectionForGender(calmPreset.stylePrompt, currentGender));
    }
    setScriptText((prev) =>
      prev
        .replace(/\s*<breath>\s*/gi, ' ')
        .replace(/[ \t]{2,}/g, ' ')
        .trim(),
    );
  };

  const handleLoadTemplate = (template: StoryTemplate) => {
    const tplVoiceGender = getVoiceInfo(template.voiceName).gender;
    setActiveStoryId(null);
    setTitle(template.title);
    setMode(template.mode);
    setModel(template.mode === 'dialogue' ? 'gemini-3.8-flash-tts' : template.model);
    setVoiceName(template.voiceName);
    setStylePreset(template.stylePreset);
    setStylePrompt(adaptVoiceDirectionForGender(template.stylePrompt, tplVoiceGender));
    if (autoDepthPerVoice || studioDepth.presetId === 'voice-optimal') {
      setStudioDepth(getOptimalDepthForVoice(template.voiceName));
    }
    if (template.recommendedPace) setPace(template.recommendedPace);
    if (template.recommendedCadence) setCadence(template.recommendedCadence);
    setSpeakerOneName(template.speakerOneName);
    setSpeakerOneVoice(template.speakerOneVoice);
    setSpeakerOneStyle(template.speakerOneStyle);
    setSpeakerTwoName(template.speakerTwoName);
    setSpeakerTwoVoice(template.speakerTwoVoice);
    setSpeakerTwoStyle(template.speakerTwoStyle);

    if (template.mode === 'dialogue') {
      setDialogueTurns(
        parseDialogueTurns(template.scriptText, template.speakerOneName, template.speakerTwoName),
      );
      setActiveTab('dialogue');
    } else {
      setScriptText(template.scriptText);
      setActiveTab('studio');
    }
    setErrorMessage(null);
  };

  const handleOpenSavedStory = (story: StoryScriptRecord) => {
    const storyVoiceGender = getVoiceInfo(story.voiceName).gender;
    setActiveStoryId(story.id);
    setTitle(story.title);
    setMode(story.mode);
    setModel(
      story.mode === 'dialogue' && !DIALOGUE_CAPABLE_MODELS.includes(story.model)
        ? 'gemini-3.8-flash-tts'
        : story.model,
    );
    setVoiceName(story.voiceName);
    setStylePreset(story.stylePreset);
    setStylePrompt(adaptVoiceDirectionForGender(story.stylePrompt, storyVoiceGender));
    if (autoDepthPerVoice || studioDepth.presetId === 'voice-optimal') {
      setStudioDepth(getOptimalDepthForVoice(story.voiceName));
    }
    setSpeakerOneName(story.speakerOneName);
    setSpeakerOneVoice(story.speakerOneVoice);
    setSpeakerOneStyle(story.speakerOneStyle);
    setSpeakerTwoName(story.speakerTwoName);
    setSpeakerTwoVoice(story.speakerTwoVoice);
    setSpeakerTwoStyle(story.speakerTwoStyle);

    if (story.mode === 'dialogue') {
      setDialogueTurns(
        parseDialogueTurns(story.scriptText, story.speakerOneName, story.speakerTwoName),
      );
      setActiveTab('dialogue');
    } else {
      setScriptText(story.scriptText);
      setActiveTab('studio');
    }
    setErrorMessage(null);
  };

  const handleNewDraft = () => {
    setActiveStoryId(null);
    setTitle('নতুন বাংলা গল্প');
    if (mode === 'dialogue') {
      setDialogueTurns([
        { id: 'turn-new-1', speakerSlot: 1, text: '' },
        { id: 'turn-new-2', speakerSlot: 2, text: '' },
      ]);
    } else {
      setScriptText('');
    }
    setJustSaved(false);
  };

  const handleStopStream = () => {
    abortControllerRef.current?.abort();
    pcmPlayerRef.current?.stop();
    setIsStreaming(false);
    setVideoProgress(null);
    setIsGenerating(false);
  };

  const buildRequestPayload = (targetModel: TtsModelId) => {
    if (mode === 'dialogue') {
      const dialogueModel = DIALOGUE_CAPABLE_MODELS.includes(targetModel)
        ? targetModel
        : 'gemini-3.8-flash-tts';
      return {
        mode: 'dialogue' as const,
        model: dialogueModel,
        speakerOneName,
        speakerOneVoice,
        speakerOneStyle,
        speakerTwoName,
        speakerTwoVoice,
        speakerTwoStyle,
        pace,
        cadence,
        seed: voiceSeed,
        turns: dialogueTurns
          .filter((t) => t.text.trim().length > 0)
          .map((t) => ({ speakerSlot: t.speakerSlot, text: t.text.trim() })),
      };
    }

    return {
      mode: 'single' as const,
      model: targetModel,
      scriptText: scriptText.trim(),
      voiceName,
      stylePrompt: stylePrompt.trim(),
      pace,
      cadence,
      seed: voiceSeed,
      studioMastering,
      studioDepth,
      paragraphPauseMs,
    };
  };

  const sleepWithAbort = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      const timer = window.setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        window.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      signal?.addEventListener('abort', onAbort, { once: true });
    });

  const synthesizeSingleChapterBlob = async (
    chapterText: string,
    effectiveModel: TtsModelId,
    signal: AbortSignal,
    onCooldown?: (waitSec: number) => void,
  ): Promise<{ blob: Blob; durationSec: number; sampleRate: number }> => {
    if (!user) throw new Error('Please sign in with Google first.');

    for (let retry = 0; retry < 3; retry++) {
      const headers = await getApiHeaders();
      const response = await fetch('/api/tts/chapter', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: 'single',
          model: effectiveModel,
          scriptText: chapterText,
          voiceName,
          stylePrompt: stylePrompt.trim(),
          pace,
          cadence,
          seed: voiceSeed,
          studioMastering,
          studioDepth,
        }),
        signal,
      });

      if (response.ok) {
        const blob = await response.blob();
        signal.throwIfAborted();
        const durationSec = Number(response.headers.get('X-Duration-Sec') || '0');
        const sampleRate = Number(response.headers.get('X-Sample-Rate') || '24000');
        return { blob, durationSec, sampleRate };
      }

      const errData = (await response.json().catch(() => ({}))) as { error?: string };
      const errMsg = errData.error || 'Chapter synthesis failed.';
      const isProZeroQuota =
        response.status === 429 &&
        (errMsg.includes('2.5 Pro Preview TTS') || errMsg.includes('quota for Gemini 2.5 Pro'));

      // Auto-backoff on transient free-tier RPM limits (never retry limit: 0 paid-only errors)
      if (response.status === 429 && !isProZeroQuota && retry < 2) {
        const waitSec = retry === 0 ? 12 : 24;
        onCooldown?.(waitSec);
        await sleepWithAbort(waitSec * 1000, signal);
        continue;
      }

      throw new Error(errMsg);
    }

    throw new Error('Could not synthesize chapter after retries.');
  };

  const finalizeStitchedChaptersTake = async (
    completedChapters: ChapterAudioState[],
    effectiveModel: TtsModelId,
    persistTakeTo3DayLibrary: (take: GeneratedAudioTake) => void,
  ) => {
    const blobs = completedChapters
      .map((c) => c.audioBlob)
      .filter((b): b is Blob => Boolean(b));
    if (blobs.length === 0) return;

    const { wavBlob, durationSec, sampleRate } = await stitchWavBlobsWithPause(
      blobs,
      paragraphPauseMs,
    );
    const audioUrl = URL.createObjectURL(wavBlob);
    const presetObj = STORYTELLING_PRESETS.find((p) => p.id === stylePreset);
    const styleLabel = presetObj?.bengaliLabel || 'নিজস্ব নির্দেশনা';

    const take: GeneratedAudioTake = {
      id: `take-${Date.now()}`,
      title: title.trim() || 'বাংলা গল্প',
      model: effectiveModel,
      mode: 'single',
      voiceLabel: voiceName,
      styleLabel,
      audioUrl,
      audioBlob: wavBlob,
      durationSec,
      sampleRate,
      streamed: false,
      segmentsCount: blobs.length,
      seed: voiceSeed,
      createdAtMs: Date.now(),
    };

    setTakes((prev) => [take, ...prev].slice(0, 8));
    setActiveTakeId(take.id);
    persistTakeTo3DayLibrary(take);
  };

  const runChapterBatch = async (
    initialChapters: ChapterAudioState[],
    effectiveModel: TtsModelId,
    persistTakeTo3DayLibrary: (take: GeneratedAudioTake) => void,
  ) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const working = initialChapters.map((c) => ({ ...c }));
    setChapters(working);

    for (let i = 0; i < working.length; i++) {
      if (working[i].status === 'done' && working[i].audioBlob) {
        continue;
      }

      working[i] = { ...working[i], status: 'generating', errorMessage: undefined };
      setChapters([...working]);
      setVideoProgress({
        current: i + 1,
        total: working.length,
        preview: working[i].preview,
      });

      try {
        const res = await synthesizeSingleChapterBlob(
          working[i].text,
          effectiveModel,
          controller.signal,
          (waitSec) => {
            working[i] = { ...working[i], status: 'cooldown' };
            setChapters([...working]);
            setVideoProgress({
              current: i + 1,
              total: working.length,
              preview: `Free-tier pacing cooldown (${waitSec}s) before retrying chapter ${i + 1}...`,
            });
          },
        );

        if (working[i].audioUrl) {
          URL.revokeObjectURL(working[i].audioUrl!);
        }
        working[i] = {
          ...working[i],
          status: 'done',
          audioBlob: res.blob,
          audioUrl: URL.createObjectURL(res.blob),
          durationSec: res.durationSec,
          errorMessage: undefined,
        };
        setChapters([...working]);

        // Polite 2.2s pacing between chapters on long multi-chapter renders to prevent free-tier RPM spikes
        if (i < working.length - 1) {
          await sleepWithAbort(2200, controller.signal);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          working[i] = { ...working[i], status: 'pending' };
          setChapters([...working]);
          throw err;
        }
        const msg = err instanceof Error ? err.message : 'Chapter generation failed.';
        working[i] = { ...working[i], status: 'error', errorMessage: msg };
        setChapters([...working]);
        throw err;
      }
    }

    await finalizeStitchedChaptersTake(working, effectiveModel, persistTakeTo3DayLibrary);
  };

  const handleGenerateAudio = async (overrideModel?: TtsModelId) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (!ensureGeminiConnection()) return;

    const candidateModel = overrideModel || model;
    const effectiveModel: TtsModelId =
      mode === 'dialogue' && !DIALOGUE_CAPABLE_MODELS.includes(candidateModel)
        ? 'gemini-3.8-flash-tts'
        : candidateModel;

    setErrorMessage(null);
    setIsGenerating(true);
    setVideoProgress(null);
    const requestController = new AbortController();
    abortControllerRef.current = requestController;

    const payload = buildRequestPayload(effectiveModel);
    const voiceLabel =
      mode === 'dialogue' ? `${speakerOneVoice} & ${speakerTwoVoice}` : voiceName;
    const presetObj = STORYTELLING_PRESETS.find((p) => p.id === stylePreset);
    const styleLabel =
      mode === 'dialogue' ? 'Two-Speaker Drama' : presetObj?.bengaliLabel || 'নিজস্ব নির্দেশনা';
    const rawScriptPreview =
      mode === 'dialogue'
        ? serializeDialogueTurns(dialogueTurns, speakerOneName, speakerTwoName)
        : scriptText;

    const persistTakeTo3DayLibrary = (take: GeneratedAudioTake) => {
      void saveGeneratedAudioFor3Days(user.uid, take, rawScriptPreview)
        .then((record) => {
          const archivedItem: SavedAudioItem = {
            ...record,
            audioUrl: URL.createObjectURL(record.audioBlob),
          };
          setSavedAudios((prev) => [archivedItem, ...prev.filter((i) => i.id !== archivedItem.id)]);
        })
        .catch(() => {
          // IndexedDB storage is best-effort if browser blocks local storage in private mode
        });
    };

    try {
      const headers = await getApiHeaders();

      // 1. Resilient Binary Chapter-by-Chapter Consistency Pipeline (handles up to 20-30 min videos!)
      if (mode === 'single' && consistencyMode) {
        const planRes = await fetch('/api/tts/plan-chapters', {
          method: 'POST',
          headers,
          body: JSON.stringify({ scriptText: scriptText.trim(), maxChapterChars: 1550 }),
          signal: requestController.signal,
        });

        const planData = (await planRes.json()) as { chapters?: string[]; error?: string };
        if (!planRes.ok || !planData.chapters || planData.chapters.length === 0) {
          throw new Error(planData.error || 'Could not plan Bengali story chapters.');
        }

        // Revoke previous chapter URLs before starting a fresh full render
        chaptersRef.current.forEach((c) => {
          if (c.audioUrl) URL.revokeObjectURL(c.audioUrl);
        });

        const freshChapters: ChapterAudioState[] = planData.chapters.map((text, index) => ({
          index,
          text,
          preview: text.replace(/\s+/g, ' ').slice(0, 76),
          status: 'pending',
        }));

        await runChapterBatch(freshChapters, effectiveModel, persistTakeTo3DayLibrary);
      } else if (useStreaming && !overrideModel) {
        // 2. Progressive Live PCM Streaming
        setIsStreaming(true);
        setLiveStreamLevels([]);
        const controller = new AbortController();
        abortControllerRef.current = controller;
        const player = new ProgressivePcmPlayer(24000);
        pcmPlayerRef.current = player;

        const response = await fetch('/api/tts/stream', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          const errData = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || 'Could not start Bengali TTS audio stream.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        const collectedChunks: Uint8Array[] = [];
        let finalDuration = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const evt of events) {
            const line = evt.trim();
            if (!line.startsWith('data:')) continue;
            const parsed = JSON.parse(line.slice(5).trim()) as {
              type: 'chunk' | 'done' | 'error';
              pcmBase64?: string;
              durationSec?: number;
              error?: string;
            };

            if (parsed.type === 'error') {
              throw new Error(parsed.error || 'Streaming TTS failed.');
            }
            if (parsed.type === 'chunk' && parsed.pcmBase64) {
              const bytes = base64ToUint8Array(parsed.pcmBase64);
              collectedChunks.push(bytes);
              const peak = player.enqueuePcm(bytes);
              setLiveStreamLevels((prev) => [...prev.slice(-87), Math.max(0.1, peak)]);
            }
            if (parsed.type === 'done' && typeof parsed.durationSec === 'number') {
              finalDuration = parsed.durationSec;
            }
          }
        }

        if (collectedChunks.length > 0) {
          const wavBlob = pcmChunksToWavBlob(collectedChunks, 24000);
          const audioUrl = URL.createObjectURL(wavBlob);
          const take: GeneratedAudioTake = {
            id: `take-${Date.now()}`,
            title: title.trim() || 'বাংলা গল্প',
            model: effectiveModel,
            mode,
            voiceLabel,
            styleLabel,
            audioUrl,
            audioBlob: wavBlob,
            durationSec: finalDuration,
            sampleRate: 24000,
            streamed: true,
            seed: voiceSeed,
            createdAtMs: Date.now(),
          };
          setTakes((prev) => [take, ...prev].slice(0, 8));
          setActiveTakeId(take.id);
          persistTakeTo3DayLibrary(take);
        }
      } else {
        // 3. Single-Pass Unary WAV Synthesis
        const response = await fetch('/api/tts/generate', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: requestController.signal,
        });

        const data = (await response.json()) as {
          audioBase64?: string;
          mimeType?: string;
          model?: TtsModelId;
          durationSec?: number;
          sampleRate?: number;
          error?: string;
        };
        requestController.signal.throwIfAborted();

        if (!response.ok || !data.audioBase64) {
          throw new Error(data.error || 'Failed to generate Bengali speech.');
        }

        const audioBlob = wavBase64ToBlob(data.audioBase64, data.mimeType || 'audio/wav');
        const audioUrl = URL.createObjectURL(audioBlob);
        const take: GeneratedAudioTake = {
          id: `take-${Date.now()}`,
          title: title.trim() || 'বাংলা গল্প',
          model: effectiveModel,
          mode,
          voiceLabel,
          styleLabel,
          audioUrl,
          audioBlob,
          durationSec: data.durationSec || 0,
          sampleRate: data.sampleRate || 24000,
          streamed: false,
          seed: voiceSeed,
          createdAtMs: Date.now(),
        };

        setTakes((prev) => [take, ...prev].slice(0, 8));
        setActiveTakeId(take.id);
        persistTakeTo3DayLibrary(take);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorMessage(
          err instanceof Error ? err.message : 'An error occurred during Bengali TTS generation.',
        );
      }
    } finally {
      setIsStreaming(false);
      setVideoProgress(null);
      setIsGenerating(false);
    }
  };

  const handleResumeChapters = async () => {
    if (!user || chapters.length === 0 || isGenerating) return;
    if (!ensureGeminiConnection()) return;
    setErrorMessage(null);
    setIsGenerating(true);

    const persistTakeTo3DayLibrary = (take: GeneratedAudioTake) => {
      void saveGeneratedAudioFor3Days(user.uid, take, scriptText)
        .then((record) => {
          const archivedItem: SavedAudioItem = {
            ...record,
            audioUrl: URL.createObjectURL(record.audioBlob),
          };
          setSavedAudios((prev) => [archivedItem, ...prev.filter((i) => i.id !== archivedItem.id)]);
        })
        .catch(() => {});
    };

    try {
      await runChapterBatch(chapters, model, persistTakeTo3DayLibrary);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not resume remaining chapters.',
        );
      }
    } finally {
      setVideoProgress(null);
      setIsGenerating(false);
    }
  };

  const handleRegenerateChapter = async (chapterIndex: number) => {
    if (!user || isGenerating || retakingChapterIdx !== null) return;
    if (!ensureGeminiConnection()) return;
    const target = chapters[chapterIndex];
    if (!target) return;

    setErrorMessage(null);
    setRetakingChapterIdx(chapterIndex);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const updated = chapters.map((c, idx) =>
      idx === chapterIndex ? { ...c, status: 'generating' as const, errorMessage: undefined } : c,
    );
    setChapters(updated);

    try {
      const res = await synthesizeSingleChapterBlob(target.text, model, controller.signal);
      if (target.audioUrl) URL.revokeObjectURL(target.audioUrl);

      const nextChapters: ChapterAudioState[] = updated.map((c, idx) =>
        idx === chapterIndex
          ? {
              ...c,
              status: 'done',
              audioBlob: res.blob,
              audioUrl: URL.createObjectURL(res.blob),
              durationSec: res.durationSec,
              errorMessage: undefined,
            }
          : c,
      );
      setChapters(nextChapters);

      // If all chapters are done, immediately re-stitch the master full-video WAV in <80ms!
      if (nextChapters.every((c) => c.status === 'done' && c.audioBlob)) {
        const persistTakeTo3DayLibrary = (take: GeneratedAudioTake) => {
          void saveGeneratedAudioFor3Days(user.uid, take, scriptText)
            .then((record) => {
              const archivedItem: SavedAudioItem = {
                ...record,
                audioUrl: URL.createObjectURL(record.audioBlob),
              };
              setSavedAudios((prev) => [
                archivedItem,
                ...prev.filter((i) => i.id !== archivedItem.id),
              ]);
            })
            .catch(() => {});
        };
        await finalizeStitchedChaptersTake(nextChapters, model, persistTakeTo3DayLibrary);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        const msg = err instanceof Error ? err.message : 'Could not regenerate chapter.';
        setErrorMessage(msg);
        setChapters((prev) =>
          prev.map((c, idx) =>
            idx === chapterIndex ? { ...c, status: 'error', errorMessage: msg } : c,
          ),
        );
      }
    } finally {
      setRetakingChapterIdx(null);
    }
  };

  const handleTestOpeningSample = async () => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (!ensureGeminiConnection()) return;
    const trimmed = scriptText.trim();
    if (!trimmed || isGenerating) return;

    // Extract a clean ~340-char opening clip ending on a Bengali dari (।) when possible
    let sampleText = trimmed.slice(0, 380);
    const lastDari = sampleText.lastIndexOf('।');
    if (lastDari >= 140) {
      sampleText = sampleText.slice(0, lastDari + 1);
    }

    setErrorMessage(null);
    setIsGenerating(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await synthesizeSingleChapterBlob(sampleText, model, controller.signal);
      const audioUrl = URL.createObjectURL(res.blob);
      const presetObj = STORYTELLING_PRESETS.find((p) => p.id === stylePreset);
      const take: GeneratedAudioTake = {
        id: `take-sample-${Date.now()}`,
        title: `${title.trim() || 'বাংলা গল্প'} (30s Test)`,
        model,
        mode: 'single',
        voiceLabel: voiceName,
        styleLabel: presetObj?.bengaliLabel || 'নিজস্ব নির্দেশনা',
        audioUrl,
        audioBlob: res.blob,
        durationSec: res.durationSec,
        sampleRate: res.sampleRate,
        streamed: false,
        segmentsCount: 1,
        seed: voiceSeed,
        createdAtMs: Date.now(),
      };
      setTakes((prev) => [take, ...prev].slice(0, 8));
      setActiveTakeId(take.id);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not generate 30-second voice test.',
        );
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveStory = async () => {
    if (!user) {
      await handleSignIn();
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);
    try {
      const currentScript =
        mode === 'dialogue'
          ? serializeDialogueTurns(dialogueTurns, speakerOneName, speakerTwoName)
          : scriptText;

      const activeTake = takes.find((t) => t.id === activeTakeId) || takes[0];
      const saved = await saveUserStory(user.uid, activeStoryId, {
        title: title.trim() || 'নতুন বাংলা গল্প',
        mode,
        model:
          mode === 'dialogue' && !DIALOGUE_CAPABLE_MODELS.includes(model)
            ? 'gemini-3.8-flash-tts'
            : model,
        voiceName,
        stylePreset,
        stylePrompt,
        scriptText: currentScript,
        speakerOneName,
        speakerOneVoice,
        speakerOneStyle,
        speakerTwoName,
        speakerTwoVoice,
        speakerTwoStyle,
        lastDurationSec: activeTake?.durationSec || 0,
      });

      setActiveStoryId(saved.id);
      setSavedStories((prev) => {
        const without = prev.filter((item) => item.id !== saved.id);
        return [saved, ...without];
      });
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2600);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? 'Could not save story to your cloud library.' : 'Save failed.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteStory = async (storyId: string) => {
    if (!user) return;
    await deleteUserStory(user.uid, storyId);
    setSavedStories((prev) => prev.filter((s) => s.id !== storyId));
    if (activeStoryId === storyId) {
      setActiveStoryId(null);
    }
  };

  const handleDeleteSavedAudio = async (audioId: string) => {
    if (!user) return;
    await deleteSavedAudioRecord(audioId, user.uid);
    setSavedAudios((prev) => {
      const target = prev.find((a) => a.id === audioId);
      if (target) URL.revokeObjectURL(target.audioUrl);
      return prev.filter((a) => a.id !== audioId);
    });
  };

  const handleRunAssist = async (
    action: 'write' | 'polish' | 'transliterate',
    topic?: string,
  ) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (!ensureGeminiConnection()) return;

    const promptOrDraft =
      action === 'write'
        ? topic || ''
        : mode === 'dialogue'
          ? serializeDialogueTurns(dialogueTurns, speakerOneName, speakerTwoName)
          : scriptText;

    if (!promptOrDraft.trim()) return;

    setErrorMessage(null);
    setIsAssisting(true);
    const controller = new AbortController();
    assistControllerRef.current = controller;
    try {
      const headers = await getApiHeaders();
      const presetObj = STORYTELLING_PRESETS.find((p) => p.id === stylePreset);

      const response = await fetch('/api/story/assist', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          action,
          mode,
          promptOrDraft,
          genreLabel: presetObj ? `${presetObj.label} (${presetObj.bengaliLabel})` : undefined,
          cadence,
          includeVocalCues: model === 'gemini-3.8-flash-tts' && stylePreset !== 'calm-life-story',
          speakerOneName,
          speakerTwoName,
        }),
      });

      const data = (await response.json()) as {
        scriptText?: string;
        turns?: Array<{ speakerSlot: 1 | 2; text: string }>;
        error?: string;
      };
      controller.signal.throwIfAborted();

      if (!response.ok || !data.scriptText) {
        throw new Error(data.error || 'Story assistant could not process your request.');
      }

      if (mode === 'dialogue' && data.turns && data.turns.length > 0) {
        setDialogueTurns(
          data.turns.map((t, idx) => ({
            id: `turn-ai-${Date.now()}-${idx}`,
            speakerSlot: t.speakerSlot,
            text: t.text,
          })),
        );
      } else {
        setScriptText(data.scriptText);
      }

      if (action === 'write' && topic) {
        setTitle(topic.slice(0, 80));
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorMessage(
          err instanceof Error ? err.message : 'Story assistant encountered an error.',
        );
      }
    } finally {
      setIsAssisting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        user={user}
        authReady={authReady}
        isSigningIn={isSigningIn}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        savedCount={savedStories.length + savedAudios.length}
        hasPersonalKey={hasPersonalKey}
        geminiKeyBusy={isCheckingGeminiKey}
        onManageGeminiKey={() => {
          if (isGenerating || isStreaming || isAssisting || retakingChapterIdx !== null) {
            setErrorMessage('Finish or stop generation before changing your Gemini connection.');
            return;
          }
          setGeminiKeyError(null);
          setGeminiKeyDialogOpen(true);
        }}
      />

      <GeminiKeyDialog
        open={geminiKeyDialogOpen}
        connected={hasPersonalKey}
        signedIn={Boolean(user)}
        busy={isCheckingGeminiKey || isSigningIn}
        error={geminiKeyError}
        onClose={() => {
          credentialVersionRef.current += 1;
          keyCheckControllerRef.current?.abort();
          setIsCheckingGeminiKey(false);
          setGeminiKeyError(null);
          setGeminiKeyDialogOpen(false);
        }}
        onConnect={handleConnectGeminiKey}
        onDisconnect={handleDisconnectGeminiKey}
        onSignIn={() => void handleSignIn()}
      />

      <main className="flex-1">
        {(activeTab === 'studio' || activeTab === 'dialogue') && (
          <StudioWorkspace
            user={user}
            onSignIn={() => void handleSignIn()}
            activeStoryId={activeStoryId}
            title={title}
            onTitleChange={setTitle}
            mode={mode}
            onModeChange={handleModeChange}
            model={model}
            onModelChange={handleModelChange}
            voiceName={voiceName}
            onVoiceNameChange={handleVoiceChange}
            stylePreset={stylePreset}
            onSelectStylePreset={handleSelectStylePreset}
            onApplyCalmLock={handleApplyCalmLock}
            stylePrompt={stylePrompt}
            onStylePromptChange={setStylePrompt}
            pace={pace}
            onPaceChange={setPace}
            cadence={cadence}
            onCadenceChange={setCadence}
            consistencyMode={consistencyMode}
            onConsistencyModeChange={setConsistencyMode}
            studioMastering={studioMastering}
            onStudioMasteringChange={setStudioMastering}
            studioDepth={studioDepth}
            onStudioDepthChange={setStudioDepth}
            autoDepthPerVoice={autoDepthPerVoice}
            onAutoDepthPerVoiceChange={handleToggleAutoDepthPerVoice}
            onApplyVoiceOptimalDepth={handleApplyVoiceOptimalDepth}
            voiceSeed={voiceSeed}
            onVoiceSeedChange={setVoiceSeed}
            paragraphPauseMs={paragraphPauseMs}
            onParagraphPauseMsChange={setParagraphPauseMs}
            videoProgress={videoProgress}
            chapters={chapters}
            retakingChapterIdx={retakingChapterIdx}
            onResumeChapters={() => void handleResumeChapters()}
            onRegenerateChapter={(idx) => void handleRegenerateChapter(idx)}
            onTestOpeningSample={() => void handleTestOpeningSample()}
            scriptText={scriptText}
            onScriptTextChange={setScriptText}
            speakerOneName={speakerOneName}
            onSpeakerOneNameChange={setSpeakerOneName}
            speakerOneVoice={speakerOneVoice}
            onSpeakerOneVoiceChange={setSpeakerOneVoice}
            speakerOneStyle={speakerOneStyle}
            onSpeakerOneStyleChange={setSpeakerOneStyle}
            speakerTwoName={speakerTwoName}
            onSpeakerTwoNameChange={setSpeakerTwoName}
            speakerTwoVoice={speakerTwoVoice}
            onSpeakerTwoVoiceChange={setSpeakerTwoVoice}
            speakerTwoStyle={speakerTwoStyle}
            onSpeakerTwoStyleChange={setSpeakerTwoStyle}
            dialogueTurns={dialogueTurns}
            onDialogueTurnsChange={setDialogueTurns}
            useStreaming={useStreaming}
            onUseStreamingChange={setUseStreaming}
            isGenerating={isGenerating}
            isStreaming={isStreaming}
            liveStreamLevels={liveStreamLevels}
            onGenerateAudio={(override) => void handleGenerateAudio(override)}
            onStopStream={handleStopStream}
            isSaving={isSaving}
            justSaved={justSaved}
            onSaveStory={() => void handleSaveStory()}
            onNewDraft={handleNewDraft}
            isAssisting={isAssisting}
            onRunAssist={handleRunAssist}
            takes={takes}
            activeTakeId={activeTakeId}
            onSelectTake={setActiveTakeId}
            errorMessage={errorMessage}
            onDismissError={() => setErrorMessage(null)}
          />
        )}

        {activeTab === 'templates' && (
          <TemplatesGallery onLoadTemplate={handleLoadTemplate} />
        )}

        {activeTab === 'library' && (
          <StoryLibrary
            user={user}
            stories={savedStories}
            savedAudios={savedAudios}
            isLoading={isLoadingLibrary}
            onSignIn={() => void handleSignIn()}
            onOpenStory={handleOpenSavedStory}
            onDeleteStory={handleDeleteStory}
            onDeleteSavedAudio={handleDeleteSavedAudio}
            onStartNewStory={() => {
              handleNewDraft();
              setActiveTab('studio');
            }}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-neutral-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-500">
          <span>কথাকথা · KothaKatha — Natural Bengali Storytelling TTS Studio</span>
          <span>24 kHz WAV · Gemini 3.8 Flash/Lite TTS & Gemini 2.5 Pro/Flash TTS</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioApp />
    </ErrorBoundary>
  );
}
