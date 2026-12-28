"use client";

import { Button, Skeleton } from "@heroui/react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { FadeIn } from "./motion";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <FadeIn className={`flex flex-col items-center justify-center px-6 py-12 text-center ${className}`}>
      <div className="mb-3.5 grid size-12 place-items-center rounded-xl border border-border bg-surface-secondary text-text-secondary">
        {icon}
      </div>
      <p className="font-heading text-[15px] font-semibold text-text-primary">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm leading-5 text-text-secondary">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </FadeIn>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <FadeIn
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-danger-fg/20 bg-danger-bg px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-danger-fg ring-1 ring-danger-fg/15">
          <AlertTriangle className="size-4" />
        </span>
        <div>
          <p className="text-sm font-semibold text-danger-fg">Data belum bisa dimuat</p>
          <p className="mt-0.5 text-xs leading-5 text-text-secondary">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onPress={onRetry} className="shrink-0">
          <RefreshCw className="size-3.5" />
          Coba lagi
        </Button>
      )}
    </FadeIn>
  );
}

export function SkeletonRows({ rows = 4, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-2/5 rounded-full" />
            <Skeleton className="h-2.5 w-4/5 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Matches a 6-column data table layout (e.g., Tickets). */
export function SkeletonTable({ rows = 5, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`divide-y divide-border/70 ${className}`}>
      <div className="hidden grid-cols-6 gap-4 bg-surface-secondary px-5 py-3 md:grid">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-2.5 w-16 rounded-full" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="grid grid-cols-2 items-center gap-4 px-5 py-4 md:grid-cols-6">
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-16 rounded-full" />
            <Skeleton className="h-2.5 w-12 rounded-full" />
          </div>
          <div className="hidden items-center gap-2.5 md:flex">
            <Skeleton className="size-8 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-24 rounded-full" />
              <Skeleton className="h-2.5 w-20 rounded-full" />
            </div>
          </div>
          <Skeleton className="hidden h-3 w-20 rounded-full md:block" />
          <Skeleton className="hidden h-5 w-14 rounded-full md:block" />
          <Skeleton className="hidden h-5 w-16 rounded-full md:block" />
          <div className="flex justify-end">
            <Skeleton className="h-8 w-20 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Matches a responsive 3-column card grid (e.g., Campaigns, Knowledge packages). */
export function SkeletonGridCards({ count = 3, className = "" }: { count?: number; className?: string }) {
  return (
    <div className={`grid gap-4 md:grid-cols-2 xl:grid-cols-3 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-[14px] border border-border bg-surface p-5 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/5 rounded-full" />
              <Skeleton className="h-3 w-4/5 rounded-full" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="mt-5 h-16 w-full rounded-xl" />
          <Skeleton className="mt-4 h-9 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

/** Matches the Inbox conversation list density. */
export function SkeletonInbox({ rows = 6, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`space-y-1 p-2 ${className}`}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-start gap-3 rounded-xl p-3">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3 w-28 rounded-full" />
              <Skeleton className="h-2.5 w-10 rounded-full" />
            </div>
            <Skeleton className="h-2.5 w-4/5 rounded-full" />
            <div className="flex gap-1.5 pt-0.5">
              <Skeleton className="h-4 w-16 rounded-full" />
              <Skeleton className="h-4 w-14 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
