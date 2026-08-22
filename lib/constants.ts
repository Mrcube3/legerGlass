// Network + SDK configuration, read from environment. Everything is config-driven
// so the same build runs against mainnet, a devnet, or the offline demo.

export const CONFIG = {
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL ?? "https://rpc.starknet.lava.build",
  // Mainnet STRK20 privacy pool (docs.starknet.io). Override for test/devnet.
  poolAddress:
    process.env.NEXT_PUBLIC_POOL_ADDRESS ??
    "0x040337b1af3c663e86e333bab5a4b28da8d4652a15a69beee2b677776ffe812a",
  // Optional explicit chain id (e.g. SN_MAIN). Falls back to RPC-derived.
  chainId: process.env.NEXT_PUBLIC_CHAIN_ID ?? "",
  discoveryUrl: process.env.NEXT_PUBLIC_DISCOVERY_URL ?? "",
  proverUrl: process.env.NEXT_PUBLIC_PROVER_URL ?? "",
  logContract: process.env.NEXT_PUBLIC_LOG_CONTRACT ?? "",
  demo: process.env.NEXT_PUBLIC_DEMO === "1",
};

// Link schema version prefix. Bump when the ScopeLink shape changes.
export const LINK_PREFIX = "lg1:";
