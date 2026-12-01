"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { startBlankDraftAction, uploadAndExtractAction } from "./actions";
import { Button, ErrorText, Input, Textarea } from "@/components/ui";

type ProjectRow = { title: string; description: string; url: string; file: File | null };
const blank = (): ProjectRow => ({ title: "", description: "", url: "", file: null });
const MAX = 5 * 1024 * 1024;

function extOf(file: File): "pdf" | "png" | "jpg" | null {
  if (file.type === "application/pdf") return "pdf";
  if (file.type === "image/png") return "png";
  if (file.type === "image/jpeg") return "jpg";
  return null;
}

export function UploadPanel({ uploadPrefix, hasDraft }: { uploadPrefix: string; hasDraft: boolean }) {
  const router = useRouter();
  const resumeRef = useRef<HTMLInputElement>(null);
  const [resume, setResume] = useState<File | null>(null);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [phase, setPhase] = useState<"idle" | "uploading" | "reading" | "done">("idle");
  const [error, setError] = useState<string>();
  const [gaps, setGaps] = useState<string[]>([]);

  const busy = phase === "uploading" || phase === "reading";

  async function send(file: File, allowed: ("pdf" | "png" | "jpg")[]): Promise<string> {
    const ext = extOf(file);
    if (!ext || !allowed.includes(ext))
      throw new Error(allowed.length === 1 ? "Please choose a PDF file." : "Use a PDF, PNG or JPG file.");
    if (file.size > MAX) throw new Error("Files must be 5 MB or smaller.");
    const blob = await upload(`${uploadPrefix}/${crypto.randomUUID()}.${ext}`, file, {
      access: "private",
      handleUploadUrl: "/api/blob/upload",
      contentType: file.type,
    });
    return blob.url;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    const filled = projects.filter((p) => p.title.trim());
    if (!resume && filled.length === 0) {
      setError("Add a resume PDF or at least one project.");
      return;
    }
    try {
      setPhase("uploading");
      const resumeUrl = resume ? await send(resume, ["pdf"]) : null;
      const payload = [];
      for (const p of filled) {
        payload.push({
          title: p.title,
          description: p.description,
          url: p.url.trim() || null,
          fileUrl: p.file ? await send(p.file, ["pdf", "png", "jpg"]) : null,
        });
      }
      setPhase("reading");
      const res = await uploadAndExtractAction({ resumeUrl, projects: payload });
      if (!res.ok) {
        setPhase("idle");
        setError(res.error);
        return;
      }
      setGaps(res.data.gaps);
      setPhase("done");
      router.push("/dashboard/review");
    } catch (err) {
      setPhase("idle");
      const msg = err instanceof Error ? err.message : "";
      setError(msg && msg.length < 120 ? msg : "Upload failed. Please check your connection and try again.");
    }
  }

  async function blankDraft() {
    setError(undefined);
    const res = await startBlankDraftAction();
    if (res.ok) router.push("/dashboard/review");
    else setError(res.error);
  }

  const update = (i: number, patch: Partial<ProjectRow>) =>
    setProjects((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div>
        <label htmlFor="resume" className="font-medium">
          Resume PDF <span className="font-normal text-muted">(optional, up to 5 MB)</span>
        </label>
        <input
          ref={resumeRef}
          id="resume"
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => setResume(e.target.files?.[0] ?? null)}
          className="mt-2 block w-full text-sm file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-lavender file:px-4 file:font-medium file:text-spark"
        />
        <p className="mt-1 text-sm text-muted">
          Phone numbers and addresses are removed before the AI reads it. The PDF stays private.
        </p>
      </div>

      <fieldset className="flex flex-col gap-4">
        <legend className="font-medium">
          Projects <span className="font-normal text-muted">(a resume is optional: projects alone are enough)</span>
        </legend>
        {projects.map((p, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-xl border border-line bg-chalk p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Project {i + 1}</span>
              <button
                type="button"
                onClick={() => setProjects((ps) => ps.filter((_, j) => j !== i))}
                className="text-sm text-red-700 hover:underline"
              >
                Remove
              </button>
            </div>
            <label className="sr-only" htmlFor={`pt-${i}`}>
              Project title
            </label>
            <Input
              id={`pt-${i}`}
              placeholder="Title"
              maxLength={120}
              value={p.title}
              onChange={(e) => update(i, { title: e.target.value })}
            />
            <label className="sr-only" htmlFor={`pd-${i}`}>
              Project description
            </label>
            <Textarea
              id={`pd-${i}`}
              placeholder="What did you build or find out?"
              maxLength={500}
              rows={3}
              value={p.description}
              onChange={(e) => update(i, { description: e.target.value })}
            />
            <label className="sr-only" htmlFor={`pu-${i}`}>
              Project link
            </label>
            <Input
              id={`pu-${i}`}
              type="url"
              placeholder="https://… (optional)"
              maxLength={500}
              value={p.url}
              onChange={(e) => update(i, { url: e.target.value })}
            />
            <label className="text-sm text-muted" htmlFor={`pf-${i}`}>
              File (optional: PDF, PNG or JPG, 5 MB)
            </label>
            <input
              id={`pf-${i}`}
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              onChange={(e) => update(i, { file: e.target.files?.[0] ?? null })}
              className="text-sm"
            />
          </div>
        ))}
        {projects.length < 10 && (
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            onClick={() => setProjects((ps) => [...ps, blank()])}
          >
            + Add a project
          </Button>
        )}
      </fieldset>

      <ErrorText>{error}</ErrorText>
      {gaps.length > 0 && <p className="text-sm text-muted">Some fields need your input.</p>}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>
          {phase === "uploading"
            ? "Uploading…"
            : phase === "reading"
              ? "AI is drafting your profile…"
              : hasDraft
                ? "Redraft with AI"
                : "Draft my profile with AI"}
        </Button>
        {!hasDraft && (
          <Button type="button" variant="ghost" onClick={blankDraft} disabled={busy}>
            Fill it in myself
          </Button>
        )}
      </div>
      {phase === "reading" && (
        <div role="status" className="flex flex-col gap-2" aria-live="polite">
          <p className="text-sm text-muted">Reading your files. This usually takes 10–30 seconds.</p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-lavender">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-spark" />
          </div>
        </div>
      )}
      {hasDraft && (
        <p className="text-sm text-muted">
          Redrafting replaces your current unpublished draft. Your published profile stays as it is until you publish
          again.
        </p>
      )}
    </form>
  );
}
