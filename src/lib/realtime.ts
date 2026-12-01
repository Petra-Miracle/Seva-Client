"use client";

import { useEffect, useRef, useState } from "react";
import Pusher from "pusher-js";

/**
 * Pusher client (public key only). Pages still poll as a fallback; realtime just makes updates instant.
 * Without NEXT_PUBLIC_PUSHER_KEY the app keeps working on polling alone.
 */
let client: Pusher | null | undefined;

function getPusher(): Pusher | null {
  if (typeof window === "undefined") return null;
  if (client !== undefined) return client;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  client = key && cluster ? new Pusher(key, { cluster }) : null;
  return client;
}

export type RealtimeStatus = "disabled" | "connecting" | "connected" | "failed";

function toStatus(state: string): RealtimeStatus {
  if (state === "connected") return "connected";
  if (state === "unavailable" || state === "failed" || state === "disconnected") return "failed";
  return "connecting";
}

/** Live connection state for the status indicator. */
export function useRealtimeStatus(): RealtimeStatus {
  const [status, setStatus] = useState<RealtimeStatus>(() => {
    const p = getPusher();
    return p ? toStatus(p.connection.state) : "disabled";
  });
  useEffect(() => {
    const p = getPusher();
    if (!p) return;
    const onChange = ({ current }: { current: string }) => setStatus(toStatus(current));
    p.connection.bind("state_change", onChange);
    return () => {
      p.connection.unbind("state_change", onChange);
    };
  }, []);
  return status;
}

/** Several components may listen to one channel; unsubscribe only when the last one leaves. */
const listeners = new Map<string, number>();

/** Calls `handler` whenever one of `events` arrives on `channel` (null = not subscribed). */
export function useChannelEvents(channel: string | null, events: string[], handler: (event: string, data: unknown) => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  const eventKey = events.join("|");
  useEffect(() => {
    const p = getPusher();
    if (!p || !channel) return;
    listeners.set(channel, (listeners.get(channel) ?? 0) + 1);
    const ch = p.channel(channel) ?? p.subscribe(channel);
    const bound = eventKey.split("|").map((event) => {
      const fn = (data: unknown) => latest.current(event, data);
      ch.bind(event, fn);
      return [event, fn] as const;
    });
    return () => {
      bound.forEach(([event, fn]) => ch.unbind(event, fn));
      const left = (listeners.get(channel) ?? 1) - 1;
      if (left > 0) listeners.set(channel, left);
      else {
        listeners.delete(channel);
        p.unsubscribe(channel);
      }
    };
  }, [channel, eventKey]);
}
