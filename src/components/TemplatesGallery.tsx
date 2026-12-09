import React, { useState } from 'react';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { STORY_TEMPLATES, getModelDisplayName } from '../data/catalog';
import type { StoryTemplate } from '../types/story';

interface TemplatesGalleryProps {
  onLoadTemplate: (template: StoryTemplate) => void;
}

export function TemplatesGallery({ onLoadTemplate }: TemplatesGalleryProps) {
  const [filter, setFilter] = useState<'all' | 'single' | 'dialogue'>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const visibleTemplates = STORY_TEMPLATES.filter((t) =>
    filter === 'all' ? true : t.mode === filter,
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-neutral-950 tracking-tight">
            Bengali Storytelling Anthology
          </h1>
          <p className="mt-1.5 text-sm text-neutral-600 max-w-2xl">
            Curated Bengali manuscripts and two-speaker radio dramas pre-tuned with authentic voice
            direction for Gemini 3.8 TTS models. Load any passage into the studio to voice or edit.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg shrink-0 self-start">
          {(
            [
              { id: 'all', label: 'All Stories' },
              { id: 'single', label: 'Single Narrator' },
              { id: 'dialogue', label: 'Two-Speaker Drama' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === item.id
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleTemplates.map((template) => {
          const modelShort = getModelDisplayName(template.model, true);
          const voiceSummary =
            template.mode === 'dialogue'
              ? `${template.speakerOneVoice} & ${template.speakerTwoVoice}`
              : template.voiceName;
          const hasImage = Boolean(template.imageUrl && !failedImages[template.id]);

          return (
            <article
              key={template.id}
              className="group bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-neutral-300 transition-colors"
            >
              <div>
                {template.imageUrl ? (
                  <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100 relative">
                    {hasImage ? (
                      <img
                        src={template.imageUrl}
                        alt={template.imageAlt || template.englishSubtitle}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [template.id]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-slate-100 to-blue-50 flex flex-col items-center justify-center p-6 text-center">
                        <BookOpen className="w-7 h-7 text-[#1D4ED8]" />
                        <p className="mt-2 font-bengali-serif text-base font-medium text-neutral-800">
                          {template.title}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="px-6 pt-6 pb-3 border-b border-neutral-100 bg-[#FAFAFB]">
                    <p className="text-xs font-medium text-[#1D4ED8]">{template.genre}</p>
                    <p className="mt-2 font-bengali-serif text-sm text-neutral-600 line-clamp-2 leading-relaxed">
                      “{template.scriptText.split('\n')[0]}”
                    </p>
                  </div>
                )}

                <div className="p-6">
                  <p className="text-xs text-neutral-500 flex flex-wrap items-center gap-x-2">
                    <span>{template.genre}</span>
                    <span aria-hidden="true">·</span>
                    <span>{template.mode === 'dialogue' ? 'Two-Speaker' : 'Single Narrator'}</span>
                  </p>

                  <h2 className="mt-2 font-bengali-serif text-xl font-semibold text-neutral-950 leading-snug">
                    {template.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500">{template.englishSubtitle}</p>

                  <p className="mt-3 font-bengali-sans text-sm text-neutral-600 leading-relaxed line-clamp-3">
                    {template.scriptText}
                  </p>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-neutral-100 flex items-center justify-between gap-3">
                <p className="text-xs text-neutral-500 truncate">
                  {modelShort} · {voiceSummary}
                </p>
                <button
                  type="button"
                  onClick={() => onLoadTemplate(template)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                >
                  Open in Studio
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
