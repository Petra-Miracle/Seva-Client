"use client";

import { Label, ListBox, Select } from "@heroui/react";

export type SelectItem = { id: string; label: string; description?: string };

/** Thin wrapper around HeroUI v3 Select for the common single-select case. */
export default function AppSelect({
  label,
  ariaLabel,
  items,
  value,
  onChange,
  placeholder = "Pilih…",
  isDisabled,
  className = "",
  triggerClassName = "",
  tone = "light",
}: {
  label?: string;
  ariaLabel?: string;
  items: SelectItem[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  isDisabled?: boolean;
  className?: string;
  triggerClassName?: string;
  /** "dark" for selects that sit on the ink sidebar: the list matches the surface it opens from. */
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  return (
    <Select
      aria-label={label ? undefined : ariaLabel}
      placeholder={placeholder}
      value={value || null}
      onChange={(key) => onChange(key == null ? "" : String(key))}
      isDisabled={isDisabled}
      className={className}
    >
      {label && <Label>{label}</Label>}
      <Select.Trigger className={triggerClassName}>
        {/* The chevron is absolutely positioned, so the value reserves room for it and truncates. */}
        <Select.Value className="min-w-0 truncate pr-6" />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover
        className={
          dark
            ? "w-[var(--trigger-width)] rounded-xl border border-white/10 bg-[#0e3640] shadow-[0_8px_24px_rgb(0_0_0/0.3)]"
            : "rounded-xl"
        }
      >
        <ListBox className="p-1">
          {items.map((item) => (
            <ListBox.Item
              key={item.id}
              id={item.id}
              textValue={item.label}
              className={`min-h-8 rounded-lg px-2.5 py-1.5 pr-8 ${
                dark ? "text-white/80 data-[hovered=true]:bg-white/[0.06] data-[focused=true]:bg-white/[0.06] data-[selected=true]:text-white" : ""
              }`}
            >
              <div className="flex min-w-0 flex-col">
                <span className="truncate">{item.label}</span>
                {item.description && (
                  <span className={`truncate text-xs ${dark ? "text-white/45" : "text-muted"}`}>{item.description}</span>
                )}
              </div>
              <ListBox.ItemIndicator className={dark ? "text-mint-strong" : ""} />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
