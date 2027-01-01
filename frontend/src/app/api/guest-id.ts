import { DOCUMENT, Injectable, inject } from '@angular/core';
import { isGuestId, type GuestId } from './contract';

export const GUEST_ID_STORAGE_KEY = 'meowmeta.guestId.v1';

function safeGet(storage: Storage | null, key: string): string | null {
  if (storage === null) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: Storage | null, key: string, value: string): void {
  if (storage === null) return;
  try {
    storage.setItem(key, value);
  } catch {
    return;
  }
}

function fallbackUuid(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function createUuid(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : fallbackUuid();
}

export function resolveGuestId(
  storage: Storage | null,
  generate: () => string = createUuid,
): GuestId {
  const stored = safeGet(storage, GUEST_ID_STORAGE_KEY);
  if (stored !== null && isGuestId(stored)) {
    return stored;
  }
  const fresh = generate();
  if (!isGuestId(fresh)) {
    throw new Error(`generated guest id is not a UUID: ${fresh}`);
  }
  safeSet(storage, GUEST_ID_STORAGE_KEY, fresh);
  return fresh;
}

function storageOf(document: Document): Storage | null {
  try {
    return document.defaultView?.localStorage ?? null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class GuestIdStore {
  private readonly storage = storageOf(inject(DOCUMENT));
  private cached: GuestId | undefined;

  id(): GuestId {
    this.cached ??= resolveGuestId(this.storage);
    return this.cached;
  }
}
