export function Logo({ compact = false, tone = "light" }: { compact?: boolean; tone?: "light" | "dark" }) {
  return (
    <span className="flex items-center gap-2.5 font-heading text-[17px] font-semibold tracking-tight">
      <span
        className={`relative grid size-8 place-items-center overflow-hidden rounded-[9px] text-xs font-semibold ${
          tone === "dark"
            ? "bg-mint-strong text-ink"
            : "bg-ink text-mint-strong"
        }`}
      >
        S
      </span>
      {!compact && (
        <span className={tone === "dark" ? "text-white" : "text-text-primary"}>
          Seva<span className={tone === "dark" ? "text-mint-strong" : "text-accent"}>AI</span>
        </span>
      )}
    </span>
  );
}

export default Logo;
