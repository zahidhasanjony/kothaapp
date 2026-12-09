import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Square,
  Volume2,
} from 'lucide-react';
import { getModelDisplayName } from '../data/catalog';
import type { GeneratedAudioTake, TtsModelId } from '../types/story';
import { extractWaveformPeaks, formatTimecode, makeSafeWavFilename } from '../utils/audio';

interface AudioPlayerDockProps {
  takes: GeneratedAudioTake[];
  activeTakeId: string | null;
  onSelectTake: (id: string) => void;
  isStreaming: boolean;
  liveStreamLevels: number[];
  onStopStream: () => void;
  canCompareOtherModel: boolean;
  otherModelLabel: string;
  otherModelId: TtsModelId;
  onCompareOtherModel: () => void;
  isGenerating: boolean;
}

const PLAYBACK_RATES = [0.85, 1, 1.15, 1.25] as const;

export function AudioPlayerDock({
  takes,
  activeTakeId,
  onSelectTake,
  isStreaming,
  liveStreamLevels,
  onStopStream,
  canCompareOtherModel,
  otherModelLabel,
  onCompareOtherModel,
  isGenerating,
}: AudioPlayerDockProps) {
  const activeTake = takes.find((t) => t.id === activeTakeId) || takes[0] || null;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [peaks, setPeaks] = useState<number[]>([]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(activeTake?.durationSec || 0);

    if (!activeTake) {
      setPeaks([]);
      return;
    }

    let cancelled = false;
    void extractWaveformPeaks(activeTake.audioBlob, 88).then((result) => {
      if (!cancelled) setPeaks(result);
    });

    return () => {
      cancelled = true;
    };
  }, [activeTake?.id]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.playbackRate = playbackRate;
    }
  }, [playbackRate, activeTake?.id]);

  // Draw waveform canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const bars = isStreaming
      ? liveStreamLevels.length > 0
        ? liveStreamLevels.slice(-88)
        : Array.from({ length: 48 }, () => 0.14)
      : peaks.length > 0
        ? peaks
        : Array.from({ length: 88 }, () => 0.15);

    const progress =
      !isStreaming && duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 1;
    const barGap = 2.5;
    const totalBars = bars.length;
    const barWidth = Math.max(2, (width - barGap * (totalBars - 1)) / totalBars);
    const midY = height / 2;

    bars.forEach((amp, i) => {
      const x = i * (barWidth + barGap);
      const h = Math.max(4, amp * (height - 10));
      const y = midY - h / 2;
      const ratio = i / Math.max(1, totalBars - 1);

      if (isStreaming) {
        ctx.fillStyle = '#1D4ED8';
      } else {
        ctx.fillStyle = ratio <= progress ? '#1D4ED8' : '#D4D4D8';
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, h, 2);
      ctx.fill();
    });
  }, [peaks, currentTime, duration, isStreaming, liveStreamLevels]);

  if (!activeTake && !isStreaming) {
    return null;
  }

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else {
      void audio.play();
    }
  };

  const skipBy = (delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Math.max(0, Math.min(duration || audio.duration || 0, audio.currentTime + delta));
    audio.currentTime = next;
    setCurrentTime(next);
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isStreaming || !audioRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = clickRatio * duration;
    audioRef.current.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  const handleDownload = () => {
    if (!activeTake) return;
    const link = document.createElement('a');
    link.href = activeTake.audioUrl;
    link.download = makeSafeWavFilename(activeTake.title, activeTake.model);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const modelReadable = activeTake ? getModelDisplayName(activeTake.model, false) : '';

  return (
    <section
      aria-label="Bengali audio player"
      className="mt-6 bg-white border border-neutral-200 rounded-xl p-5"
    >
      {activeTake && (
        <audio
          ref={audioRef}
          src={activeTake.audioUrl}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            <h3 className="font-bengali-serif text-base font-semibold text-neutral-900 truncate">
              {isStreaming ? 'Streaming Bengali Narration...' : activeTake?.title}
            </h3>
          </div>
          {!isStreaming && activeTake && (
            <p className="mt-1 text-xs text-neutral-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{modelReadable}</span>
              <span aria-hidden="true">·</span>
              <span>{activeTake.voiceLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{activeTake.styleLabel}</span>
              {activeTake.segmentsCount && activeTake.segmentsCount > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeTake.segmentsCount} parts matched
                  </span>
                </>
              )}
              {activeTake.seed && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Seed #{activeTake.seed}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">24 kHz WAV</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#1D4ED8]">Saved in Library (3d)</span>
            </p>
          )}
          {isStreaming && (
            <p className="mt-1 text-xs text-neutral-500">
              Receiving real-time 24 kHz PCM audio stream from Gemini TTS
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStream}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-neutral-800 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" />
              Stop Stream
            </button>
          ) : (
            <>
              {canCompareOtherModel && (
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={onCompareOtherModel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-700 border border-neutral-200 bg-white rounded-lg hover:bg-neutral-50 hover:text-neutral-950 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Compare on {otherModelLabel}
                </button>
              )}
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download WAV
              </button>
            </>
          )}
        </div>
      </div>

      {/* Waveform & Transport Controls */}
      <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isStreaming}
            onClick={() => skipBy(-5)}
            aria-label="Rewind 5 seconds"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors disabled:opacity-40"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={isStreaming}
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause narration' : 'Play narration'}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors disabled:opacity-40"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <button
            type="button"
            disabled={isStreaming}
            onClick={() => skipBy(5)}
            aria-label="Forward 5 seconds"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors disabled:opacity-40"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-w-0">
          <canvas
            ref={canvasRef}
            onClick={handleWaveformClick}
            className={`w-full h-12 block ${isStreaming ? 'cursor-default' : 'cursor-pointer'}`}
          />
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <span className="font-mono text-xs text-neutral-600 tabular-nums whitespace-nowrap">
            {formatTimecode(currentTime)} / {formatTimecode(duration)}
          </span>

          <div className="flex items-center bg-neutral-100 rounded-lg p-0.5">
            {PLAYBACK_RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                disabled={isStreaming}
                onClick={() => setPlaybackRate(rate)}
                className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded-md transition-colors whitespace-nowrap ${
                  playbackRate === rate
                    ? 'bg-white text-neutral-900 font-medium shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Session Takes Switcher (for comparing models or voices side-by-side) */}
      {takes.length > 1 && (
        <div className="mt-4 pt-3.5 border-t border-neutral-100 flex items-center gap-2 overflow-x-auto">
          <span className="text-xs text-neutral-500 whitespace-nowrap shrink-0">
            Session takes:
          </span>
          {takes.map((take, idx) => {
            const selected = take.id === activeTake?.id;
            const shortM = getModelDisplayName(take.model, true);
            return (
              <button
                key={take.id}
                type="button"
                onClick={() => onSelectTake(take.id)}
                className={`px-3 py-1.5 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  selected
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] font-medium border border-blue-200'
                    : 'text-neutral-600 hover:bg-neutral-100 border border-transparent'
                }`}
              >
                #{takes.length - idx} · {shortM} · {take.voiceLabel} (
                <span className="font-mono tabular-nums">{formatTimecode(take.durationSec)}</span>)
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
