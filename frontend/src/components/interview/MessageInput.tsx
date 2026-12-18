"use client";

import React, { FormEvent, useState } from "react";
import { ArrowUp } from "lucide-react";

export interface MessageInputProps {
  onSend: (content: string) => Promise<void> | void;
  disabled?: boolean;
  isSending?: boolean;
  placeholder?: string;
}

export function MessageInput({
  onSend,
  disabled = false,
  isSending = false,
  placeholder = "Share details, decisions, tools, or handover notes...",
}: MessageInputProps) {
  const [text, setText] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled || isSending) return;
    setText("");
    await onSend(trimmed);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-end gap-3 border-t border-slate-200 bg-white p-4"
      aria-label="Interview response form"
    >
      <label htmlFor="interview-message-input" className="sr-only">
        Your response
      </label>
      <textarea
        id="interview-message-input"
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void handleSubmit(e);
          }
        }}
        disabled={disabled || isSending}
        placeholder={placeholder}
        className="flex-1 resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-violet-400 focus:outline-none focus:ring-4 focus:ring-violet-500/10 disabled:bg-slate-100 disabled:text-slate-500"
      />
      <button
        type="submit"
        disabled={disabled || isSending || !text.trim()}
        className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        {isSending ? "Sending…" : <>Send <ArrowUp size={15}/></>}
      </button>
    </form>
  );
}
