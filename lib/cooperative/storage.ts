"use client";

// Shared reactive localStorage persistence layer for Cooperative Connect (CH-08).
// Both User and Vendor dashboards read/write the SAME state so updates reflect instantaneously.
// Later, swap readState()/writeState() inside services.ts with Supabase queries.

import { createSeedState } from "./mockData";
import type { CoopSession, CoopStoreState } from "./types";

const STORE_KEY = "coop_connect_store_v1";
const SESSION_KEY = "coop_connect_session_v1";
export const COOP_UPDATE_EVENT = "coop:store-updated";

export function readCoopState(): CoopStoreState {
  if (typeof window === "undefined") return createSeedState();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) {
      const seed = createSeedState();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as CoopStoreState;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.vendors)) {
      throw new Error("Invalid store shape");
    }
    return parsed;
  } catch {
    const seed = createSeedState();
    window.localStorage.setItem(STORE_KEY, JSON.stringify(seed));
    return seed;
  }
}

export function writeCoopState(next: CoopStoreState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(COOP_UPDATE_EVENT));
}

export function mutateCoopState<T>(fn: (draft: CoopStoreState) => T): T {
  const current = readCoopState();
  const result = fn(current);
  writeCoopState(current);
  return result;
}

export function readCoopSession(): CoopSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(SESSION_KEY) ||
      window.sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as CoopSession) : null;
  } catch {
    return null;
  }
}

export function writeCoopSession(session: CoopSession | null): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
  window.sessionStorage.removeItem(SESSION_KEY);
  if (session) {
    const target = session.rememberMe ? window.localStorage : window.sessionStorage;
    target.setItem(SESSION_KEY, JSON.stringify(session));
  }
  window.dispatchEvent(new CustomEvent(COOP_UPDATE_EVENT));
}

export function subscribeCoopStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onUpdate = () => callback();
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORE_KEY || e.key === SESSION_KEY) callback();
  };
  window.addEventListener(COOP_UPDATE_EVENT, onUpdate);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(COOP_UPDATE_EVENT, onUpdate);
    window.removeEventListener("storage", onStorage);
  };
}

export function resetCoopDemoData(): void {
  if (typeof window === "undefined") return;
  writeCoopState(createSeedState());
}
