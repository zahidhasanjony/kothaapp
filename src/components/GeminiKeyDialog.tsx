import React, { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, LoaderCircle, X } from 'lucide-react';

interface GeminiKeyDialogProps {
  open: boolean;
  connected: boolean;
  signedIn: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConnect: (key: string) => Promise<void>;
  onDisconnect: () => void;
  onSignIn: () => void;
}

export function GeminiKeyDialog({
  open,
  connected,
  signedIn,
  busy,
  error,
  onClose,
  onConnect,
  onDisconnect,
  onSignIn,
}: GeminiKeyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const connectInFlightRef = useRef(false);
  const [draft, setDraft] = useState('');
  const headingId = useId();
  const descriptionId = useId();
  const inputId = useId();
  const privacyId = useId();
  const errorId = useId();
  const key = draft.trim();
  const validKey = key.length >= 20 && key.length <= 512 && !/\s/.test(key);

  useEffect(() => {
    const dialog = dialogRef.current;
    setDraft('');
    if (!open || !dialog) return;

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!signedIn) setDraft('');
  }, [signedIn]);

  const close = () => {
    setDraft('');
    onClose();
  };

  const connect = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!signedIn || !validKey || busy || connectInFlightRef.current) return;
    connectInFlightRef.current = true;
    try {
      await onConnect(key);
    } catch {
      // The parent displays a safe connection error without exposing the key.
    } finally {
      connectInFlightRef.current = false;
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-0 text-neutral-900 shadow-2xl backdrop:bg-neutral-950/50"
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id={headingId} className="text-lg font-semibold tracking-tight">Your Gemini connection</h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close Gemini connection"
            className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-[#1D4ED8] disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p id={descriptionId} className="mt-5 text-sm leading-relaxed text-neutral-600">
          Use the quota of the Google project linked to your own Gemini API key. Google sign-in alone does not connect your Gemini quota.
        </p>

        <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-blue-950">
          To stay free, use a Free Tier project with billing disabled. Model availability and usage limits depend on your project. Connecting a key does not change its billing settings.
        </div>

        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#1D4ED8] hover:underline focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
        >
          Create a key in Google AI Studio
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>

        {connected && (
          <div role="status" className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Personal key connected
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setDraft('');
                onDisconnect();
              }}
              className="rounded-md px-2 py-1 text-xs font-semibold text-emerald-900 underline underline-offset-2 hover:bg-emerald-100 disabled:opacity-50"
            >
              Disconnect
            </button>
          </div>
        )}

        {!signedIn ? (
          <div className="mt-5 rounded-xl border border-neutral-200 p-4">
            <p className="text-sm text-neutral-600">Sign in with Google before connecting your key.</p>
            {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button
              type="button"
              onClick={onSignIn}
              disabled={busy}
              className="mt-3 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <form onSubmit={connect} className="mt-5" aria-busy={busy}>
            <label htmlFor={inputId} className="block text-sm font-medium text-neutral-800">
              {connected ? 'Replace your API key' : 'Gemini API key'}
            </label>
            <input
              id={inputId}
              name="gemini-project-key"
              type="password"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={busy}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={512}
              aria-describedby={`${privacyId}${error ? ` ${errorId}` : ''}`}
              aria-invalid={error ? true : undefined}
              placeholder="Paste your Gemini API key"
              className="mt-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 font-mono text-sm outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100 disabled:bg-neutral-50"
            />
            <p id={privacyId} className="mt-2 text-xs leading-relaxed text-neutral-500">
              Your key is kept only in this tab’s memory and sent through this app’s server to Google when needed. It is not saved to your account. Refreshing or signing out clears it.
            </p>
            <div id={errorId} role="alert" aria-live="assertive" className={error ? 'mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800' : 'sr-only'}>
              {error || ''}
            </div>
            <button
              type="submit"
              disabled={!validKey || busy}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-3 text-sm font-medium text-white hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {busy ? 'Checking your key…' : connected ? 'Check and replace key' : 'Check and connect key'}
            </button>
            <p role="status" aria-live="polite" className="sr-only">{busy ? 'Checking your Gemini connection.' : ''}</p>
          </form>
        )}
      </div>
    </dialog>
  );
}
