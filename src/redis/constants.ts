/* Included Constants for Redis Module */
export const KEY_ACCOUNT_CACHE_TTL = 300; // Time for Redis to Cache Token & Wallet Data

// Includes All Base Solana Programs for filtering data appended to Redis Cache
export const SYSTEM_PROGRAMS: ReadonlySet<string> = new Set([
  '11111111111111111111111111111111', // System Program
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', // Token Program
  'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL', // Associated Token Account
  'Stake11111111111111111111111111111111111111', // Stake Program
  'Vote111111111111111111111111111111111111111', // Vote Program
  'ComputeBudget111111111111111111111111111111', // Compute Budget Program
  'Config1111111111111111111111111111111111111', // Config Program
  'AddressLookupTab1e1111111111111111111111111', // Address Lookup Table
  'BPFLoaderUpgradeab1e11111111111111111111111', // BPF Loader
  'Ed25519SigVerify111111111111111111111111111', // Ed25519 Program
] as const);
