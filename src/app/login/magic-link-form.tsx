"use client";

import { useActionState } from "react";
import { requestMagicLink, type LoginState } from "./actions";
import { Button, ErrorText, Input } from "@/components/ui";

export function MagicLinkForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(requestMagicLink, {});
  if (state.sent) {
    return (
      <p role="status" className="rounded-lg bg-lavender p-4">
        Check your inbox: we sent you a sign-in link.
      </p>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="email" className="text-sm font-medium">
        Email me a sign-in link
      </label>
      <Input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
        placeholder="you@example.com"
      />
      <ErrorText>{state.error}</ErrorText>
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send magic link"}
      </Button>
    </form>
  );
}
