import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Clock,
  Download,
  Pause,
  Play,
  Search,
  Trash2,
} from 'lucide-react';
import { getModelDisplayName } from '../data/catalog';
import { formatAudioFileSize, formatExpiryCountdown } from '../lib/audioArchiveStore';
import {
  AUDIO_RETENTION_DAYS,
  type SavedAudioItem,
  type StoryScriptRecord,
} from '../types/story';
import { formatTimecode, makeSafeWavFilename } from '../utils/audio';

interface StoryLibraryProps {
  user: User | null;
  stories: StoryScriptRecord[];
  savedAudios: SavedAudioItem[];
  isLoading: boolean;
  onSignIn: () => void;
  onOpenStory: (story: StoryScriptRecord) => void;
  onDeleteStory: (storyId: string) => Promise<void>;
  onDeleteSavedAudio: (audioId: string) => Promise<void>;
  onStartNewStory: () => void;
}

type LibrarySection = 'audio' | 'scripts';

export function StoryLibrary({
  user,
  stories,
  savedAudios,
  isLoading,
  onSignIn,
  onOpenStory,
  onDeleteStory,
  onDeleteSavedAudio,
  onStartNewStory,
}: StoryLibraryProps) {
  const [section, setSection] = useState<LibrarySection>('audio');
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | 'single' | 'dialogue'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Shared inline audio player state for 3-day archived WAV recordings
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeDuration, setActiveDuration] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeAudioItem = useMemo(
    () => savedAudios.find((a) => a.id === playingAudioId) || null,
    [savedAudios, playingAudioId],
  );

  useEffect(() => {
    if (playingAudioId && !activeAudioItem) {
      setPlayingAudioId(null);
      setIsPaused(true);
      setCurrentTime(0);
      setActiveDuration(0);
    }
  }, [playingAudioId, activeAudioItem]);

  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stories.filter((s) => {
      if (modeFilter !== 'all' && s.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.scriptText.toLowerCase().includes(q) ||
        s.voiceName.toLowerCase().includes(q) ||
        s.model.toLowerCase().includes(q)
      );
    });
  }, [stories, searchQuery, modeFilter]);

  const filteredAudios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedAudios.filter((a) => {
      if (modeFilter !== 'all' && a.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.scriptPreview.toLowerCase().includes(q) ||
        a.voiceLabel.toLowerCase().includes(q) ||
        a.model.toLowerCase().includes(q)
      );
    });
  }, [savedAudios, searchQuery, modeFilter]);

  const handleTogglePlayAudio = (item: SavedAudioItem) => {
    const el = audioRef.current;
    if (!el) return;

    if (playingAudioId === item.id) {
      if (el.paused) {
        void el.play();
      } else {
        el.pause();
      }
      return;
    }

    setPlayingAudioId(item.id);
    setCurrentTime(0);
    setActiveDuration(item.durationSec || 0);
    el.src = item.audioUrl;
    el.currentTime = 0;
    void el.play().catch(() => {
      setIsPaused(true);
    });
  };

  const handleSeekAudio = (value: number) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(value)) return;
    el.currentTime = value;
    setCurrentTime(value);
  };

  const handleDownloadAudio = (item: SavedAudioItem) => {
    const link = document.createElement('a');
    link.href = item.audioUrl;
    link.download = makeSafeWavFilename(item.title, item.model);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleConfirmDeleteStory = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteStory(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmDeleteAudio = async (id: string) => {
    setDeletingId(id);
    try {
      if (playingAudioId === id && audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        setPlayingAudioId(null);
        setIsPaused(true);
      }
      await onDeleteSavedAudio(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  if (!user) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-lg mx-auto bg-white border border-neutral-200 rounded-xl p-8 text-center">
          <BookOpen className="w-8 h-8 text-[#1D4ED8] mx-auto" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-neutral-950">
            Your Storytelling Library
          </h1>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            Sign in with your Google (Gmail) account to access your generated Bengali audio
            recordings (kept for {AUDIO_RETENTION_DAYS} days) and cloud-synced story scripts.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Hidden shared audio element for inline playback of 3-day archived WAVs */}
      <audio
        ref={audioRef}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setActiveDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setIsPaused(false)}
        onPause={() => setIsPaused(true)}
        onEnded={() => {
          setIsPaused(true);
          setCurrentTime(0);
        }}
      />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-neutral-950 tracking-tight">
            Story & Audio Library
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            <span className="font-medium text-neutral-900">{user.email}</span> ·{' '}
            <span className="font-mono tabular-nums">{savedAudios.length}</span> saved{' '}
            {savedAudios.length === 1 ? 'recording' : 'recordings'} ({AUDIO_RETENTION_DAYS}-day
            archive) · <span className="font-mono tabular-nums">{stories.length}</span>{' '}
            {stories.length === 1 ? 'script' : 'scripts'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, voice, or script..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] w-60"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'single', label: 'Single' },
                { id: 'dialogue', label: 'Dialogue' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setModeFilter(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  modeFilter === item.id
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onStartNewStory}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
          >
            New Story
          </button>
        </div>
      </div>

      {/* Section Switcher: Saved Audio (3 Days) vs Saved Scripts (Cloud) */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => {
              setSection('audio');
              setConfirmDeleteId(null);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              section === 'audio'
                ? 'bg-white text-neutral-950 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-950'
            }`}
          >
            <AudioLines className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Saved Audio ({savedAudios.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSection('scripts');
              setConfirmDeleteId(null);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              section === 'scripts'
                ? 'bg-white text-neutral-950 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-950'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Saved Scripts ({stories.length})
          </button>
        </div>

        {section === 'audio' && (
          <p className="text-xs text-neutral-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            Generated WAV audio is kept automatically for {AUDIO_RETENTION_DAYS} days (72 hours) on
            this browser, then auto-cleared.
          </p>
        )}
      </div>

      {isLoading ? (
        <div className="mt-6 space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-28 bg-white border border-neutral-200 rounded-xl p-5 animate-pulse"
            />
          ))}
        </div>
      ) : section === 'audio' ? (
        filteredAudios.length === 0 ? (
          <div className="mt-6 bg-white border border-neutral-200 rounded-xl p-10 text-center">
            <AudioLines className="w-7 h-7 text-[#1D4ED8] mx-auto" />
            <h2 className="mt-3 font-display text-xl font-semibold text-neutral-900">
              {savedAudios.length === 0
                ? 'No saved audio recordings yet'
                : 'No matching audio recordings'}
            </h2>
            <p className="mt-2 text-sm text-neutral-600 max-w-md mx-auto">
              {savedAudios.length === 0
                ? `Every Bengali narration you generate in the Studio is automatically saved here for ${AUDIO_RETENTION_DAYS} days so you can replay or download the 24 kHz WAV anytime.`
                : 'Try a different search keyword or switch the narration mode filter.'}
            </p>
            {savedAudios.length === 0 && (
              <button
                type="button"
                onClick={onStartNewStory}
                className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
              >
                Open Studio
              </button>
            )}
          </div>
        ) : (
          <div className="mt-6 divide-y divide-neutral-200 bg-white border border-neutral-200 rounded-xl overflow-hidden">
            {filteredAudios.map((item) => {
              const isCurrent = playingAudioId === item.id;
              const isActivelyPlaying = isCurrent && !isPaused;
              const modelShort = getModelDisplayName(item.model, true);
              const createdStr = new Date(item.createdAtMs).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              });
              const expiryLabel = formatExpiryCountdown(item.expiresAtMs, nowTick);
              const itemDuration = isCurrent && activeDuration > 0 ? activeDuration : item.durationSec;

              return (
                <div
                  key={item.id}
                  className="p-5 sm:p-6 hover:bg-neutral-50/70 transition-colors"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePlayAudio(item)}
                        aria-label={isActivelyPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
                        className="mt-0.5 w-10 h-10 rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors inline-flex items-center justify-center shrink-0"
                      >
                        {isActivelyPlaying ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 ml-0.5" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <h2 className="font-bengali-serif text-lg font-semibold text-neutral-950 truncate">
                          {item.title}
                        </h2>
                        {item.scriptPreview && (
                          <p className="mt-1 font-bengali-sans text-sm text-neutral-600 line-clamp-1 leading-relaxed">
                            {item.scriptPreview}
                          </p>
                        )}
                        <p className="mt-1.5 text-xs text-neutral-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{modelShort}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.voiceLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatTimecode(itemDuration)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatAudioFileSize(item.sizeBytes)}
                          </span>
                          {item.seed && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">Seed #{item.seed}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{createdStr}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#1D4ED8] font-medium">{expiryLabel}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pl-13 lg:pl-0">
                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-red-700 font-medium">Delete audio?</span>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => void handleConfirmDeleteAudio(item.id)}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                          >
                            {deletingId === item.id ? 'Deleting...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1.5 text-xs font-medium text-neutral-600 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDownloadAudio(item)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download WAV
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Delete saved audio ${item.title}`}
                            className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Inline seek scrubber when this recording is loaded */}
                  {isCurrent && (
                    <div className="mt-3.5 pl-13 flex items-center gap-3">
                      <span className="font-mono text-[11px] text-neutral-600 tabular-nums w-10 shrink-0">
                        {formatTimecode(currentTime)}
                      </span>
                      <input
                        type="range"
                        aria-label="Seek saved narration"
                        min={0}
                        max={Math.max(0.1, itemDuration)}
                        step={0.1}
                        value={Math.min(currentTime, itemDuration)}
                        onChange={(e) => handleSeekAudio(parseFloat(e.target.value))}
                        className="flex-1 accent-[#1D4ED8] h-1.5 cursor-pointer"
                      />
                      <span className="font-mono text-[11px] text-neutral-500 tabular-nums w-10 text-right shrink-0">
                        {formatTimecode(itemDuration)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : filteredStories.length === 0 ? (
        <div className="mt-6 bg-white border border-neutral-200 rounded-xl p-10 text-center">
          <h2 className="font-display text-xl font-semibold text-neutral-900">
            {stories.length === 0 ? 'No saved scripts yet' : 'No matching scripts'}
          </h2>
          <p className="mt-2 text-sm text-neutral-600 max-w-md mx-auto">
            {stories.length === 0
              ? 'Save any Bengali story or two-speaker audio drama from the studio to revisit, edit, and re-voice it anytime.'
              : 'Try a different search keyword or switch the narration mode filter.'}
          </p>
          {stories.length === 0 && (
            <button
              type="button"
              onClick={onStartNewStory}
              className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
            >
              Open Studio
            </button>
          )}
        </div>
      ) : (
        <div className="mt-6 divide-y divide-neutral-200 bg-white border border-neutral-200 rounded-xl overflow-hidden">
          {filteredStories.map((story) => {
            const modelShort = getModelDisplayName(story.model, true);
            const voiceInfo =
              story.mode === 'dialogue'
                ? `${story.speakerOneName} (${story.speakerOneVoice}) & ${story.speakerTwoName} (${story.speakerTwoVoice})`
                : story.voiceName;
            const updatedDate = new Date(story.updatedAtMs).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            return (
              <div
                key={story.id}
                className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-neutral-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="font-bengali-serif text-lg font-semibold text-neutral-950 truncate">
                    {story.title}
                  </h2>
                  <p className="mt-1 font-bengali-sans text-sm text-neutral-600 line-clamp-2 leading-relaxed">
                    {story.scriptText}
                  </p>
                  <p className="mt-2 text-xs text-neutral-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{story.mode === 'dialogue' ? 'Two-Speaker Drama' : 'Single Narrator'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{modelShort}</span>
                    <span aria-hidden="true">·</span>
                    <span>{voiceInfo}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{story.characterCount} chars</span>
                    {story.lastDurationSec > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTimecode(story.lastDurationSec)}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{updatedDate}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {confirmDeleteId === story.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-red-700 font-medium">Delete?</span>
                      <button
                        type="button"
                        disabled={deletingId === story.id}
                        onClick={() => void handleConfirmDeleteStory(story.id)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                      >
                        {deletingId === story.id ? 'Deleting...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-neutral-600 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenStory(story)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap"
                      >
                        Load in Studio
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(story.id)}
                        aria-label={`Delete ${story.title}`}
                        className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
