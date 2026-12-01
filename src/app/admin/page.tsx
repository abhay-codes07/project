import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { listProfilesForAdmin } from "@/lib/db/admin";
import { ResearcherRow } from "./researcher-row";

// noindex, never linked for non-admins, NOT listed in robots.txt.
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin(); // non-admins get a 404
  const profiles = await listProfilesForAdmin();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <h1 className="text-3xl font-semibold">Admin · Buildemics Researchers</h1>
      <p className="mt-1 text-muted">
        Grant or remove the researcher badge. Researchers are featured first in the directory. Each grant is
        timestamped.
      </p>
      {profiles.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-line bg-white p-8 text-center text-muted">
          No profiles yet.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-lavender">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Name
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Slug
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Consent
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Researcher
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Programme
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Since
                </th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-medium">{p.fullName}</td>
                  <td className="px-4 py-3">
                    {p.status === "PUBLISHED" && p.directoryConsent ? (
                      <Link href={`/students/${p.slug}`} className="text-spark hover:underline">
                        {p.slug}
                      </Link>
                    ) : (
                      <span className="text-muted">{p.slug}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">{p.status === "PUBLISHED" ? "Published" : "Draft"}</td>
                  <td className="px-4 py-3">{p.directoryConsent ? "On" : "Off"}</td>
                  <ResearcherRow
                    profileId={p.id}
                    name={p.fullName}
                    initialFlag={p.isBuildemicsResearcher}
                    initialProgramme={p.programmeName ?? ""}
                    since={p.researcherSince ? p.researcherSince.toISOString().slice(0, 10) : null}
                  />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
