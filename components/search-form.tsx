"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { searchQuotaCaption } from "@/lib/sample-data";

/** Hero search box — submits to /search (async job, in-progress screen). */
export function SearchForm() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const q = query.trim();
          if (!q) return;
          router.push(`/search?q=${encodeURIComponent(q)}`);
        }}
        className="w-full mt-gutter-sm"
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm p-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-lg focus-within:border-light-primary focus-within:ring-2 focus-within:ring-light-primary/20 focus-within:shadow-[0_0_24px_rgba(183,229,186,0.35)] transition-shadow duration-state-change ease-state-change">
          <div className="flex-1 flex items-center gap-gutter-sm px-gutter-sm">
            <span
              className="material-symbols-outlined text-title-lg text-light-on-surface-variant"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Try: "portable phone cooler" or "aesthetic desk setup"'
              aria-label="What product should we research?"
              className="w-full border-0 bg-transparent p-gutter-sm text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:ring-0 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-jade-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              auto_awesome
            </span>
            Research product
          </button>
        </div>
      </form>
      <p className="font-label text-label-md text-light-on-surface-variant">
        {searchQuotaCaption}
      </p>
    </>
  );
}
