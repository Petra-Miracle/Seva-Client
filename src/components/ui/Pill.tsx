import type { Tone } from "@/lib/format";

const toneClass: Record<Tone, string> = {
  accent: "bg-accent-soft text-accent-strong",
  serve: "bg-surface-tertiary text-text-secondary",
  retain: "bg-surface-tertiary text-text-secondary",
  success: "bg-success-bg text-success-fg",
  warning: "bg-warning-bg text-warning-fg",
  danger: "bg-danger-bg text-danger-fg",
  info: "bg-surface-tertiary text-text-secondary",
  neutral: "bg-surface-tertiary text-text-secondary",
};

const dotClass: Record<Tone, string> = {
  accent: "bg-stage-acquire-fg",
  serve: "bg-[#3168a7]",
  retain: "bg-[#8a5ca8]",
  success: "bg-success-fg",
  warning: "bg-warning-fg",
  danger: "bg-danger-fg",
  info: "bg-[#3168a7]",
  neutral: "bg-text-secondary/60",
};

export default function Pill({
  tone = "neutral",
  dot = false,
  pulse = false,
  size = "sm",
  className = "",
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  pulse?: boolean;
  size?: "xs" | "sm";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md font-medium ${
        size === "xs" ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-0.5 text-xs leading-5"
      } ${toneClass[tone]} ${className}`}
    >
      {dot && (
        // Live states (pulse) get a still halo: the signature "live dot", without a looping animation.
        <span className={`size-1.5 rounded-full ${dotClass[tone]} ${pulse ? "ring-[3px] ring-current/20" : ""}`} />
      )}
      {children}
    </span>
  );
}
