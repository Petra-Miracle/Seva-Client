import Image from "next/image";

/*
 * SevaAI brand (Tim PARAS, public/assets/logo/PANDUAN.txt).
 * Palette: ink #092C35, teal #147D70, mint #8FE4CC, white. Use the "-gelap"
 * artwork on dark surfaces and "-terang" on light ones; never recolor it.
 */

type Tone = "light" | "dark";

const MARK_COLORS: Record<Tone, { top: string; bottom: string; dot: string }> = {
  light: { top: "#092c35", bottom: "#147d70", dot: "#147d70" },
  dark: { top: "#ffffff", bottom: "#8fe4cc", dot: "#8fe4cc" },
};

/** The monogram alone (two speech shapes + signal dot), drawn inline so it stays crisp at any size. */
export function LogoMark({ tone = "light", className = "h-6 w-auto" }: { tone?: Tone; className?: string }) {
  const c = MARK_COLORS[tone];
  return (
    <svg viewBox="0 0 80 72" className={className} aria-hidden="true" focusable="false">
      <g transform="translate(-16.5 -14)">
        <path d="M70 18 V48 H37 A15 15 0 0 1 37 18 Z" fill={c.top} />
        <path d="M30 52 H63 A15 15 0 0 1 63 82 H30 Z" fill={c.bottom} />
        <circle cx="84" cy="33" r="7" fill={c.dot} />
      </g>
    </svg>
  );
}

/** Square app-icon tile (ink background), used where SevaAI speaks, e.g. the chat avatar. */
export function LogoTile({ className = "size-8" }: { className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-[22%] bg-ink ${className}`} aria-hidden="true">
      <LogoMark tone="dark" className="h-[52%] w-auto" />
    </span>
  );
}

/** Horizontal logo. `compact` shows the monogram only. */
export function Logo({ compact = false, tone = "light" }: { compact?: boolean; tone?: Tone }) {
  if (compact) return <LogoMark tone={tone} className="h-7 w-auto" />;
  return (
    <Image
      src={`/assets/logo/svg/logo-horizontal-latar-${tone === "dark" ? "gelap" : "terang"}.svg`}
      alt="SevaAI"
      width={121}
      height={26}
      unoptimized
      priority
      className="h-[26px] w-auto select-none"
    />
  );
}

export default Logo;
