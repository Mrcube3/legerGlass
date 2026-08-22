// Ambient shim so the app typechecks and builds before the GitHub-Packages-only
// `@starkware-libs/starknet-privacy-sdk` is installed. Once the package is
// present, its own type declarations (if any) take over; until then every import
// from it is treated as `any`, which is exactly what the dynamic import in
// lib/privacy.ts expects.
declare module "@starkware-libs/starknet-privacy-sdk";
