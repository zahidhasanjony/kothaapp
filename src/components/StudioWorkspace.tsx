import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  AudioLines,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Languages,
  Loader2,
  Lock,
  Pause,
  PenLine,
  Play,
  Plus,
  RefreshCw,
  Save,
  Sliders,
  Square,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  BENGALI_CADENCE_OPTIONS,
  CALMNESS_PACE_OPTIONS,
  GEMINI_VOICES,
  HERO_STUDIO_IMAGE,
  LOUDNESS_TARGET_OPTIONS,
  STORYTELLING_PRESETS,
  STUDIO_DEPTH_PRESETS,
  TTS_MODELS,
  VOCAL_EXPRESSION_CUES,
  getModelDisplayName,
  getVoiceInfo,
} from '../data/catalog';
import {
  DEFAULT_STUDIO_DEPTH,
  SCHEMA_LIMITS,
  type BengaliCadence,
  type CalmnessPace,
  type ChapterAudioState,
  type DialogueTurn,
  type GeminiVoiceName,
  type GeneratedAudioTake,
  type NarrationMode,
  type StudioDepthSettings,
  type TtsModelId,
} from '../types/story';
import {
  countBengaliWords,
  estimateBengaliDurationSec,
  formatEstimateLabel,
  formatTimecode,
} from '../utils/audio';
import { AudioPlayerDock } from './AudioPlayerDock';

export interface VideoProgressState {
  current: number;
  total: number;
  preview: string;
}

interface StudioWorkspaceProps {
  user: User | null;
  onSignIn: () => void;
  activeStoryId: string | null;
  title: string;
  onTitleChange: (val: string) => void;
  mode: NarrationMode;
  onModeChange: (mode: NarrationMode) => void;
  model: TtsModelId;
  onModelChange: (model: TtsModelId) => void;
  voiceName: GeminiVoiceName;
  onVoiceNameChange: (voice: GeminiVoiceName) => void;
  stylePreset: string;
  onSelectStylePreset: (presetId: string) => void;
  onApplyCalmLock: () => void;
  stylePrompt: string;
  onStylePromptChange: (val: string) => void;
  pace: CalmnessPace;
  onPaceChange: (pace: CalmnessPace) => void;
  cadence: BengaliCadence;
  onCadenceChange: (cadence: BengaliCadence) => void;
  consistencyMode: boolean;
  onConsistencyModeChange: (val: boolean) => void;
  studioMastering: boolean;
  onStudioMasteringChange: (val: boolean) => void;
  studioDepth: StudioDepthSettings;
  onStudioDepthChange: (next: StudioDepthSettings) => void;
  autoDepthPerVoice: boolean;
  onAutoDepthPerVoiceChange: (val: boolean) => void;
  onApplyVoiceOptimalDepth: () => void;
  voiceSeed: number;
  onVoiceSeedChange: (seed: number) => void;
  paragraphPauseMs: number;
  onParagraphPauseMsChange: (ms: number) => void;
  videoProgress: VideoProgressState | null;
  chapters: ChapterAudioState[];
  retakingChapterIdx: number | null;
  onResumeChapters: () => void;
  onRegenerateChapter: (index: number) => void;
  onTestOpeningSample: () => void;
  scriptText: string;
  onScriptTextChange: (val: string) => void;
  speakerOneName: string;
  onSpeakerOneNameChange: (val: string) => void;
  speakerOneVoice: GeminiVoiceName;
  onSpeakerOneVoiceChange: (val: GeminiVoiceName) => void;
  speakerOneStyle: string;
  onSpeakerOneStyleChange: (val: string) => void;
  speakerTwoName: string;
  onSpeakerTwoNameChange: (val: string) => void;
  speakerTwoVoice: GeminiVoiceName;
  onSpeakerTwoVoiceChange: (val: GeminiVoiceName) => void;
  speakerTwoStyle: string;
  onSpeakerTwoStyleChange: (val: string) => void;
  dialogueTurns: DialogueTurn[];
  onDialogueTurnsChange: (turns: DialogueTurn[]) => void;
  useStreaming: boolean;
  onUseStreamingChange: (val: boolean) => void;
  isGenerating: boolean;
  isStreaming: boolean;
  liveStreamLevels: number[];
  onGenerateAudio: (overrideModel?: TtsModelId) => void;
  onStopStream: () => void;
  isSaving: boolean;
  justSaved: boolean;
  onSaveStory: () => void;
  onNewDraft: () => void;
  isAssisting: boolean;
  onRunAssist: (action: 'write' | 'polish' | 'transliterate', topic?: string) => Promise<void>;
  takes: GeneratedAudioTake[];
  activeTakeId: string | null;
  onSelectTake: (id: string) => void;
  errorMessage: string | null;
  onDismissError: () => void;
}

const PAUSE_OPTIONS = [
  { ms: 600, label: '0.6s' },
  { ms: 1000, label: '1.0s' },
  { ms: 1350, label: '1.35s' },
] as const;

export function StudioWorkspace({
  user,
  onSignIn,
  activeStoryId,
  title,
  onTitleChange,
  mode,
  onModeChange,
  model,
  onModelChange,
  voiceName,
  onVoiceNameChange,
  stylePreset,
  onSelectStylePreset,
  onApplyCalmLock,
  stylePrompt,
  onStylePromptChange,
  pace,
  onPaceChange,
  cadence,
  onCadenceChange,
  consistencyMode,
  onConsistencyModeChange,
  studioMastering,
  onStudioMasteringChange,
  studioDepth,
  onStudioDepthChange,
  autoDepthPerVoice,
  onAutoDepthPerVoiceChange,
  onApplyVoiceOptimalDepth,
  voiceSeed,
  onVoiceSeedChange,
  paragraphPauseMs,
  onParagraphPauseMsChange,
  videoProgress,
  chapters,
  retakingChapterIdx,
  onResumeChapters,
  onRegenerateChapter,
  onTestOpeningSample,
  scriptText,
  onScriptTextChange,
  speakerOneName,
  onSpeakerOneNameChange,
  speakerOneVoice,
  onSpeakerOneVoiceChange,
  speakerOneStyle,
  onSpeakerOneStyleChange,
  speakerTwoName,
  onSpeakerTwoNameChange,
  speakerTwoVoice,
  onSpeakerTwoVoiceChange,
  speakerTwoStyle,
  onSpeakerTwoStyleChange,
  dialogueTurns,
  onDialogueTurnsChange,
  useStreaming,
  onUseStreamingChange,
  isGenerating,
  isStreaming,
  liveStreamLevels,
  onGenerateAudio,
  onStopStream,
  isSaving,
  justSaved,
  onSaveStory,
  onNewDraft,
  isAssisting,
  onRunAssist,
  takes,
  activeTakeId,
  onSelectTake,
  errorMessage,
  onDismissError,
}: StudioWorkspaceProps) {
  const scriptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [writerOpen, setWriterOpen] = useState(false);
  const [storyTopic, setStoryTopic] = useState('');
  const [activeTurnId, setActiveTurnId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [voiceFilter, setVoiceFilter] = useState<'recommended' | 'male' | 'female' | 'all'>('recommended');
  const [depthRackOpen, setDepthRackOpen] = useState(true);
  const [playingChapterIdx, setPlayingChapterIdx] = useState<number | null>(null);
  const chapterAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (chapterAudioRef.current) {
        chapterAudioRef.current.pause();
        chapterAudioRef.current.src = '';
      }
    };
  }, []);

  const toggleChapterPreview = (chapter: ChapterAudioState) => {
    if (!chapter.audioUrl) return;
    if (!chapterAudioRef.current) {
      chapterAudioRef.current = new Audio();
      chapterAudioRef.current.onended = () => setPlayingChapterIdx(null);
      chapterAudioRef.current.onerror = () => setPlayingChapterIdx(null);
    }
    const audio = chapterAudioRef.current;
    if (playingChapterIdx === chapter.index && !audio.paused) {
      audio.pause();
      setPlayingChapterIdx(null);
      return;
    }
    audio.pause();
    audio.src = chapter.audioUrl;
    setPlayingChapterIdx(chapter.index);
    void audio.play().catch(() => setPlayingChapterIdx(null));
  };

  const charCount =
    mode === 'single'
      ? scriptText.length
      : dialogueTurns.reduce((sum, t) => sum + t.text.length, 0);

  const wordCount =
    mode === 'single'
      ? countBengaliWords(scriptText)
      : dialogueTurns.reduce((sum, t) => sum + countBengaliWords(t.text), 0);

  const estDurationSec = estimateBengaliDurationSec(
    mode === 'single' ? scriptText : dialogueTurns.map((t) => t.text).join(' '),
    pace,
  );
  const estDurationLabel = formatEstimateLabel(estDurationSec);
  const estChapters =
    mode === 'single' && charCount > 0 ? Math.max(1, Math.ceil(charCount / 1550)) : 0;

  const paragraphCount =
    mode === 'single'
      ? scriptText
          .split(/\n\s*\n+/)
          .map((p) => p.trim())
          .filter(Boolean).length
      : dialogueTurns.filter((t) => t.text.trim()).length;

  const completedChaptersCount = chapters.filter((c) => c.status === 'done').length;
  const hasIncompleteChapters =
    chapters.length > 0 && chapters.some((c) => c.status !== 'done');

  const insertCueIntoSingleScript = (token: string) => {
    const el = scriptTextareaRef.current;
    if (!el) {
      onScriptTextChange(`${scriptText}${scriptText.endsWith(' ') ? '' : ' '}${token} `);
      return;
    }
    const start = el.selectionStart ?? scriptText.length;
    const end = el.selectionEnd ?? scriptText.length;
    const prefix = scriptText.slice(0, start);
    const suffix = scriptText.slice(end);
    const needsLeadingSpace = prefix.length > 0 && !prefix.endsWith(' ') && !prefix.endsWith('\n');
    const insertion = `${needsLeadingSpace ? ' ' : ''}${token} `;
    const next = `${prefix}${insertion}${suffix}`.slice(0, SCHEMA_LIMITS.SCRIPT_TEXT_MAX);
    onScriptTextChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + insertion.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const insertCueIntoDialogueTurn = (token: string) => {
    if (dialogueTurns.length === 0) return;
    const targetId = activeTurnId || dialogueTurns[dialogueTurns.length - 1].id;
    onDialogueTurnsChange(
      dialogueTurns.map((turn) =>
        turn.id === targetId
          ? {
              ...turn,
              text: `${turn.text}${turn.text.endsWith(' ') || !turn.text ? '' : ' '}${token} `,
            }
          : turn,
      ),
    );
  };

  const handleAddDialogueTurn = () => {
    const lastSlot =
      dialogueTurns.length > 0 ? dialogueTurns[dialogueTurns.length - 1].speakerSlot : 2;
    const nextSlot: 1 | 2 = lastSlot === 1 ? 2 : 1;
    const newId = `turn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    onDialogueTurnsChange([...dialogueTurns, { id: newId, speakerSlot: nextSlot, text: '' }]);
    setActiveTurnId(newId);
  };

  const handleUpdateTurn = (id: string, patch: Partial<DialogueTurn>) => {
    onDialogueTurnsChange(dialogueTurns.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleRemoveTurn = (id: string) => {
    if (dialogueTurns.length <= 1) return;
    onDialogueTurnsChange(dialogueTurns.filter((t) => t.id !== id));
  };

  const handleWriteStorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyTopic.trim()) return;
    await onRunAssist('write', storyTopic.trim());
    setWriterOpen(false);
    setStoryTopic('');
  };

  const rollNewSeed = () => {
    const next = Math.floor(1000 + Math.random() * 8999);
    onVoiceSeedChange(next);
  };

  const otherModelId: TtsModelId =
    model === 'gemini-3.8-flash-tts' ? 'gemini-3.8-flash-lite-tts' : 'gemini-3.8-flash-tts';
  const otherModelLabel = getModelDisplayName(otherModelId, true);

  const needsCalmLockAdjustment =
    mode === 'single' &&
    (stylePreset !== 'calm-life-story' ||
      pace !== 'deep-calm' ||
      cadence !== 'bangladeshi-standard' ||
      !consistencyMode ||
      !studioMastering ||
      paragraphPauseMs !== 1000 ||
      /<breath>/i.test(scriptText));

  const activeVoiceInfo = getVoiceInfo(voiceName);
  const isFemaleVoice = activeVoiceInfo.gender === 'female';

  const filteredVoices = GEMINI_VOICES.filter((v) => {
    if (voiceFilter === 'recommended') return Boolean(v.recommendedCalm);
    if (voiceFilter === 'male') return v.gender === 'male';
    if (voiceFilter === 'female') return v.gender === 'female';
    return true;
  });

  const isProQuotaError = Boolean(
    errorMessage &&
      (errorMessage.includes('2.5 Pro Preview TTS') || errorMessage.includes('free-tier')),
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Compact Editorial Welcome Split when signed out */}
      {!user && (
        <section className="mb-8 bg-white border border-neutral-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#1D4ED8]">
              Natural Bengali Storytelling Studio · Free-Tier Gemini TTS
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-neutral-950 tracking-tight leading-tight">
              Calm, consistent Bengali storytelling for full-length videos.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-neutral-600 leading-relaxed max-w-xl">
              Sign in with Google and connect your own Gemini key to use your project’s quota.
              Narrate Bengali life-stories with a consistent voice, balanced loudness, and reflective pauses using{' '}
              <span className="font-medium text-neutral-900">Gemini 3.8 Flash TTS</span> and{' '}
              <span className="font-medium text-neutral-900">Gemini 3.8 Flash Lite TTS</span>.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.38-1.46 4.04-5.51 4.04-3.32 0-6.02-2.75-6.02-6.12s2.7-6.12 6.02-6.12c1.89 0 3.15.8 3.88 1.49l2.64-2.55C17.01 2.98 14.81 2 12.17 2 6.69 2 2.25 6.45 2.25 11.75S6.69 21.5 12.17 21.5c5.74 0 9.55-4.03 9.55-9.71 0-.65-.07-1.15-.37-1.69Z"
                  />
                </svg>
                Continue with Google
              </button>
              <span className="text-xs text-neutral-500">
                Voice-locked chapters · Loudness matched · 24 kHz WAV export
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[220px] bg-neutral-100 relative">
            {!heroImgFailed ? (
              <img
                src={HERO_STUDIO_IMAGE}
                alt="Broadcast condenser microphone beside an open Bengali literary notebook on a walnut studio desk"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full lg:h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-100 to-blue-50 flex flex-col items-center justify-center p-8 text-center">
                <AudioLines className="w-10 h-10 text-[#1D4ED8]" />
                <p className="mt-3 font-bengali-serif text-lg text-neutral-800">
                  জীবনের গল্প, মানুষের গল্প
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-6 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
        >
          <div className="space-y-2">
            <p className="text-sm text-red-800 leading-relaxed">{errorMessage}</p>
            {isProQuotaError && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onModelChange('gemini-3.8-flash-tts');
                    onDismissError();
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
                >
                  Use Gemini 3.8 Flash TTS (Free)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onModelChange('gemini-2.5-flash-preview-tts');
                    onDismissError();
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Use Gemini 2.5 Flash TTS (Free)
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap shrink-0 self-end sm:self-start"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Bengali Manuscript & Audio Player */}
        <div className="lg:col-span-7 xl:col-span-8">
          <div className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6">
            {/* Title + Mode Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-100">
              <div className="flex-1 min-w-0">
                <label htmlFor="story-title" className="sr-only">
                  Story Title
                </label>
                <input
                  id="story-title"
                  type="text"
                  maxLength={SCHEMA_LIMITS.TITLE_MAX}
                  value={title}
                  onChange={(e) => onTitleChange(e.target.value)}
                  placeholder="গল্পের শিরোনাম লিখুন (Story title)..."
                  className="w-full font-bengali-serif text-xl sm:text-2xl font-semibold text-neutral-950 placeholder:text-neutral-400 focus:outline-none bg-transparent"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => onModeChange('single')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      mode === 'single'
                        ? 'bg-white text-neutral-950 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                  >
                    Single Narrator
                  </button>
                  <button
                    type="button"
                    onClick={() => onModeChange('dialogue')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      mode === 'dialogue'
                        ? 'bg-white text-neutral-950 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                  >
                    Two-Speaker Drama
                  </button>
                </div>

                {activeStoryId && (
                  <button
                    type="button"
                    onClick={onNewDraft}
                    className="px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    New
                  </button>
                )}
              </div>
            </div>

            {/* Bengali Script Helper Toolbar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isAssisting}
                  onClick={() => setWriterOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200/80 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <PenLine className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  Write Bengali Story
                </button>

                <button
                  type="button"
                  disabled={isAssisting || charCount === 0}
                  onClick={() => void onRunAssist('polish')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200/80 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {isAssisting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  )}
                  Polish for Calm Narration
                </button>

                {mode === 'single' && (
                  <button
                    type="button"
                    disabled={isAssisting || charCount === 0}
                    onClick={() => void onRunAssist('transliterate')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200/80 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    <Languages className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    Banglish → বাংলা
                  </button>
                )}
              </div>

              <span className="font-mono text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                {wordCount.toLocaleString()} words · {estDurationLabel}
                {mode === 'single' && estChapters > 1 ? ` · ~${estChapters} ch` : ''} ·{' '}
                {charCount.toLocaleString()} / {SCHEMA_LIMITS.SCRIPT_TEXT_MAX.toLocaleString()}
              </span>
            </div>

            {/* Inline Story Writer Prompt Drawer */}
            {writerOpen && (
              <form
                onSubmit={handleWriteStorySubmit}
                className="mt-3 p-3.5 bg-[#F8F9FA] border border-neutral-200 rounded-lg flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={storyTopic}
                  onChange={(e) => setStoryTopic(e.target.value)}
                  placeholder={
                    mode === 'dialogue'
                      ? 'Topic for two-speaker Bengali dialogue (e.g., বর্ষার রাতে ট্রেন স্টেশনে দেখা)...'
                      : 'Life-story topic in Bengali or English (e.g., বাবার পুরনো সাইকেল ও শৈশবের স্মৃতি)...'
                  }
                  className="flex-1 px-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] font-bengali-sans"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="submit"
                    disabled={isAssisting || !storyTopic.trim()}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {isAssisting ? 'Drafting...' : 'Draft Script'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWriterOpen(false)}
                    className="px-3 py-2 text-xs font-medium text-neutral-600 hover:text-neutral-900 whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Vocal Expression Cue Bar (when Gemini 3.8 Flash TTS is active) */}
            {model === 'gemini-3.8-flash-tts' && (
              <div className="mt-4 pt-3 border-t border-neutral-100 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-neutral-500 mr-1 whitespace-nowrap">
                  Insert vocal cue:
                </span>
                {VOCAL_EXPRESSION_CUES.filter(
                  (cue) => mode === 'dialogue' || !cue.token.startsWith('|'),
                ).map((cue) => (
                  <button
                    key={cue.token}
                    type="button"
                    title={cue.note}
                    onClick={() =>
                      mode === 'single'
                        ? insertCueIntoSingleScript(cue.token)
                        : insertCueIntoDialogueTurn(cue.token)
                    }
                    className="px-2.5 py-1 text-xs font-mono text-neutral-700 bg-neutral-100 hover:bg-[#EFF6FF] hover:text-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
                  >
                    {cue.token}
                  </button>
                ))}
              </div>
            )}

            {/* Single-Speaker Manuscript Textarea OR Two-Speaker Dialogue Editor */}
            {mode === 'single' ? (
              <div className="mt-4">
                <label htmlFor="bengali-script" className="sr-only">
                  Bengali story script
                </label>
                <textarea
                  ref={scriptTextareaRef}
                  id="bengali-script"
                  rows={12}
                  maxLength={SCHEMA_LIMITS.SCRIPT_TEXT_MAX}
                  value={scriptText}
                  onChange={(e) => onScriptTextChange(e.target.value)}
                  placeholder="এখানে আপনার পুরো ভিডিওর বাংলা গল্প লিখুন। প্রতিটি অনুচ্ছেদের মাঝে একটি ফাঁকা লাইন রাখলে Full-Video Consistency Mode প্রতিটি অংশে একই শান্ত কণ্ঠ ও নিখুঁত বিরতি বজায় রাখবে..."
                  className="w-full font-bengali-serif text-base sm:text-[17px] leading-[1.9] text-neutral-900 placeholder:text-neutral-400 bg-[#FAFAFB] border border-neutral-200 rounded-xl p-4 sm:p-5 focus:outline-none focus:bg-white focus:border-[#1D4ED8] resize-y"
                />
                {consistencyMode && (
                  <p className="mt-2 text-xs text-neutral-500">
                    Long 16–20 min stories (up to 30,000 chars) split cleanly on paragraph breaks
                    into ~1,550-char chapters locked to Seed{' '}
                    <span className="font-mono">#{voiceSeed}</span>, mastered for clarity &amp;
                    loudness, and stitched with a{' '}
                    <span className="font-mono">{(paragraphPauseMs / 1000).toFixed(2)}s</span>{' '}
                    chapter pause.
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {dialogueTurns.map((turn, index) => {
                  const isFirst = turn.speakerSlot === 1;
                  const activeSpeakerLabel = isFirst ? speakerOneName : speakerTwoName;
                  const activeVoiceLabel = isFirst ? speakerOneVoice : speakerTwoVoice;

                  return (
                    <div
                      key={turn.id}
                      className="p-3.5 bg-[#FAFAFB] border border-neutral-200 rounded-xl focus-within:bg-white focus-within:border-[#1D4ED8] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateTurn(turn.id, {
                                speakerSlot: isFirst ? 2 : 1,
                              })
                            }
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              isFirst
                                ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                : 'bg-neutral-200/80 text-neutral-800'
                            }`}
                          >
                            {activeSpeakerLabel} · {activeVoiceLabel}
                          </button>
                          <span className="text-[11px] text-neutral-400 hidden sm:inline">
                            Click to swap speaker
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={dialogueTurns.length <= 1}
                          onClick={() => handleRemoveTurn(turn.id)}
                          aria-label="Remove dialogue line"
                          className="p-1 text-neutral-400 hover:text-red-600 rounded-md transition-colors disabled:opacity-30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <textarea
                        rows={2}
                        value={turn.text}
                        onFocus={() => setActiveTurnId(turn.id)}
                        onChange={(e) => handleUpdateTurn(turn.id, { text: e.target.value })}
                        placeholder={`${activeSpeakerLabel}-এর সংলাপ বাংলায় লিখুন...`}
                        className="w-full font-bengali-serif text-[15px] leading-[1.8] text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none resize-y"
                      />
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={handleAddDialogueTurn}
                  className="w-full py-2.5 border border-dashed border-neutral-300 rounded-xl text-xs font-medium text-neutral-600 hover:border-[#1D4ED8] hover:text-[#1D4ED8] hover:bg-[#EFF6FF]/40 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Dialogue Turn
                </button>
              </div>
            )}

            {/* Live Full-Video Segment Consistency Progress Bar */}
            {videoProgress && (
              <div className="mt-4 p-4 bg-[#EFF6FF]/70 border border-blue-200 rounded-xl">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-blue-950 flex items-center gap-2 min-w-0">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8] shrink-0" />
                    <span className="truncate">
                      Narrating &amp; mastering chapter {videoProgress.current} of{' '}
                      {videoProgress.total}
                    </span>
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-blue-800 tabular-nums">
                      Seed #{voiceSeed}
                    </span>
                    <button
                      type="button"
                      onClick={onStopStream}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Square className="w-2.5 h-2.5 fill-current" />
                      Stop
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 h-1.5 w-full bg-blue-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1D4ED8] transition-all duration-300"
                    style={{
                      width: `${Math.round((videoProgress.current / Math.max(1, videoProgress.total)) * 100)}%`,
                    }}
                  />
                </div>
                {videoProgress.preview && (
                  <p className="mt-2 font-bengali-sans text-xs text-blue-900/80 truncate">
                    “{videoProgress.preview}…”
                  </p>
                )}
              </div>
            )}

            {/* Chapter Consistency Strip: Audition, Re-take Single Chapters & Resume Interrupted Renders */}
            {mode === 'single' && chapters.length > 0 && (
              <div className="mt-4 border border-neutral-200 rounded-xl bg-[#FAFAFB] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-200/80">
                  <div>
                    <h3 className="text-xs font-semibold text-neutral-950">
                      Chapter Consistency Track · {completedChaptersCount}/{chapters.length} ready
                    </h3>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      Audition any chapter or re-take a single part — the master WAV re-stitches
                      instantly.
                    </p>
                  </div>
                  {!isGenerating && hasIncompleteChapters && (
                    <button
                      type="button"
                      onClick={onResumeChapters}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Resume Remaining Chapters
                    </button>
                  )}
                </div>

                <div className="mt-2.5 max-h-[240px] overflow-y-auto divide-y divide-neutral-200/70">
                  {chapters.map((ch) => {
                    const isThisPlaying = playingChapterIdx === ch.index;
                    const isRetakingThis = retakingChapterIdx === ch.index;
                    return (
                      <div
                        key={ch.index}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 flex-1 flex items-center gap-2.5">
                          <span className="font-mono text-[11px] text-neutral-500 tabular-nums shrink-0 w-10">
                            Ch {String(ch.index + 1).padStart(2, '0')}
                          </span>
                          <span className="shrink-0">
                            {ch.status === 'done' && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                            {(ch.status === 'generating' || ch.status === 'cooldown') && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
                            )}
                            {ch.status === 'error' && (
                              <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                            )}
                            {ch.status === 'pending' && (
                              <span className="inline-block w-2 h-2 rounded-full bg-neutral-300 mx-0.5" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-bengali-sans text-neutral-800 truncate">
                              {ch.preview}
                            </p>
                            {ch.status === 'error' && ch.errorMessage && (
                              <p className="text-[11px] text-red-600 truncate">
                                {ch.errorMessage}
                              </p>
                            )}
                            {ch.status === 'cooldown' && (
                              <p className="text-[11px] text-blue-700">
                                Cooling down for free-tier rate limit...
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {ch.status === 'done' && typeof ch.durationSec === 'number' && (
                            <span className="font-mono text-[11px] text-neutral-500 tabular-nums">
                              {formatTimecode(ch.durationSec)}
                            </span>
                          )}

                          {ch.status === 'done' && ch.audioUrl && (
                            <button
                              type="button"
                              onClick={() => toggleChapterPreview(ch)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-700 bg-white border border-neutral-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
                            >
                              {isThisPlaying ? (
                                <>
                                  <Pause className="w-3 h-3" />
                                  Pause
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3" />
                                  Play
                                </>
                              )}
                            </button>
                          )}

                          {(ch.status === 'done' || ch.status === 'error') && (
                            <button
                              type="button"
                              disabled={isGenerating || retakingChapterIdx !== null}
                              onClick={() => onRegenerateChapter(ch.index)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-700 bg-white border border-neutral-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-md transition-colors disabled:opacity-45 whitespace-nowrap"
                            >
                              <RefreshCw
                                className={`w-3 h-3 ${isRetakingThis ? 'animate-spin text-[#1D4ED8]' : ''}`}
                              />
                              {isRetakingThis ? 'Retaking...' : 'Re-take'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Interactive Waveform Audio Player Dock */}
          <AudioPlayerDock
            takes={takes}
            activeTakeId={activeTakeId}
            onSelectTake={onSelectTake}
            isStreaming={isStreaming}
            liveStreamLevels={liveStreamLevels}
            onStopStream={onStopStream}
            canCompareOtherModel={mode === 'single' && charCount > 0}
            otherModelLabel={otherModelLabel}
            otherModelId={otherModelId}
            onCompareOtherModel={() => onGenerateAudio(otherModelId)}
            isGenerating={isGenerating}
          />
        </div>

        {/* Right Column: Model, Voice Cast, Calmness & Consistency Lock Inspector */}
        <aside className="lg:col-span-5 xl:col-span-4 bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 lg:sticky lg:top-22">
          {/* 1. Gemini TTS Model Selection */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-neutral-950">Gemini TTS Model</h2>
              <span className="text-xs text-neutral-500">4 models · 3.8 & 2.5</span>
            </div>

            <div className="mt-3 space-y-2">
              {TTS_MODELS.map((m) => {
                const isSelected = model === m.id;
                const disabledInDialogue = mode === 'dialogue' && !m.supportsDialogue;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={disabledInDialogue}
                    onClick={() => onModelChange(m.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-[#1D4ED8] bg-[#EFF6FF]/60'
                        : 'border-neutral-200 bg-white hover:border-neutral-300'
                    } ${disabledInDialogue ? 'opacity-45' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-neutral-950">{m.name}</span>
                      <span className="font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                        {isSelected ? 'Selected' : disabledInDialogue ? 'Single only' : 'Select'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-neutral-600 leading-relaxed">{m.tagline}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Voice Cast Selector */}
          <div className="mt-5 pt-5 border-t border-neutral-100">
            {mode === 'single' ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-neutral-950">
                    Bengali Narrator Voice
                  </h2>
                  <span className="text-xs text-neutral-500 whitespace-nowrap">
                    Active: <span className="font-medium text-neutral-900">{voiceName}</span> · 30
                    voices
                  </span>
                </div>

                {/* Clean Voice Category Filter */}
                <div className="mt-2.5 grid grid-cols-4 gap-1 p-1 bg-neutral-100 rounded-lg">
                  {(
                    [
                      { id: 'recommended', label: 'Top Calm' },
                      { id: 'male', label: 'Male (16)' },
                      { id: 'female', label: 'Female (14)' },
                      { id: 'all', label: 'All (30)' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setVoiceFilter(tab.id)}
                      className={`py-1 px-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                        voiceFilter === tab.id
                          ? 'bg-white text-neutral-950 shadow-xs'
                          : 'text-neutral-600 hover:text-neutral-950'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="mt-2.5 max-h-[296px] overflow-y-auto pr-1 grid grid-cols-1 gap-1.5">
                  {filteredVoices.map((voice) => {
                    const selected = voiceName === voice.name;
                    return (
                      <button
                        key={voice.name}
                        type="button"
                        onClick={() => onVoiceNameChange(voice.name)}
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                          selected
                            ? 'border-[#1D4ED8] bg-[#EFF6FF]/60'
                            : 'border-neutral-200 hover:border-neutral-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-neutral-950">
                            {voice.name}{' '}
                            <span className="font-bengali-sans text-neutral-500 font-normal">
                              ({voice.bengaliName})
                            </span>
                          </span>
                          <span className="text-[11px] text-neutral-500 whitespace-nowrap">
                            {voice.tone}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-neutral-500">{voice.bestGenres}</p>
                      </button>
                    );
                  })}
                </div>

                {needsCalmLockAdjustment && (
                  <div className="mt-3 p-3 rounded-lg bg-[#F8FAFC] border border-blue-200/80">
                    <p className="text-[11px] leading-relaxed text-neutral-700">
                      Lock the <span className="font-semibold text-neutral-950">20-Min Jiboner Golpo</span>{' '}
                      setup (Deep Calm · Bangladeshi Standard · Studio Clarity Mastering · 1.0s
                      chapter pause) while keeping{' '}
                      <span className="font-semibold text-neutral-950">{voiceName}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={onApplyCalmLock}
                      className="mt-2 w-full py-1.5 px-3 text-xs font-medium text-[#1D4ED8] bg-white border border-blue-200 hover:bg-[#EFF6FF] rounded-md transition-colors"
                    >
                      Apply 20-Min Jiboner Golpo Setup ({voiceName})
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-3.5">
                <h2 className="text-sm font-semibold text-neutral-950">Two-Speaker Voice Cast</h2>

                <div className="p-3 bg-[#FAFAFB] border border-neutral-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1D4ED8]">Speaker 1</span>
                    <select
                      aria-label="Speaker 1 voice"
                      value={speakerOneVoice}
                      onChange={(e) => onSpeakerOneVoiceChange(e.target.value as GeminiVoiceName)}
                      className="text-xs font-medium bg-white border border-neutral-200 rounded-md px-2 py-1 focus:outline-none focus:border-[#1D4ED8]"
                    >
                      {GEMINI_VOICES.map((v) => (
                        <option key={v.name} value={v.name}>
                          {v.name} ({v.bengaliName})
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.SPEAKER_NAME_MAX}
                    value={speakerOneName}
                    onChange={(e) => onSpeakerOneNameChange(e.target.value)}
                    placeholder="Speaker 1 name (e.g., সুবীর)"
                    className="w-full px-3 py-1.5 text-sm font-bengali-sans bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.SPEAKER_STYLE_MAX}
                    value={speakerOneStyle}
                    onChange={(e) => onSpeakerOneStyleChange(e.target.value)}
                    placeholder="Voice persona style..."
                    className="w-full px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div className="p-3 bg-[#FAFAFB] border border-neutral-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-700">Speaker 2</span>
                    <select
                      aria-label="Speaker 2 voice"
                      value={speakerTwoVoice}
                      onChange={(e) => onSpeakerTwoVoiceChange(e.target.value as GeminiVoiceName)}
                      className="text-xs font-medium bg-white border border-neutral-200 rounded-md px-2 py-1 focus:outline-none focus:border-[#1D4ED8]"
                    >
                      {GEMINI_VOICES.map((v) => (
                        <option key={v.name} value={v.name}>
                          {v.name} ({v.bengaliName})
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.SPEAKER_NAME_MAX}
                    value={speakerTwoName}
                    onChange={(e) => onSpeakerTwoNameChange(e.target.value)}
                    placeholder="Speaker 2 name (e.g., অনন্যা)"
                    className="w-full px-3 py-1.5 text-sm font-bengali-sans bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.SPEAKER_STYLE_MAX}
                    value={speakerTwoStyle}
                    onChange={(e) => onSpeakerTwoStyleChange(e.target.value)}
                    placeholder="Voice persona style..."
                    className="w-full px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Calmness, Accent Cadence & Storytelling Style Direction */}
          <div className="mt-5 pt-5 border-t border-neutral-100 space-y-4">
            {mode === 'single' && (
              <div>
                <label
                  htmlFor="style-preset-select"
                  className="block text-sm font-semibold text-neutral-950"
                >
                  Storytelling Style
                </label>
                <select
                  id="style-preset-select"
                  value={stylePreset}
                  onChange={(e) => onSelectStylePreset(e.target.value)}
                  className="mt-2 w-full px-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] font-bengali-sans"
                >
                  {STORYTELLING_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.bengaliLabel} — {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Calmness & Pacing */}
            <div>
              <span className="block text-xs font-semibold text-neutral-900">
                Calmness & Pacing Lock
              </span>
              <div className="mt-2 grid grid-cols-3 gap-1 p-1 bg-neutral-100 rounded-lg">
                {CALMNESS_PACE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.note}
                    onClick={() => onPaceChange(opt.id)}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      pace === opt.id
                        ? 'bg-white text-neutral-950 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bengali Cadence / Regional Feel */}
            <div>
              <label
                htmlFor="cadence-select"
                className="block text-xs font-semibold text-neutral-900"
              >
                Bengali Cadence & Pronunciation
              </label>
              <select
                id="cadence-select"
                value={cadence}
                onChange={(e) => onCadenceChange(e.target.value as BengaliCadence)}
                className="mt-1.5 w-full px-3 py-2 text-xs bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] font-bengali-sans"
              >
                {BENGALI_CADENCE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.bengaliLabel} ({opt.label})
                  </option>
                ))}
              </select>
            </div>

            {mode === 'single' && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="style-direction-box"
                    className="block text-xs font-semibold text-neutral-900"
                  >
                    Voice Direction Blueprint
                  </label>
                  <span className="text-[11px] text-neutral-500 whitespace-nowrap">
                    {isFemaleVoice ? 'Female voice synced' : 'Male voice synced'}
                  </span>
                </div>
                <textarea
                  id="style-direction-box"
                  rows={3}
                  maxLength={SCHEMA_LIMITS.STYLE_PROMPT_MAX}
                  value={stylePrompt}
                  onChange={(e) => onStylePromptChange(e.target.value)}
                  placeholder="Describe calmness, tone, and Bengali storytelling delivery..."
                  className="mt-1.5 w-full px-3 py-2 text-xs leading-relaxed text-neutral-700 bg-[#FAFAFB] border border-neutral-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8] resize-none"
                />
              </div>
            )}
          </div>

          {/* 4. Full-Video Consistency Lock (Seed + Loudness Match + Pause) */}
          <div className="mt-5 pt-5 border-t border-neutral-100 space-y-3">
            {mode === 'single' && (
              <div className="space-y-3">
                <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                  <div>
                    <span className="text-xs font-semibold text-neutral-900 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      Full-Video Consistency Mode
                    </span>
                    <span className="mt-0.5 text-[11px] text-neutral-500 block leading-snug">
                      ~1,550-char paragraph chapters, binary WAV stitching, auto-cooldown &amp;
                      chapter re-take
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={consistencyMode}
                    onChange={(e) => {
                      onConsistencyModeChange(e.target.checked);
                      if (e.target.checked) onUseStreamingChange(false);
                    }}
                    className="mt-0.5 w-4 h-4 accent-[#1D4ED8] rounded"
                  />
                </label>

                <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                  <div>
                    <span className="text-xs font-semibold text-neutral-900 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      Studio Depth &amp; Voice Mastering
                    </span>
                    <span className="mt-0.5 text-[11px] text-neutral-500 block leading-snug">
                      Chest warmth · de-esser · optical density · tube body · booth depth
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={studioMastering}
                    onChange={(e) => onStudioMasteringChange(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#1D4ED8] rounded"
                  />
                </label>

                {studioMastering && (
                  <div className="p-3.5 bg-[#FAFAFB] border border-neutral-200 rounded-xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setDepthRackOpen((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:text-[#1D4ED8] transition-colors"
                      >
                        Studio Depth Parameters
                        {depthRackOpen ? (
                          <ChevronUp className="w-3.5 h-3.5 text-neutral-500" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={onApplyVoiceOptimalDepth}
                        className="text-[11px] font-medium text-neutral-500 hover:text-[#1D4ED8] transition-colors"
                      >
                        Reset to {voiceName}
                      </button>
                    </div>

                    {/* Calibrated Per-Voice Best Bengali Outcome Button + Auto-Tune Switch */}
                    <button
                      type="button"
                      onClick={onApplyVoiceOptimalDepth}
                      className={`w-full px-3 py-2 text-left rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                        studioDepth.presetId === 'voice-optimal'
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-neutral-200 bg-white text-neutral-800 hover:border-neutral-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block text-[11px] font-semibold leading-tight">
                          Best Bengali Setup for {voiceName} ({isFemaleVoice ? 'Female' : 'Male'})
                        </span>
                        <span className="block text-[10px] text-neutral-500 mt-0.5 truncate">
                          Calibrated warmth, clarity, de-esser &amp; density for {voiceName}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] shrink-0">
                        {studioDepth.presetId === 'voice-optimal' ? 'Active' : 'Apply'}
                      </span>
                    </button>

                    <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                      <span className="text-[11px] text-neutral-600">
                        Auto-tune best depth whenever I switch voice
                      </span>
                      <input
                        type="checkbox"
                        checked={autoDepthPerVoice}
                        onChange={(e) => onAutoDepthPerVoiceChange(e.target.checked)}
                        className="w-3.5 h-3.5 accent-[#1D4ED8] rounded"
                      />
                    </label>

                    {/* 4 Studio Mastering Acoustic Presets */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {STUDIO_DEPTH_PRESETS.map((preset) => {
                        const active = studioDepth.presetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            title={preset.tagline}
                            onClick={() => onStudioDepthChange({ ...preset.settings })}
                            className={`px-2.5 py-1.5 text-left rounded-lg border transition-colors ${
                              active
                                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                                : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                            }`}
                          >
                            <span className="block text-[11px] font-semibold leading-tight">
                              {preset.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {depthRackOpen && (
                      <div className="pt-1 space-y-2.5">
                        {/* 1. Chest / Vocal Warmth (135 Hz Male / 185 Hz Female) */}
                        <div>
                          <div className="flex items-center justify-between text-[11px]">
                            <label htmlFor="depth-warmth" className="font-medium text-neutral-700">
                              {isFemaleVoice
                                ? 'Vocal Body Warmth (185 Hz)'
                                : 'Chest Warmth (135 Hz)'}
                            </label>
                            <span className="font-mono tabular-nums text-neutral-900">
                              +{studioDepth.warmthDb.toFixed(1)} dB
                            </span>
                          </div>
                          <input
                            id="depth-warmth"
                            type="range"
                            min={0}
                            max={6}
                            step={0.1}
                            value={studioDepth.warmthDb}
                            onChange={(e) =>
                              onStudioDepthChange({
                                ...studioDepth,
                                presetId: 'custom',
                                warmthDb: parseFloat(e.target.value),
                              })
                            }
                            className="mt-1 w-full h-1.5 accent-[#1D4ED8] cursor-pointer"
                          />
                        </div>

                        {/* 2. Vocal Clarity & Air (3.1 kHz + 7.4 kHz) */}
                        <div>
                          <div className="flex items-center justify-between text-[11px]">
                            <label htmlFor="depth-presence" className="font-medium text-neutral-700">
                              Vocal Clarity &amp; Air
                            </label>
                            <span className="font-mono tabular-nums text-neutral-900">
                              {studioDepth.presenceDb >= 0 ? '+' : ''}
                              {studioDepth.presenceDb.toFixed(1)} dB
                            </span>
                          </div>
                          <input
                            id="depth-presence"
                            type="range"
                            min={-2}
                            max={4}
                            step={0.1}
                            value={studioDepth.presenceDb}
                            onChange={(e) =>
                              onStudioDepthChange({
                                ...studioDepth,
                                presetId: 'custom',
                                presenceDb: parseFloat(e.target.value),
                              })
                            }
                            className="mt-1 w-full h-1.5 accent-[#1D4ED8] cursor-pointer"
                          />
                        </div>

                        {/* 3. De-Esser Smoothness (স / শ / ছ) */}
                        <div>
                          <div className="flex items-center justify-between text-[11px]">
                            <label htmlFor="depth-deesser" className="font-medium text-neutral-700">
                              De-Esser Smoothness
                            </label>
                            <span className="font-mono tabular-nums text-neutral-900">
                              {studioDepth.deEsser}%
                            </span>
                          </div>
                          <input
                            id="depth-deesser"
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={studioDepth.deEsser}
                            onChange={(e) =>
                              onStudioDepthChange({
                                ...studioDepth,
                                presetId: 'custom',
                                deEsser: parseInt(e.target.value, 10),
                              })
                            }
                            className="mt-1 w-full h-1.5 accent-[#1D4ED8] cursor-pointer"
                          />
                        </div>

                        {/* 4. Broadcast Density / Optical Compression */}
                        <div>
                          <div className="flex items-center justify-between text-[11px]">
                            <label htmlFor="depth-comp" className="font-medium text-neutral-700">
                              Broadcast Compression
                            </label>
                            <span className="font-mono tabular-nums text-neutral-900">
                              {studioDepth.compression}%
                            </span>
                          </div>
                          <input
                            id="depth-comp"
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={studioDepth.compression}
                            onChange={(e) =>
                              onStudioDepthChange({
                                ...studioDepth,
                                presetId: 'custom',
                                compression: parseInt(e.target.value, 10),
                              })
                            }
                            className="mt-1 w-full h-1.5 accent-[#1D4ED8] cursor-pointer"
                          />
                        </div>

                        {/* 5. Analog Tube Preamp Warmth */}
                        <div>
                          <div className="flex items-center justify-between text-[11px]">
                            <label htmlFor="depth-tube" className="font-medium text-neutral-700">
                              Analog Tube Body
                            </label>
                            <span className="font-mono tabular-nums text-neutral-900">
                              {studioDepth.analogWarmth}%
                            </span>
                          </div>
                          <input
                            id="depth-tube"
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={studioDepth.analogWarmth}
                            onChange={(e) =>
                              onStudioDepthChange({
                                ...studioDepth,
                                presetId: 'custom',
                                analogWarmth: parseInt(e.target.value, 10),
                              })
                            }
                            className="mt-1 w-full h-1.5 accent-[#1D4ED8] cursor-pointer"
                          />
                        </div>

                        {/* 6. Acoustic Studio Booth Depth */}
                        <div>
                          <div className="flex items-center justify-between text-[11px]">
                            <label htmlFor="depth-room" className="font-medium text-neutral-700">
                              Studio Booth Depth
                            </label>
                            <span className="font-mono tabular-nums text-neutral-900">
                              {studioDepth.roomDepth}%
                            </span>
                          </div>
                          <input
                            id="depth-room"
                            type="range"
                            min={0}
                            max={100}
                            step={2}
                            value={studioDepth.roomDepth}
                            onChange={(e) =>
                              onStudioDepthChange({
                                ...studioDepth,
                                presetId: 'custom',
                                roomDepth: parseInt(e.target.value, 10),
                              })
                            }
                            className="mt-1 w-full h-1.5 accent-[#1D4ED8] cursor-pointer"
                          />
                        </div>

                        {/* 7. Broadcast Target Loudness */}
                        <div className="pt-1">
                          <span className="block text-[11px] font-medium text-neutral-700">
                            Broadcast Target Loudness
                          </span>
                          <div className="mt-1 grid grid-cols-3 gap-0.5 p-0.5 bg-neutral-200/70 rounded-lg">
                            {LOUDNESS_TARGET_OPTIONS.map((opt) => (
                              <button
                                key={opt.db}
                                type="button"
                                title={opt.note}
                                onClick={() =>
                                  onStudioDepthChange({
                                    ...studioDepth,
                                    presetId: 'custom',
                                    targetLoudnessDb: opt.db,
                                  })
                                }
                                className={`py-1 text-[11px] font-mono tabular-nums rounded-md transition-colors ${
                                  studioDepth.targetLoudnessDb === opt.db
                                    ? 'bg-white text-neutral-950 font-medium shadow-xs'
                                    : 'text-neutral-600 hover:text-neutral-950'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="voice-lock-seed"
                      className="block text-[11px] font-medium text-neutral-600"
                    >
                      Voice Lock Seed
                    </label>
                    <div className="mt-1 flex items-center gap-1">
                      <input
                        id="voice-lock-seed"
                        type="number"
                        min={1}
                        max={999999}
                        value={voiceSeed}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          if (Number.isFinite(parsed) && parsed > 0) {
                            onVoiceSeedChange(parsed);
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#FAFAFB] border border-neutral-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                      />
                      <button
                        type="button"
                        onClick={rollNewSeed}
                        title="Roll a new voice anchor seed"
                        className="p-1.5 text-neutral-500 hover:text-[#1D4ED8] hover:bg-neutral-100 rounded-lg transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {consistencyMode && (
                    <div>
                      <span className="block text-[11px] font-medium text-neutral-600">
                        Paragraph Pause
                      </span>
                      <div className="mt-1 grid grid-cols-3 gap-0.5 p-0.5 bg-neutral-100 rounded-lg">
                        {PAUSE_OPTIONS.map((p) => (
                          <button
                            key={p.ms}
                            type="button"
                            onClick={() => onParagraphPauseMsChange(p.ms)}
                            className={`py-1 text-[11px] font-mono tabular-nums rounded-md transition-colors ${
                              paragraphPauseMs === p.ms
                                ? 'bg-white text-neutral-950 font-medium shadow-xs'
                                : 'text-neutral-600 hover:text-neutral-950'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {(!consistencyMode || mode === 'dialogue') && (
              <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
                <div>
                  <span className="text-xs font-medium text-neutral-800 block">
                    Stream audio progressively
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    Play raw 24 kHz PCM live as Gemini synthesizes
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={useStreaming}
                  onChange={(e) => onUseStreamingChange(e.target.checked)}
                  className="w-4 h-4 accent-[#1D4ED8] rounded"
                />
              </label>
            )}

            {user && mode === 'single' && charCount > 350 && (
              <button
                type="button"
                disabled={isGenerating}
                onClick={onTestOpeningSample}
                className="w-full py-2 px-3.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF]/70 border border-blue-200 rounded-xl hover:bg-[#EFF6FF] transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Test 30s Opening Voice &amp; Seed #{voiceSeed}
              </button>
            )}

            <button
              type="button"
              disabled={isGenerating || (Boolean(user) && charCount === 0)}
              onClick={() => {
                if (!user) {
                  onSignIn();
                } else {
                  onGenerateAudio();
                }
              }}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {videoProgress
                    ? `Narrating Ch ${videoProgress.current}/${videoProgress.total}...`
                    : isStreaming
                      ? 'Streaming Bengali Audio...'
                      : 'Synthesizing Bengali Speech...'}
                </>
              ) : !user ? (
                <>Sign in with Google to Generate</>
              ) : mode === 'single' && consistencyMode ? (
                <>
                  <AudioLines className="w-4 h-4" />
                  {estChapters > 1
                    ? `Generate ${estChapters}-Chapter Consistent Audio`
                    : 'Generate Consistent Video Audio'}
                </>
              ) : (
                <>
                  <AudioLines className="w-4 h-4" />
                  Generate Bengali Audio
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isSaving || charCount === 0}
              onClick={() => {
                if (!user) {
                  onSignIn();
                } else {
                  onSaveStory();
                }
              }}
              className="w-full py-2.5 px-4 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-xl hover:bg-neutral-50 hover:text-neutral-950 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving to Library...
                </>
              ) : justSaved ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Saved to Your Library
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  {activeStoryId ? 'Update Saved Story' : 'Save Story to Library'}
                </>
              )}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
