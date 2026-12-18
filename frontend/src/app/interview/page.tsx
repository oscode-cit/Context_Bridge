"use client";

import React, { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { startInterview } from "../../lib/api/interview";
import { ConsentScope } from "../../lib/api/privacy";
import { useConsent } from "../../lib/hooks/useConsent";
import { apiRequest } from "../../lib/api/interview";

type Option = { id: string; name: string };

const ALL_SCOPES: { value: ConsentScope; label: string; description: string }[] = [
  {
    value: "knowledge_base",
    label: "Knowledge Base Indexing",
    description:
      "Allow my redacted interview responses to be chunked, embedded, and cited for club members.",
  },
  {
    value: "admin_review",
    label: "Admin Transcript Review",
    description:
      "Allow club admins to review the full raw transcript for quality and handover completeness.",
  },
  {
    value: "pilot_evaluation",
    label: "Pilot Evaluation",
    description:
      "Allow anonymized metrics from this session to be used for ContextBridge evaluation.",
  },
];

export default function StartInterviewPage() {
  const router = useRouter();
  const { grantConsent } = useConsent();
  const [clubId, setClubId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [scopes, setScopes] = useState<ConsentScope[]>(["knowledge_base"]);
  const [consentChecked, setConsentChecked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clubs, setClubs] = useState<Option[]>([]);
  const [projects, setProjects] = useState<Option[]>([]);

  useEffect(() => { apiRequest<Option[]>("/api/clubs").then((items) => { setClubs(items); if (items.length === 1) setClubId(items[0].id); }).catch(() => setError("Sign in and create a club before starting an interview.")); }, []);
  useEffect(() => { if (!clubId) { setProjects([]); setProjectId(""); return; } apiRequest<Option[]>(`/api/clubs/${clubId}/projects`).then(setProjects).catch(() => setProjects([])); }, [clubId]);

  const toggleScope = (scope: ConsentScope) => {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!clubId.trim()) {
      setError("Please enter a Club ID.");
      return;
    }
    if (!consentChecked || scopes.length === 0) {
      setError("You must grant consent and select at least one scope.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const consent = await grantConsent(scopes);
      if (!consent) {
        throw new Error("Could not record consent.");
      }
      const session = await startInterview({
        club_id: clubId.trim(),
        project_id: projectId.trim() || null,
        consent_id: consent.id,
      });
      router.push(`/interview/${session.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start interview"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-2 text-2xl font-bold text-slate-900">
        Start Handover Interview
      </h1>
      <p className="mb-8 text-sm text-slate-600">
        Share your club knowledge in a guided AI conversation. Consent is
        required before starting and can be revoked at any time.
      </p>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label
            htmlFor="club-id"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Club ID
          </label>
          <select
            id="club-id"
            required
            value={clubId}
            onChange={(e) => setClubId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          ><option value="">Choose a club</option>{clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}</select>
        </div>

        <div>
          <label
            htmlFor="project-id"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Project ID <span className="text-slate-400">(optional)</span>
          </label>
          <select
            id="project-id"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          ><option value="">General club handover</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-slate-700">
            Consent Scope
          </legend>
          {ALL_SCOPES.map((item) => (
            <label
              key={item.value}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={scopes.includes(item.value)}
                onChange={() => toggleScope(item.value)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="block text-sm font-medium text-slate-900">
                  {item.label}
                </span>
                <span className="block text-xs text-slate-500">
                  {item.description}
                </span>
              </div>
            </label>
          ))}
        </fieldset>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>
            I consent to participate in this handover interview under the selected
            scopes.
          </span>
        </label>

        {error && (
          <p role="alert" className="text-sm font-medium text-rose-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-slate-300"
        >
          {isSubmitting ? "Starting Interview..." : "Begin Interview"}
        </button>
      </form>
    </main>
  );
}
