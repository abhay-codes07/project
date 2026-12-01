"use client";

import { useState, useTransition } from "react";
import { setResearcherAction } from "./actions";

export function ResearcherRow({
  profileId,
  name,
  initialFlag,
  initialProgramme,
  since,
}: {
  profileId: string;
  name: string;
  initialFlag: boolean;
  initialProgramme: string;
  since: string | null;
}) {
  const [flag, setFlag] = useState(initialFlag);
  const [programme, setProgramme] = useState(initialProgramme);
  const [msg, setMsg] = useState<string>();
  const [pending, start] = useTransition();

  function save(nextFlag: boolean, nextProgramme: string) {
    setMsg(undefined);
    start(async () => {
      const res = await setResearcherAction({
        profileId,
        isBuildemicsResearcher: nextFlag,
        programmeName: nextProgramme || null,
      });
      if (!res.ok) {
        setFlag(initialFlag);
        setMsg(res.error);
      } else setMsg("Saved");
    });
  }

  return (
    <>
      <td className="px-4 py-3">
        <button
          type="button"
          role="switch"
          aria-checked={flag}
          aria-label={`Buildemics Researcher: ${name}`}
          disabled={pending}
          onClick={() => {
            setFlag(!flag);
            save(!flag, programme);
          }}
          className={`relative inline-flex h-6 w-11 items-center rounded-full ${flag ? "bg-spark" : "bg-line"}`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${flag ? "translate-x-6" : "translate-x-1"}`}
          />
        </button>
      </td>
      <td className="px-4 py-3">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save(flag, programme);
          }}
        >
          <label className="sr-only" htmlFor={`prog-${profileId}`}>
            Programme name for {name}
          </label>
          <input
            id={`prog-${profileId}`}
            value={programme}
            maxLength={80}
            onChange={(e) => setProgramme(e.target.value)}
            disabled={!flag}
            className="min-h-9 w-44 rounded-md border border-line bg-lavender px-2 disabled:opacity-50"
          />
          <button
            disabled={!flag || pending}
            className="rounded-md px-2 text-spark hover:bg-lavender disabled:opacity-40"
          >
            Save
          </button>
        </form>
        {msg && (
          <span role="status" className="text-sm text-muted">
            {msg}
          </span>
        )}
      </td>
      <td className="px-4 py-3 text-muted">{flag ? (since ?? "now") : "—"}</td>
    </>
  );
}
