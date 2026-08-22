const NOT_INSTALLED =
  "The STRK20 Privacy SDK (@starkware-libs/starknet-privacy-sdk) is not installed. " +
  "It is distributed via GitHub Packages (not public npm). To enable live mainnet reads:\n" +
  "  1. Set GITHUB_TOKEN to a token with `read:packages`\n" +
  "  2. npm install @starkware-libs/starknet-privacy-sdk\n" +
  "(The repo .npmrc already points the @starkware-libs scope at npm.pkg.github.com. " +
  "Until then, only demo mode (NEXT_PUBLIC_DEMO=1) works.)";

// Fallback used only when the real SDK is not installed, so the app still
// builds and runs in demo mode. Live mode will surface NOT_INSTALLED.
export class IndexerDiscoveryProvider {
  constructor() {
    throw new Error(NOT_INSTALLED);
  }
}
export class ContractDiscoveryProvider {
  constructor() {
    throw new Error(NOT_INSTALLED);
  }
}
export class ProvingServiceProofProvider {
  constructor() {
    throw new Error(NOT_INSTALLED);
  }
}
export function createPrivateTransfers() {
  throw new Error(NOT_INSTALLED);
}
export default {
  IndexerDiscoveryProvider,
  ContractDiscoveryProvider,
  ProvingServiceProofProvider,
  createPrivateTransfers,
};
