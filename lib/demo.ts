// Offline demo dataset so the full flow — balance, scope window, auditor view,
// disclosure log — can be exercised without a wallet or live mainnet. All values
// are fabricated. The shape matches what the real SDK path returns.

import { randomBytes } from "./codec";
import type { ScopeRecord } from "./scope";

const DAY = 86400;
const now = Math.floor(Date.now() / 1000);

// Deterministic 32-byte "master" key for the demo so links are reproducible.
export const DEMO_MASTER_KEY = (() => {
  // not random in demo on purpose; just a stable 32-byte buffer
  const k = new Uint8Array(32);
  for (let i = 0; i < 32; i++) k[i] = (i * 37 + 11) & 0xff;
  return k;
})();

export const DEMO_OWNER = "0xDEM0LEDGERGLASS0WNER0000000000000000000000000000000000";

function dayOffset(d: number): number {
  return now - d * DAY;
}

export const DEMO_RECORDS: ScopeRecord[] = [
  { blockNumber: 800001, timestamp: dayOffset(118), side: "in", token: "strkBTC", amount: "0.4200", counterparty: "0x9f…21", note: "Deposit from exchange" },
  { blockNumber: 800412, timestamp: dayOffset(104), side: "out", token: "strkBTC", amount: "0.1000", counterparty: "0x3a…7c", note: "Private transfer" },
  { blockNumber: 800930, timestamp: dayOffset(86), side: "in", token: "strkBTC", amount: "0.2500", counterparty: "0x5b…e2", note: "Private transfer received" },
  { blockNumber: 801120, timestamp: dayOffset(71), side: "out", token: "strkBTC", amount: "0.0300", counterparty: "0x8c…14", note: "Private transfer" },
  { blockNumber: 801455, timestamp: dayOffset(55), side: "in", token: "strkBTC", amount: "1.0000", counterparty: "0x1d…9a", note: "Deposit" },
  { blockNumber: 801700, timestamp: dayOffset(40), side: "out", token: "strkBTC", amount: "0.1500", counterparty: "0x7e…33", note: "Private transfer" },
  { blockNumber: 801980, timestamp: dayOffset(25), side: "in", token: "strkBTC", amount: "0.0750", counterparty: "0x2b…6f", note: "Private transfer received" },
  { blockNumber: 802210, timestamp: dayOffset(12), side: "out", token: "strkBTC", amount: "0.2000", counterparty: "0x4f…88", note: "Private transfer" },
  { blockNumber: 802500, timestamp: dayOffset(4), side: "in", token: "strkBTC", amount: "0.0120", counterparty: "0x6a…c1", note: "Private transfer received" },
  { blockNumber: 802640, timestamp: dayOffset(1), side: "out", token: "strkBTC", amount: "0.0050", counterparty: "0x0c…d9", note: "Private transfer" },
];

export const DEMO_BALANCE = "2.0347";
