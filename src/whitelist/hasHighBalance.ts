import { TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { Connection, GetProgramAccountsFilter, PublicKey } from '@solana/web3.js';
import { promises as fs } from 'fs';
import path from 'path';
import { setTimeout } from 'timers/promises';
import { asyncLogger } from '../../config/appConfig';
import { backupRpcUrl, rpcUrl } from '../../config/variablesConfig';

/**
 * SOLANA STABLECOIN ADDRESSES
 * Predefined list of stablecoin mint addresses that should be treated as 1:1 USD pegged assets
 */
const SOLANA_STABLECOIN_ADRESSES: string[] = [
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  '7dHbWXmci3dT8UFYWYZweBLXgycu7Y3iL6trKn1Y7ARj', // UXD
  'DUSTawucrTsGU8hcqRdHDCbuYhCPADMLM2VcCb8VnFnQ', // DUST
  'EPeUFDgHRxs9xxEPVaL6kfGQvCon7jmAWKVUHuux1Tpz', // USDCpo
  'A9mUU4qviSctJVPJdBJWkb28deg915LYJKrzQ19ji3FM', // USDCet
  '8Yv9Jz4z7BUHP68dz8E8m3tMe6NKgpMUKn8KVqrPA6Fr', // USDTet
  'USDrbBQwQbQ2oWHUPfA8QBHcyVxKUq1xHyXXgJc2GvZ', // USDr
  'EjmyN6qEC1Tf1JxiG1ae7UTJhUxSwk1TCWNWqxWV4J6o', // DAI
  '5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm', // USDR
  '9Y1vPaAsMz8X65DebMMnmBjbMo8i4jh4mcgiggZUUS3M', // PAI
  'FACTQhZBfRzC7A76antnpAoZtiwYmUfdAN8wz7e8rxC5', // FACT
  '31GpPxe1SW8pn7GXimM5buNqcfD6yBJyLaUUBmTrfT9Q', // PYTH
  '8bqjz8DeSuim1sEAsQatjJN4zseyxSPdhHQcuuhL8PCK', // USDCbs
  'Ea5SjE2Y6yvCeW5dYTn7PYMuW5ikXkvbGdcmSnXeaLjS', // USDT
  'CWE8jPTUYhdCTZYWPTe1o5DFqfdjzWKc9WKz6rSjQUdG', // SOLet-USDC
  '83LGLCm7QKpYZbX8q4W2kYWbtt8NJBwbVwEepzkVnJ9y', // HAY
  'Grk6b4UMRWkgyq4Y6S1BnNRF4hRgtnMFp7Sorkv6Ez4u', // IST
  'EU9aLffrTckFCs16da6CpzRmzxEHkKfUxHcEXZBHc3e3', // EURC
  '4xTGJWAjgVYUSw7AMRGi5sidGQqKuNn8jpZBjJ3qd3CM', // CUSD
  '6nuaX3ogrr2CaoAPjtaKHAoBNWok32BMcRozw3i55QTn', // USDCag
  '88881Hu2jGMfCs9tMu5Rr7Ah7WBNBuXqde4nR5ZmKYYy', // USDC
  '5RpUwQ8wtdPCZHhu6MERp2RGrpobsbZ6MH5dDHkUjs2', // USDC
];

/**
 * COIN_ADDRESSES
 * Map of volatile asset addresses to their current USD prices (null indicates price needs to be fetched)
 */
const COIN_ADDRESSES = new Map<string, number | null>([
  ['JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', null], // JUP
  ['4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', null], // RAY
]);

// RPC Configuration
const RPC_ENDPOINTS = [rpcUrl, backupRpcUrl];
let currentRpcIndex = 0;
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;
const CACHE_TTL_MS = 300000; // 5 minutes

// Initialize connections with failover support
const connections = RPC_ENDPOINTS.map(
  (url) =>
    new Connection(url, {
      commitment: 'confirmed',
      disableRetryOnRateLimit: false,
      confirmTransactionInitialTimeout: 30000,
    }),
);

// File paths and cache configuration
const pricesFilePath = path.join(__dirname, '../data/tokenPrices.json');

/**
 * PriceCache Type
 * Defines structure for cached price data with timestamp validation
 */
type PriceCache = {
  timestamp: number;
  data: {
    JUP: number;
    RAY: number;
    SOL: number;
    [key: string]: number;
  };
};

// Global price cache instance
let priceCache: PriceCache = {
  timestamp: 0,
  data: { JUP: 0.5, RAY: 1.7, SOL: 130 },
};

/**
 * Refreshes price cache from external file
 * @throws Error if file read fails or data validation fails
 */
async function refreshPriceCache(): Promise<void> {
  try {
    const fileData = await fs.readFile(pricesFilePath, 'utf8');
    const newData = JSON.parse(fileData);

    if (
      typeof newData.JUP === 'number' &&
      typeof newData.RAY === 'number' &&
      typeof newData.SOL === 'number'
    ) {
      priceCache = {
        timestamp: Date.now(),
        data: newData,
      };
      asyncLogger.info('Price cache updated successfully');
    } else {
      throw new Error('Invalid price data format');
    }
  } catch (error) {
    asyncLogger.error(`Failed to refresh price cache: ${error}`);
    priceCache.timestamp = Date.now();
    asyncLogger.info('Using previous cached prices');
  }
}

/**
 * Retry wrapper with exponential backoff
 * @param fn - Function to execute with retries
 * @param operationName - Name for logging purposes
 */
async function withRetry<T>(fn: () => Promise<T>, operationName: string): Promise<T> {
  let attempt = 0;
  let lastError: any;

  while (attempt < MAX_RETRIES) {
    try {
      const result = await fn();
      return result;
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
 * Gets active RPC connection with failover support
 */
function getActiveConnection(): Connection {
  return connections[currentRpcIndex];
}

/**
 * Fetches SOL balance with conversion to decimal format
 * @param publicKey - User's wallet address
 */
async function getSolBalance(publicKey: PublicKey): Promise<number> {
  try {
    const balance = await withRetry(
      () => getActiveConnection().getBalance(publicKey, 'confirmed'),
      'getSolBalance',
    );
    return balance / 1_000_000_000;
  } catch (error) {
    asyncLogger.error(`Failed to get SOL balance: ${error}`);
    return 0;
  }
}

/**
 * Fetches token accounts with proper filtering
 * @param ownerAddress - User's wallet address
 */
async function getTokenAccounts(ownerAddress: string): Promise<any[]> {
  try {
    const filters: GetProgramAccountsFilter[] = [
      { dataSize: 165 },
      {
        memcmp: {
          offset: 32,
          bytes: ownerAddress,
        },
      },
    ];

    return await withRetry(
      () => getActiveConnection().getParsedProgramAccounts(TOKEN_PROGRAM_ID, { filters }),
      'getTokenAccounts',
    );
  } catch (error) {
    asyncLogger.error(`Failed to get token accounts: ${error}`);
    return [];
  }
}

/**
 * Main export: Calculates total USD value of all assets
 * @param ownerAccountAddress - User's base58 wallet address
 * @returns Boolean indicating if total value meets $100k threshold
 */
export async function hasHighBalance(ownerAccountAddress: string): Promise<boolean> {
  try {
    // Cache management
    if (Date.now() - priceCache.timestamp > CACHE_TTL_MS) {
      await refreshPriceCache();
    }

    // Destructure cached prices
    const { JUP, RAY, SOL } = priceCache.data;
    const solPrice = SOL;

    // Update coin prices map
    COIN_ADDRESSES.set('JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', JUP);
    COIN_ADDRESSES.set('4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', RAY);

    // Parallel fetching of token accounts and SOL balance
    const [accounts, solBalance] = await Promise.all([
      getTokenAccounts(ownerAccountAddress),
      getSolBalance(new PublicKey(ownerAccountAddress)),
    ]);

    // Calculate total token value
    const totalTokenBalance = accounts.reduce((sum, account) => {
      const parsedInfo = (account.account.data as any).parsed.info;
      const mintAddress = parsedInfo.mint;
      const balance = parsedInfo.tokenAmount.uiAmount;

      // Handle stablecoins as 1:1 USD
      if (SOLANA_STABLECOIN_ADRESSES.includes(mintAddress)) {
        return sum + balance;
      }

      // Handle priced volatile assets
      const coinValue = COIN_ADDRESSES.get(mintAddress);
      return sum + (coinValue ? balance * coinValue : 0);
    }, 0);

    // Calculate total portfolio value
    const solToUsd = solBalance * solPrice;
    const totalValue = totalTokenBalance + solToUsd;

    asyncLogger.debug(`Total assets value: ${totalValue} USD`);
    return totalValue >= 100_000;
  } catch (error) {
    asyncLogger.error(`Critical error in hasHighBalance: ${error}`);
    return false;
  }
}


async function test() {
  console.log(await hasHighBalance("AxiomRYAid8ZDhS1bJUAzEaNSr69aTWB9ATfdDLfUbnc"));

}

test();