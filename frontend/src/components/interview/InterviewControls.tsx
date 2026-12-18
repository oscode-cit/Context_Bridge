"use client";

import React from "react";
import { InterviewStatus, TopicCoverage } from "../../lib/api/interview";

export interface InterviewControlsProps {
  status: InterviewStatus;
  coverage?: Record<string, TopicCoverage>;
  onPause: () => Promise<void> | void;
  onResume: () => Promise<void> | void;
  onComplete: () => Promise<void> | void;
}

export function InterviewControls({
  status,
  coverage,
  onPause,
  onResume,
  onComplete,
}: InterviewControlsProps) {
  const isPaused = status === "paused";
  const isFinished =
    status === "completed" || status === "processed" || status === "deleted";
  const coverageRows = Object.entries(coverage ?? {});
  const completeTopics = coverageRows.filter(([, value]) => value.asked >= value.minimum).length;
  const overallProgress = coverageRows.length ? Math.round((completeTopics / coverageRows.length) * 100) : 0;

  return (
    <aside
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      aria-label="Interview controls and topic coverage"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Session Status
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
            status === "in_progress"
              ? "bg-violet-100 text-violet-800"
              : status === "paused"
              ? "bg-amber-100 text-amber-800"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          {status.replace("_", " ")}
        </span>
      </div>

      {coverageRows.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between"><h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Topic Coverage</h3><span className="text-xs font-semibold text-violet-700">{overallProgress}%</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-violet-600 transition-all duration-500" style={{width:`${overallProgress}%`}}/></div>
          <ul className="space-y-2">
            {coverageRows.map(([topic, { asked, minimum }]) => {
              const pct =
                minimum > 0 ? Math.min(100, Math.round((asked / minimum) * 100)) : 100;
              return (
                <li key={topic} className="text-xs">
                  <div className="mb-1 flex justify-between text-slate-700">
                    <span className="capitalize">{topic.replace("_", " ")}</span>
                    <span className="font-medium">
                      {asked}/{minimum}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-violet-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {!isFinished && (
        <div className="flex flex-col gap-2 pt-2">
          {isPaused ? (
            <button
              type="button"
              onClick={() => void onResume()}
              className="w-full rounded-lg border border-violet-200 px-3 py-2 text-sm font-medium text-violet-700 transition hover:bg-violet-50 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              Resume Interview
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onPause()}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              Pause Interview
            </button>
          )}
          <button
            type="button"
            onClick={() => void onComplete()}
            className="w-full rounded-lg bg-violet-700 px-3 py-2 text-sm font-medium text-white transition hover:bg-violet-800 focus:outline-none focus:ring-2 focus:ring-violet-500"
          >
            Complete &amp; Process
          </button>
        </div>
      )}
    </aside>
  );
}
