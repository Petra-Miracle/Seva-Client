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

/** Fade + slight rise on mount. */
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
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease } },
};

/** Parent that reveals its <StaggerItem> children smoothly. */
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
    const controls = animate(mv, value, { duration: 0.65, ease });
    return () => controls.stop();
  }, [value, mv, reduce]);

  if (value == null) return <span className={`tabular-nums ${className ?? ""}`}>—</span>;
  return <motion.span className={`tabular-nums ${className ?? ""}`}>{text}</motion.span>;
}

/** Clean hairline card with subtle hover border elevation (Crisp Operational SaaS). */
export function SpotlightCard({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <Card
      className={`relative overflow-hidden rounded-[14px] border border-border bg-surface shadow-soft transition-[border-color,box-shadow] duration-200 hover:border-text-secondary/30 hover:shadow-lift ${className}`}
    >
      <div className="relative">{children}</div>
    </Card>
  );
}

export type SegmentOption<T extends string> = {
  value: T;
  label: React.ReactNode;
  count?: number;
  icon?: React.ReactNode;
};

/**
 * Single-row pill tabs with sliding indicator (shared layoutId).
 * Scrolls horizontally on narrow screens so mobile headers never wrap into 2-3 rows.
 */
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
      className={`no-scrollbar relative inline-flex max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto rounded-[10px] border border-border bg-surface-secondary p-1 ${className}`}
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
            className={`relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/40 ${
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"
            } ${active ? "text-text-primary" : "text-text-secondary hover:text-text-primary"}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-[7px] bg-surface shadow-[0_1px_2px_rgba(11,34,40,0.08),0_0_0_1px_rgba(11,34,40,0.05)]"
                transition={{ type: "spring", stiffness: 460, damping: 36 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {option.icon}
              {option.label}
              {option.count != null && (
                <span
                  className={`rounded-full px-1.5 py-px text-[10px] font-semibold tabular-nums ${
                    active ? "bg-surface-secondary text-text-primary" : "bg-surface/80 text-text-secondary"
                  }`}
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
