"use client";

import { useState, useTransition } from "react";
import { setConsentAction } from "./actions";
import { ErrorText } from "@/components/ui";

export const CONSENT_LABEL = "Show my profile in the Buildemics public directory";

export function ConsentSwitch({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function toggle() {
    const next = !on;
    setOn(next);
    setError(undefined);
    start(async () => {
      const res = await setConsentAction({ consent: next });
      if (!res.ok) {
        setOn(!next);
        setError(res.error);
      } else setOn(res.data.consent);
    });
  }

  return (
    <div>
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="switch"
          id="consent"
          aria-checked={on}
          aria-describedby="consent-help"
          disabled={pending}
          onClick={toggle}
          className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${on ? "bg-spark" : "bg-line"} disabled:opacity-70`}
        >
          <span
            aria-hidden
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-6" : "translate-x-1"}`}
          />
        </button>
        {/* htmlFor on a <button> forwards the click, so the label toggles too. */}
        <label htmlFor="consent" className="cursor-pointer font-medium">
          {CONSENT_LABEL}
        </label>
      </div>
      <p id="consent-help" className="mt-2 text-sm text-muted">
        Your card, profile page and AI-readable summary will be public. You can turn this off any time.
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {pending ? "Saving" : on ? "Consent on" : "Consent off"}
      </p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
