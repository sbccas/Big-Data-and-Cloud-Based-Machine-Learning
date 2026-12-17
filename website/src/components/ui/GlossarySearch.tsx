import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { GlossaryEntry } from "../../data/glossary";

interface GlossarySearchProps {
  entries: GlossaryEntry[];
}

export function GlossarySearch({ entries }: GlossarySearchProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.term.toLowerCase().includes(q) ||
        e.definition.toLowerCase().includes(q) ||
        e.subtopicId.toLowerCase().includes(q),
    );
  }, [entries, query]);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-muted)]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter glossary terms (e.g. object storage, drive.mount, read_csv)..."
          aria-label="Filter glossary terms"
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((entry) => (
          <article
            key={entry.term}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {entry.term}
              </h3>
              <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent-primary)]">
                {entry.subtopicId}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
              {entry.definition}
            </p>
            {entry.example && (
              <p className="mt-2 font-mono text-[11px] text-[var(--text-muted)]">
                Example: <code>{entry.example}</code>
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
