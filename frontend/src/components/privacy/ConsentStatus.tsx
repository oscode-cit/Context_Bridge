"use client";

import React from "react";
import { ConsentRecord } from "../../lib/api/privacy";
import { ShieldCheck, ShieldOff } from "lucide-react";

export interface ConsentStatusProps {
  consents: ConsentRecord[];
  onRevoke?: (consentId: string) => Promise<void> | void;
}

export function ConsentStatus({ consents, onRevoke }: ConsentStatusProps) {
  if (consents.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
        No consent records found.
      </div>
    );
  }

  return (
    <ul className="space-y-3" aria-label="Consent records">
      {consents.map((consent) => {
        const isRevoked = Boolean(consent.revoked_at) || !consent.granted;
        return (
          <li
            key={consent.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:items-center"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {isRevoked ? <ShieldOff size={16} className="text-slate-400"/> : <ShieldCheck size={16} className="text-emerald-600"/>}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    isRevoked
                      ? "bg-rose-100 text-rose-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {isRevoked ? "Revoked" : "Active"}
                </span>
                <span className="text-xs text-slate-500">
                  Granted{" "}
                  <time dateTime={consent.granted_at}>
                    {new Date(consent.granted_at).toLocaleDateString()}
                  </time>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {consent.scope.map((s) => (
                  <span
                    key={s}
                    className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                  >
                    {s.replaceAll("_", " ")}
                  </span>
                ))}
              </div>
            </div>

            {!isRevoked && onRevoke && (
              <button
                type="button"
                onClick={() => { if (window.confirm("Revoke this consent? The related interview transcript and knowledge chunks will be deleted.")) void onRevoke(consent.id); }}
                className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                Revoke Consent
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
