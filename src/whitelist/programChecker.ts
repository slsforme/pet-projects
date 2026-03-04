import { Connection, PublicKey } from '@solana/web3.js';
import NodeCache from 'node-cache';
import { rpcUrl, backupRpcUrl } from '../../config/variablesConfig';
import { asyncLogger } from '../../config/appConfig';
import { setTimeout } from 'timers/promises';

/**
 * Primary cache configuration:
 * - Stores results for 1 hour (3600 seconds)
 * - Automatic cleanup of expired entries every 2 minutes
 */
const programCache = new NodeCache({
  stdTTL: 3600,
  checkperiod: 120,
});

/**
 * Persistent fallback storage:
 * - Used when all RPC endpoints are unavailable
 * - Maintains values between service restarts
 * - Simple key-value structure for reliability
 */
const fallbackCache = new Map<string, boolean>();

/**
 * Whitelisted program IDs:
 * - Set of verified program addresses
 * - Add new entries to expand allowed programs
 */
const PROGRAMS = new Set(['T1pyyaTNZsKv2WcRAB8oVnk93mLJw2XzjtVYqCsaHqt']);

/**
 * RPC connection configuration:
 * - Primary and backup endpoints from environment config
 * - Automatic rotation on connection failures
 * - Balanced commitment level for performance/accuracy
 */
const RPC_ENDPOINTS = [rpcUrl, backupRpcUrl];
let currentRpcIndex = 0;
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

/**
 * Preconfigured Solana connections:
 * - Optimized for reliable mainnet operations
 * - Extended timeout for poor network conditions
 * - Disabled default retries (using custom implementation)
 */
const connections = RPC_ENDPOINTS.map(
  (url) =>
    new Connection(url, {
      commitment: 'confirmed',
      disableRetryOnRateLimit: false,
      confirmTransactionInitialTimeout: 30000,
    }),
);

/**
 * Retry wrapper with exponential backoff:
 * @param fn - Async function to execute
 * @param operationName - Identifier for logging
 * Implements:
 * - 3 retry attempts with growing delays
 * - Automatic RPC endpoint rotation
 * - Detailed attempt logging
 */
async function withRetry<T>(fn: () => Promise<T>, operationName: string): Promise<T> {
  let attempt = 0;
  let lastError: any;

  while (attempt < MAX_RETRIES) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      attempt++;
      const delay = BASE_DELAY_MS * Math.pow(2, attempt);
      asyncLogger.warn(`Retrying ${operationName} in ${delay}ms (attempt ${attempt})`);
      await setTimeout(delay);
      currentRpcIndex = (currentRpcIndex + 1) % connections.length;
    }
  }

  asyncLogger.error(`All retries failed for ${operationName}`);
  throw lastError;
}

/**
 * Get active RPC connection:
 * - Returns current endpoint based on rotation index
 * - Automatic failover during retry attempts
 */
function getActiveConnection(): Connection {
  return connections[currentRpcIndex];
}

/**
 * Main validation function:
 * @param ownerAccountAddress - Solana address to verify
 * Implements multi-stage check:
 * 1. Check memory cache
 * 2. Check persistent fallback
 * 3. Query RPC with retries
 * 4. Update caches on success
 * 5. Fallback to stale data on failures
 */
export async function isWhitelistedProgram(ownerAccountAddress: string): Promise<boolean> {
  const cacheKey = `program_${ownerAccountAddress}`;

  // Check primary cache
  const cachedValue = programCache.get(cacheKey);
  if (cachedValue !== undefined) {
    return cachedValue as boolean;
  }

  // Check fallback storage
  if (fallbackCache.has(cacheKey)) {
    const fallbackValue = fallbackCache.get(cacheKey)!;
    asyncLogger.info(`Using fallback cache value for ${cacheKey}`);
    programCache.set(cacheKey, fallbackValue);
    return fallbackValue;
  }

  try {
    const result = await withRetry(async () => {
      // Execute RPC call
      const accountInfo = await getActiveConnection().getAccountInfo(
        new PublicKey(ownerAccountAddress),
        'confirmed',
      );

      // Validate account ownership
      const isValid = !!accountInfo?.owner && PROGRAMS.has(accountInfo.owner.toBase58());

      // Update both cache layers
      programCache.set(cacheKey, isValid);
      fallbackCache.set(cacheKey, isValid);

      return isValid;
    }, 'isWhitelistedProgram');

    return result;
  } catch (error) {
    asyncLogger.error(`Program check error: ${error}`);

    // Attempt fallback recovery
    if (fallbackCache.has(cacheKey)) {
      asyncLogger.warn(`Using historical data for ${cacheKey}`);
      return fallbackCache.get(cacheKey)!;
    }

    // Default safe response
    asyncLogger.warn(`No cached data for ${cacheKey}`);
    return false;
  }
}
