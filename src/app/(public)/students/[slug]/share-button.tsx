"use client";

import { useState } from "react";

/** Web Share API on devices that support it; copy-link with a toast elsewhere. */
export function ShareButton({ title, path }: { title: string; path: string }) {
  const [toast, setToast] = useState<string | null>(null);

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title: `${title} | Buildemics`, url });
        return;
      } catch {
        // cancelled: fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setToast("Link copied");
    } catch {
      setToast("Copy failed. Use the address bar.");
    }
    setTimeout(() => setToast(null), 2500);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={share}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-medium hover:bg-lavender"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2">
          <path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v14" />
        </svg>
        Share
      </button>
      <p role="status" aria-live="polite" className="absolute right-0 top-12 whitespace-nowrap text-sm">
        {toast && <span className="rounded-md bg-ink px-3 py-1.5 text-white">{toast}</span>}
      </p>
    </div>
  );
}
