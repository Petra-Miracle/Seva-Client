/**
 * Wordmark plus a flat mark: a fiber line ending in a lit node, drawn in the brand mint.
 */
/** The mark alone, for avatars and small spots. */
export function LogoMark({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} fill="none" aria-hidden="true">
      <path d="M3 14c3.5 0 4.5-8 8-8h2" stroke="#8fe4cc" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="15.5" cy="6" r="2" fill="#8fe4cc" />
    </svg>
  );
}

export function Logo({ compact = false, tone = "light" }: { compact?: boolean; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <span className="flex items-center gap-2 font-heading text-lg font-semibold">
      <span className={`grid size-8 place-items-center rounded-lg ${dark ? "bg-white/[0.08]" : "bg-ink"}`} aria-hidden="true">
        <LogoMark />
      </span>
      {!compact && <span className={dark ? "text-white" : "text-text-primary"}>SevaAI</span>}
    </span>
  );
}

export default Logo;
