"use client";

import { useSyncExternalStore } from "react";
import { DateField, Label } from "@heroui/react";
import { I18nProvider } from "react-aria-components";
import { parseDateTime, type CalendarDateTime } from "@internationalized/date";

/**
 * Date and time input in Indonesian order (dd/mm/yyyy 24h), whatever the browser locale is.
 * The native datetime-local input follows the browser UI language, so an English Chrome showed
 * "mm/dd/yyyy --:-- --" in the middle of an Indonesian form.
 *
 * Value stays a local "YYYY-MM-DDTHH:mm" string (or "") so callers keep `new Date(value)`.
 *
 * The field reads today's date for its placeholder, so it renders only in the browser: under
 * Cache Components reading the clock while prerendering fails the build (see DECISIONS.md, outages).
 */
const noopSubscribe = () => () => {};
const useInBrowser = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

export default function DateTimeField({
  label,
  value,
  onChange,
  labelExtra,
  description,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  labelExtra?: React.ReactNode;
  description?: string;
}) {
  let parsed: CalendarDateTime | null = null;
  try {
    parsed = value ? parseDateTime(value) : null;
  } catch {
    parsed = null;
  }

  const inBrowser = useInBrowser();
  if (!inBrowser) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium">{label}</span>
          {labelExtra}
        </div>
        <div className="h-10 rounded-xl border border-border bg-surface" aria-hidden="true" />
        {description && <p className="text-xs text-text-secondary">{description}</p>}
      </div>
    );
  }

  return (
    <I18nProvider locale="id-ID">
      <DateField
        value={parsed}
        onChange={(next) => onChange(next ? next.toString().slice(0, 16) : "")}
        granularity="minute"
        hourCycle={24}
        className="flex flex-col gap-1"
      >
        <div className="flex items-baseline justify-between gap-2">
          <Label>{label}</Label>
          {labelExtra}
        </div>
        <DateField.Group fullWidth>
          <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
        </DateField.Group>
        {description && <p className="text-xs text-text-secondary">{description}</p>}
      </DateField>
    </I18nProvider>
  );
}
