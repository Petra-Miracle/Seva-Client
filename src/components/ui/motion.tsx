"use client";

import { useEffect } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type HTMLMotionProps,
  type Variants,
} from "framer-motion";
import { Card } from "@heroui/react";
import { numberFormat } from "@/lib/format";

const ease = [0.22, 1, 0.36, 1] as const;

/** Fade + rise on mount. */
export function FadeIn({
  delay = 0,
  y = 8,
  className,
  children,
  ...rest
}: HTMLMotionProps<"div"> & { delay?: number; y?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease, delay }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04, delayChildren: 0.02 } },
};

export const staggerChild: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease } },
};

/** Parent that reveals its <StaggerItem> children one after another. */
export function Stagger({ className, children, ...rest }: HTMLMotionProps<"div">) {
  return (
    <motion.div variants={staggerParent} initial="hidden" animate="show" className={className} {...rest}>
      {children}
    </motion.div>
  );
}

export function StaggerItem({ className, children, ...rest }: HTMLMotionProps<"div">) {
  return (
    <motion.div variants={staggerChild} className={className} {...rest}>
      {children}
    </motion.div>
  );
}

/** Counts up smoothly whenever `value` changes. */
export function AnimatedNumber({
  value,
  suffix = "",
  format = (n: number) => numberFormat.format(Math.round(n)),
  className,
}: {
  value: number | null | undefined;
  suffix?: string;
  format?: (n: number) => string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (n) => `${format(n)}${suffix}`);

  useEffect(() => {
    if (value == null) return;
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.6, ease });
    return () => controls.stop();
  }, [value, mv, reduce]);

  if (value == null) return <span className={className}>—</span>;
  return <motion.span className={`tabular-nums ${className ?? ""}`}>{text}</motion.span>;
}

/** Plain bordered card. Kept as a named wrapper so every data card on a page shares one look. */
export function SpotlightCard({ className = "", children }: { className?: string; children: React.ReactNode; color?: string }) {
  return <Card className={`border border-border p-0 shadow-soft ${className}`}>{children}</Card>;
}

export type SegmentOption<T extends string> = {
  value: T;
  label: React.ReactNode;
  count?: number;
  icon?: React.ReactNode;
};

/** Pill tabs with a sliding indicator (shared layoutId). Scrolls horizontally when narrow. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  id,
  size = "md",
  className = "",
  ariaLabel,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  id: string;
  size?: "sm" | "md";
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`no-scrollbar relative flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border bg-surface-tertiary p-1 ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`relative flex shrink-0 items-center gap-1.5 rounded-lg font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/40 ${
              size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-4 py-2 text-sm"
            } ${active ? "text-text-primary" : "text-text-secondary hover:text-text-primary"}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-lg bg-surface shadow-soft ring-1 ring-black/[0.06]"
                transition={{ duration: 0.2, ease }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {option.icon}
              {option.label}
              {option.count != null && (
                <span
                  className={`text-xs font-normal tabular-nums ${active ? "text-text-secondary" : "text-text-secondary/70"}`}
                >
                  {option.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
