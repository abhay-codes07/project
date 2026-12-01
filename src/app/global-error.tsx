"use client";

/** Last-resort boundary (replaces the root layout). Never shows error details. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#F1F5F6", color: "#252829" }}>
        <div style={{ maxWidth: 560, margin: "80px auto", padding: 16, textAlign: "center" }}>
          <h1>Something went wrong</h1>
          <p>Please try again in a moment.</p>
          <button
            onClick={reset}
            style={{ background: "#5C1FD0", color: "#fff", border: 0, borderRadius: 8, padding: "10px 20px" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
