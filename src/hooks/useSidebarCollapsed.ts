"use client";

import { useSyncExternalStore } from "react";

/*
 * Desktop sidebar fold state, shared by the console and the chat simulator.
 * It lives on <html data-sidebar> so CSS (the `collapsed:` variant in globals.css) can lay out
 * the rail before React hydrates; the root layout restores it from localStorage before paint.
 */
const SIDEBAR_KEY = "seva:sidebar";
const SIDEBAR_EVENT = "seva:sidebar-change";

function subscribe(onChange: () => void) {
  window.addEventListener(SIDEBAR_EVENT, onChange);
  return () => window.removeEventListener(SIDEBAR_EVENT, onChange);
}

function read() {
  return document.documentElement.dataset.sidebar === "collapsed";
}

export function setSidebarCollapsed(next: boolean) {
  if (next) document.documentElement.dataset.sidebar = "collapsed";
  else delete document.documentElement.dataset.sidebar;
  try {
    localStorage.setItem(SIDEBAR_KEY, next ? "collapsed" : "expanded");
  } catch {}
  window.dispatchEvent(new Event(SIDEBAR_EVENT));
}

export function useSidebarCollapsed() {
  return useSyncExternalStore(subscribe, read, () => false);
}
