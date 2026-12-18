import React from "react";
import { TranscriptMessage } from "../../lib/api/interview";

export interface MessageBubbleProps {
  message: TranscriptMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isAi = message.role === "ai";

  return (
    <div
      className={`flex flex-col ${isAi ? "items-start" : "items-end"}`}
      data-testid={`message-bubble-${message.role}`}
    >
      <div className="mb-1 flex items-center gap-2 text-xs text-slate-500">
        <span className="font-medium text-slate-700">
          {isAi ? "ContextBridge AI" : "You"}
        </span>
        {message.topic && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {message.topic.replace("_", " ")}
          </span>
        )}
        <time dateTime={message.created_at}>
          {new Date(message.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </time>
      </div>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
          isAi
            ? "rounded-tl-sm border border-slate-200 bg-white text-slate-800"
            : "rounded-tr-sm bg-violet-700 text-white"
        }`}
      >
        {message.content}
      </div>
    </div>
  );
}
