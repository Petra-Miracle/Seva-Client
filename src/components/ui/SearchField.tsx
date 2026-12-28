"use client";

import { Search, X } from "lucide-react";

/** Standardized search input with integrated icon and optional clear button. */
export default function SearchField({
  value,
  onChange,
  placeholder = "Cari…",
  ariaLabel,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      className={`group flex h-9 items-center gap-2 rounded-[10px] border border-[var(--field-border)] bg-surface px-3 transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 hover:border-text-secondary/40 ${className}`}
    >
      <Search className="size-4 shrink-0 text-text-secondary transition-colors group-focus-within:text-accent" />
      <input
        type="search"
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        suppressHydrationWarning
        className="min-w-0 flex-1 bg-transparent text-sm text-text-primary placeholder:text-[var(--field-placeholder)] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Hapus pencarian"
          className="grid size-5 shrink-0 place-items-center rounded-md text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
