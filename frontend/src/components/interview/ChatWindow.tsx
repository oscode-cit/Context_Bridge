"use client";

import React, { useEffect, useRef } from "react";
import { TranscriptMessage } from "../../lib/api/interview";
import { MessageBubble } from "./MessageBubble";

export interface ChatWindowProps {
  messages: TranscriptMessage[];
  isSending?: boolean;
}

export function ChatWindow({ messages, isSending = false }: ChatWindowProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages.length]);

  return (
    <div
      className="flex-1 space-y-5 overflow-y-auto bg-[#faf9fc] p-5 sm:p-7"
      role="log"
      aria-live="polite"
      aria-label="Interview conversation"
    >
      {messages.length === 0 ? (
        <p className="py-12 text-center text-sm text-slate-500">
          No messages yet. Your interview will begin shortly.
        </p>
      ) : (
        messages.map((msg) => <MessageBubble key={msg.id} message={msg} />)
      )}

      {isSending && (
        <div
          className="flex items-center gap-2 text-xs text-slate-500"
          aria-label="AI is thinking"
        >
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-blue-500" />
          <span>ContextBridge AI is preparing the next question...</span>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
