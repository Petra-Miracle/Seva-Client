"use client";

import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";

const STORAGE_KEY = "seva:sidebarOpen";

interface SidebarContextValue {
  open: boolean;
  setOpen: (value: boolean) => void;
  toggle: () => void;
}

const SidebarCtx = createContext<SidebarContextValue>({
  open: true,
  setOpen: () => {},
  toggle: () => {},
});

const listeners = new Map<string, Set<() => void>>();

function subscribe(storageKey: string, callback: () => void) {
  let set = listeners.get(storageKey);
  if (!set) {
    set = new Set();
    listeners.set(storageKey, set);
  }
  set.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    set?.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function readOpen(storageKey: string): boolean {
  try {
    return window.localStorage.getItem(storageKey) !== "0";
  } catch {
    return true;
  }
}

function writeOpen(storageKey: string, value: boolean) {
  try {
    window.localStorage.setItem(storageKey, value ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
  listeners.get(storageKey)?.forEach((cb) => cb());
}

/**
 * Shared desktop sidebar collapse state backed by localStorage via useSyncExternalStore.
 * Server snapshot always returns `true` to prevent hydration mismatch.
 */
export function SidebarProvider({ children, storageKey = STORAGE_KEY }: { children: ReactNode; storageKey?: string }) {
  const open = useSyncExternalStore(
    useCallback((cb) => subscribe(storageKey, cb), [storageKey]),
    () => readOpen(storageKey),
    () => true,
  );

  const setOpen = useCallback((value: boolean) => writeOpen(storageKey, value), [storageKey]);
  const toggle = useCallback(() => writeOpen(storageKey, !readOpen(storageKey)), [storageKey]);

  return <SidebarCtx.Provider value={{ open, setOpen, toggle }}>{children}</SidebarCtx.Provider>;
}

export function useSidebar() {
  return useContext(SidebarCtx);
}
