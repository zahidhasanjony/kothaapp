import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { LogOut, ChevronDown, KeyRound, Check } from 'lucide-react';

export type NavTab = 'studio' | 'dialogue' | 'templates' | 'library';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  savedCount: number;
  hasPersonalKey: boolean;
  onManageGeminiKey: () => void;
  geminiKeyBusy?: boolean;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'studio', label: 'Studio' },
  { id: 'dialogue', label: 'Dialogue' },
  { id: 'templates', label: 'Templates' },
  { id: 'library', label: 'Library' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  user,
  authReady,
  isSigningIn,
  onSignIn,
  onSignOut,
  savedCount,
  hasPersonalKey,
  onManageGeminiKey,
  geminiKeyBusy = false,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-neutral-200">
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('studio')}
          className="font-display text-base sm:text-xl font-semibold tracking-tight text-neutral-950 hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
        >
          কথাকথা · KothaKatha
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-neutral-950' : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                {item.label}
                {item.id === 'library' && user && savedCount > 0 ? ` (${savedCount})` : ''}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#1D4ED8]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0 max-w-full ml-auto" ref={menuRef}>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onManageGeminiKey();
            }}
            disabled={geminiKeyBusy}
            aria-haspopup="dialog"
            aria-label={hasPersonalKey ? 'Manage connected Gemini key' : 'Connect your own Gemini key'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-60 ${
              hasPersonalKey
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {hasPersonalKey ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />}
            {geminiKeyBusy ? 'Checking key…' : hasPersonalKey ? 'Key connected' : 'Gemini key'}
          </button>
          {!authReady ? (
            <div className="h-9 w-36 bg-neutral-100 rounded-lg animate-pulse" />
          ) : !user ? (
            <button
              type="button"
              disabled={isSigningIn}
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.38-1.46 4.04-5.51 4.04-3.32 0-6.02-2.75-6.02-6.12s2.7-6.12 6.02-6.12c1.89 0 3.15.8 3.88 1.49l2.64-2.55C17.01 2.98 14.81 2 12.17 2 6.69 2 2.25 6.45 2.25 11.75S6.69 21.5 12.17 21.5c5.74 0 9.55-4.03 9.55-9.71 0-.65-.07-1.15-.37-1.69Z"
                />
              </svg>
              {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 sm:gap-2.5 px-2 sm:px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Google user'}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline text-xs font-medium text-neutral-800 max-w-[120px] xl:max-w-[160px] truncate">
                  {user.email || user.displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-neutral-200 rounded-xl shadow-lg p-2 z-40">
                  <div className="px-3 py-2 border-b border-neutral-100">
                    <p className="text-sm font-medium text-neutral-900 truncate">
                      {user.displayName || 'Google Account'}
                    </p>
                    <p className="text-xs text-neutral-500 truncate mt-0.5">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="mt-1 w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile tab strip */}
      <div className="lg:hidden border-t border-neutral-100 px-4 flex items-center gap-4 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#1D4ED8] text-neutral-950'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {item.label}
              {item.id === 'library' && user && savedCount > 0 ? ` (${savedCount})` : ''}
            </button>
          );
        })}
      </div>
    </header>
  );
}
