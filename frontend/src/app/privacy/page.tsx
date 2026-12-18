"use client";

import React from "react";
import { ConsentStatus } from "../../components/privacy/ConsentStatus";
import { DeletionStatus } from "../../components/privacy/DeletionStatus";
import { useConsent } from "../../lib/hooks/useConsent";

export default function PrivacyPage() {
  const { consents, deletions, isLoading, error, revoke } = useConsent();

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-5 py-10">
      <div className="rounded-2xl border border-[#e1e4dd] bg-white/90 p-7">
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-[#506c52]">Your data, your choice</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
          Privacy &amp; Consent
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your interview consent records. Revoking consent triggers
          deletion of related transcripts, chunks, embeddings, and replaces
          past citations with &ldquo;source removed&rdquo;.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-rose-600">
          {error}
        </p>
      )}

      {isLoading ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Loading privacy settings...
        </p>
      ) : (
        <>
          <section className="space-y-3" aria-labelledby="consent-heading">
            <h2
              id="consent-heading"
              className="text-lg font-semibold text-slate-900"
            >
              Your Consent Records
            </h2>
            <ConsentStatus consents={consents} onRevoke={revoke} />
          </section>

          <section className="space-y-3" aria-labelledby="deletion-heading">
            <h2
              id="deletion-heading"
              className="text-lg font-semibold text-slate-900"
            >
              Data Deletion Status
            </h2>
            <DeletionStatus deletions={deletions} />
          </section>
        </>
      )}
    </main>
  );
}
