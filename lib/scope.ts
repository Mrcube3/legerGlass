// ============================================================
// Scoped-disclosure core.
//
// STRK20's native compliance model gives an auditing entity ONE key that
// decrypts a user's ENTIRE history. Ledger Glass adds a *scoped* layer on top:
//
//   1. The owner decrypts their OWN notes client-side via the Privacy SDK.
//   2. They pick a date window [start, end].
//   3. They derive a sub-key  sk = HKDF(masterViewingKey, "scope:start:end").
//   4. They re-encrypt ONLY the windowed records to `sk`.
//   5. The shareable link carries `sk` + the encrypted windowed payload.
//
// Consequences (the whole point):
//   - The master viewing key never leaves the owner's device.
//   - The link holder can ONLY decrypt the windowed payload — there is nothing
//     else in it, so "seeing outside the scope" is structurally impossible.
//   - `sk` is useless for anything but this payload, so a leaked link leaks at
//     most the authorized window.
// ============================================================

import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha256.js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { utf8, fromUtf8, toHex, b64urlEncode, b64urlDecode, randomBytes } from "./codec";
import { LINK_PREFIX } from "./constants";

export type ScopeSide = "in" | "out";

export interface ScopeRecord {
  blockNumber: number;
  timestamp: number; // unix seconds
  side: ScopeSide;
  token: string; // symbol or contract address
  amount: string; // human-readable, already formatted
  counterparty: string; // address or "unknown"
  note: string; // short human description
}

export interface ScopeLink {
  v: 1;
  owner: string;
  scopeStart: number; // unix seconds
  scopeEnd: number; // unix seconds
  scopeKey: string; // b64url(32-byte derived sub-key)
  nonce: string; // b64url(24-byte XChaCha20 nonce)
  payload: string; // b64url(ciphertext)
  payloadHash: string; // hex(sha256(ciphertext)) — recorded on-chain for integrity
}

const HKDF_SALT = utf8("ledger-glass-v1");

export function deriveScopeKey(masterKey: Uint8Array, start: number, end: number): Uint8Array {
  return hkdf(sha256, masterKey, HKDF_SALT, utf8(`scope:${start}:${end}`), 32);
}

export interface BuildScopeParams {
  masterKey: Uint8Array;
  owner: string;
  start: number; // unix seconds
  end: number; // unix seconds
  records: ScopeRecord[];
}

export function buildScopeLink(p: BuildScopeParams): ScopeLink {
  if (p.end <= p.start) throw new Error("Scope end must be after scope start");
  const sk = deriveScopeKey(p.masterKey, p.start, p.end);
  const nonce = randomBytes(24);
  const plaintext = utf8(JSON.stringify(p.records));
  const ct = xchacha20poly1305(sk, nonce).encrypt(plaintext);
  const payload = b64urlEncode(ct);
  return {
    v: 1,
    owner: p.owner,
    scopeStart: p.start,
    scopeEnd: p.end,
    scopeKey: b64urlEncode(sk),
    nonce: b64urlEncode(nonce),
    payload,
    payloadHash: toHex(sha256(ct)),
  };
}

export function encodeLink(link: ScopeLink): string {
  return LINK_PREFIX + b64urlEncode(utf8(JSON.stringify(link)));
}

export function decodeLink(code: string): ScopeLink {
  const raw = code.trim();
  const body = raw.startsWith(LINK_PREFIX) ? raw.slice(LINK_PREFIX.length) : raw;
  let obj: any;
  try {
    obj = JSON.parse(fromUtf8(b64urlDecode(body)));
  } catch {
    throw new Error("This doesn't look like a Ledger Glass scope link.");
  }
  if (obj?.v !== 1) throw new Error("Unsupported scope link version.");
  if (!obj.scopeKey || !obj.payload || !obj.nonce) {
    throw new Error("Scope link is missing required fields.");
  }
  return obj as ScopeLink;
}

export function payloadHashOf(link: ScopeLink): string {
  return toHex(sha256(b64urlDecode(link.payload)));
}

// Decrypt the windowed records. Throws if the payload was tampered with
// (the AEAD tag fails) or if the embedded hash doesn't match.
export function openScope(link: ScopeLink): ScopeRecord[] {
  const sk = b64urlDecode(link.scopeKey);
  const nonce = b64urlDecode(link.nonce);
  const ct = b64urlDecode(link.payload);
  let pt: Uint8Array;
  try {
    pt = xchacha20poly1305(sk, nonce).decrypt(ct);
  } catch {
    throw new Error("Could not decrypt this scope — the key or payload is wrong.");
  }
  if (payloadHashOf(link) !== link.payloadHash) {
    throw new Error("Payload integrity check failed — data may have been altered.");
  }
  return JSON.parse(fromUtf8(pt)) as ScopeRecord[];
}

export type ScopeStatus = "valid" | "expired" | "future" | "empty";

export function scopeStatus(link: ScopeLink, now = Math.floor(Date.now() / 1000)): ScopeStatus {
  if (link.scopeEnd < now) return "expired";
  if (link.scopeStart > now) return "future";
  return "valid";
}
