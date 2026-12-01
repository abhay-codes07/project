"use client";

import { useState, useTransition } from "react";
import { deleteAccountAction } from "./actions";
import { Button, ErrorText, Input } from "@/components/ui";

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete my account
      </Button>
    );
  }
  return (
    <div
      role="dialog"
      aria-labelledby="del-title"
      className="w-full rounded-2xl border border-red-200 bg-white p-5 sm:max-w-sm"
    >
      <h2 id="del-title" className="font-semibold">
        Delete your account?
      </h2>
      <p className="mt-1 text-sm text-muted">
        This permanently erases your profile, drafts and uploaded files. It can&apos;t be undone.
      </p>
      <label htmlFor="del-confirm" className="mt-3 block text-sm">
        Type <strong>DELETE</strong> to confirm
      </label>
      <Input id="del-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      <ErrorText>{error}</ErrorText>
      <div className="mt-3 flex gap-2">
        <Button
          variant="danger"
          disabled={typed !== "DELETE" || pending}
          onClick={() =>
            start(async () => {
              const res = await deleteAccountAction({ confirm: typed });
              if (res && !res.ok) setError(res.error);
            })
          }
        >
          {pending ? "Deleting…" : "Delete permanently"}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
