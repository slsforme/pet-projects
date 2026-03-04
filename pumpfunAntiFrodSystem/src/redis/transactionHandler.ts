import { redis } from '../../config/appConfig';
import { KEY_ACCOUNT_CACHE_TTL, SYSTEM_PROGRAMS } from './constants';

export async function addToWallets(mintKey: string, walletAddress: string) {
  if (SYSTEM_PROGRAMS.has(walletAddress)) return;
  
  await redis
    .multi()
    .sadd(mintKey, walletAddress)
    .set(`wallet:${walletAddress}:mint`, mintKey)
    .exec();
}

export async function removeWalletFromMint(mintKey: string, walletAddress: string) {
  await redis
    .multi()
    .srem(mintKey, walletAddress)
    .del(`wallet:${walletAddress}:mint`)
    .exec();
}

export async function findMatchInTransaction(
  walletAddresses: string[],
): Promise<[string[], string, string | null]> {
  const BATCH_SIZE = 5000;
  const uniqueWallets = [...new Set(walletAddresses)];
  
  let cursor = '0';
  do {
    const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', '*', 'COUNT', BATCH_SIZE);
    cursor = nextCursor;
    
    if (keys.length === 0) continue;
    
    const pipeline = redis.pipeline();
    keys.forEach(key => pipeline.type(key));
    const keyTypes = await pipeline.exec();
    const setKeys = keys.filter((_, i) => keyTypes[i][1] === 'set');
    
    if (setKeys.length === 0) continue;
    
    for (let i = 0; i < setKeys.length; i += 100) {
      const keyBatch = setKeys.slice(i, i + 100);
      const pipeline = redis.pipeline();
      
      const checkMatrix: Array<[string, string]> = [];
      
      keyBatch.forEach(key => {
        uniqueWallets.forEach(wallet => {
          pipeline.sismember(key, wallet);
          checkMatrix.push([key, wallet]);
        });
      });
      
      if (checkMatrix.length === 0) continue;
      
      const results = await pipeline.exec();
      const foundIndex = results.findIndex(([err, res]) => !err && res === 1);
      
      if (foundIndex > -1) {
        const [foundKey, foundWallet] = checkMatrix[foundIndex];
        const [firstValue] = await redis.srandmember(foundKey, 1);
        return [[foundWallet], firstValue || '', foundKey];
      }
    }
  } while (cursor !== '0');
  
  return [[], '', null];
}

export async function getKeyAccount(mintAddress: string): Promise<string | null> {
  const cacheKey = `cache:keyacc:${mintAddress}`;
  
  const [cacheResult, memberResult] = await redis
    .multi()
    .get(cacheKey)
    .srandmember(mintAddress, 1)
    .exec();
  
  const [cacheErr, cached] = cacheResult;
  if (!cacheErr && cached) return String(cached);
  
  const [memberErr, firstWalletArray] = memberResult;
  const firstWallet = !memberErr && Array.isArray(firstWalletArray) && firstWalletArray.length > 0 
    ? String(firstWalletArray[0]) 
    : '';
  
  if (firstWallet) {
    await redis.setex(cacheKey, KEY_ACCOUNT_CACHE_TTL, firstWallet);
  } else {
    await redis.setex(cacheKey, Math.min(KEY_ACCOUNT_CACHE_TTL, 60), '');
  }
  
  return firstWallet || null;
}

