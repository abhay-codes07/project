import { ImageResponse } from "next/og";
import { getPublicProfileBySlug } from "@/lib/db/public";
import { initials } from "@/lib/avatar";
import { SLUG_RE } from "@/lib/slug";

export const alt = "Buildemics student profile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

/** 1200×630 card drawn ONLY from the public DTO, so hidden fields are never drawn. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = SLUG_RE.test(slug) ? await getPublicProfileBySlug(slug) : null;

  if (!p) {
    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F1F5F6",
          color: "#252829",
          fontSize: 56,
        }}
      >
        Buildemics Student Directory
      </div>,
      size,
    );
  }

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#F1F5F6", padding: 56 }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          background: "#FFFFFF",
          borderRadius: 32,
          padding: 56,
          border: "2px solid #E2E6EA",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div
            style={{
              width: 120,
              height: 120,
              borderRadius: 60,
              background: "linear-gradient(135deg, #BA8CEE, #2F1AA3)",
              color: "#FFFFFF",
              fontSize: 48,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {initials(p.fullName)}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 60, fontWeight: 700, color: "#252829" }}>{p.fullName}</div>
            {p.isBuildemicsResearcher && (
              <div style={{ display: "flex", marginTop: 8 }}>
                <div
                  style={{
                    background: "#BA8CEE",
                    color: "#252829",
                    borderRadius: 999,
                    padding: "6px 18px",
                    fontSize: 26,
                  }}
                >
                  ★ Buildemics Researcher
                </div>
              </div>
            )}
          </div>
        </div>
        {p.headline && (
          <div style={{ marginTop: 36, fontSize: 36, color: "#252829", lineHeight: 1.3 }}>
            {p.headline.slice(0, 90)}
          </div>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: "auto" }}>
          {p.skills.slice(0, 5).map((s) => (
            <div
              key={s}
              style={{ background: "#F4F2FF", color: "#5C1FD0", borderRadius: 999, padding: "8px 20px", fontSize: 26 }}
            >
              {s}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 24, color: "#5C1FD0", fontWeight: 600 }}>
          Buildemics Student Directory
        </div>
      </div>
    </div>,
    size,
  );
}
