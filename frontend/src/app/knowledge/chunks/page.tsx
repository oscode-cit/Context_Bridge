"use client";

import React, { useEffect, useState } from "react";
import { ChunkDetail } from "../../../components/knowledge/ChunkDetail";
import { ChunkList } from "../../../components/knowledge/ChunkList";
import { KnowledgeChunk, listChunks } from "../../../lib/api/knowledge";

export default function KnowledgeChunksPage() {
  const [chunks, setChunks] = useState<KnowledgeChunk[]>([]);
  const [selected, setSelected] = useState<KnowledgeChunk | null>(null);
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    listChunks({
      search: search.trim() || undefined,
      topic: topic || undefined,
    })
      .then((data) => {
        if (!active) return;
        setChunks(data);
        setSelected((current) => current ?? data[0] ?? null);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load chunks"
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, topic]);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-2xl font-bold text-slate-900">Knowledge Chunks</h1>
        <div className="flex flex-wrap gap-3">
          <label htmlFor="chunk-search" className="sr-only">
            Search chunks
          </label>
          <input
            id="chunk-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search content..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <label htmlFor="chunk-topic" className="sr-only">
            Filter by topic
          </label>
          <select
            id="chunk-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="">All Topics</option>
            <option value="projects">Projects</option>
            <option value="technical_decisions">Technical Decisions</option>
            <option value="workflows">Workflows</option>
            <option value="contacts">Contacts</option>
            <option value="failures">Failures</option>
            <option value="events">Events</option>
            <option value="handover">Handover</option>
          </select>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-rose-600">
          {error}
        </p>
      )}

      {isLoading ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Loading chunks...
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ChunkList
            chunks={chunks}
            selectedChunkId={selected?.id}
            onSelect={setSelected}
          />
          <ChunkDetail chunk={selected} />
        </div>
      )}
    </main>
  );
}
