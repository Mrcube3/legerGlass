#!/usr/bin/env bash
set -euo pipefail

# Deploy the Ledger Glass disclosure-log contract to Starknet mainnet.
# Prereqs:
#   - scarb (Cairo toolchain)
#   - sncast (starknet-foundry) with a configured, FUNDED mainnet account
#   - env: STARKNET_ACCOUNT (name), RPC_URL (optional)
#
# After deploy, copy the printed contract address into NEXT_PUBLIC_LOG_CONTRACT.

RPC_URL="${RPC_URL:-https://rpc.starknet.lava.build}"
ACCOUNT="${STARKNET_ACCOUNT:-my-mainnet-account}"
CONTRACT_JSON="contracts/target/dev/ledger_glass_disclosure_log.contract_class.json"

echo "== Building Cairo contract =="
( cd contracts && scarb build )

echo "== Declaring class =="
OUT=$(sncast --account "$ACCOUNT" --rpc-url "$RPC_URL" declare --contract "$CONTRACT_JSON" --max-fee 0x10000000000000 2>&1) || { echo "$OUT"; exit 1; }
echo "$OUT"
CLASS_HASH=$(echo "$OUT" | grep -i "class hash" | awk '{print $NF}')

echo "== Deploying instance =="
sncast --account "$ACCOUNT" --rpc-url "$RPC_URL" deploy --class-hash "$CLASS_HASH" --constructor-calldata "0"

echo ""
echo "Set NEXT_PUBLIC_LOG_CONTRACT to the contract address printed above."
