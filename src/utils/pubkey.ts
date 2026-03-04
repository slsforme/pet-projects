import { PublicKey } from '@solana/web3.js';
import { asyncLogger } from '../../config/appConfig';

export async function isAccountAddressValid(accountAddress: string) {
  try {
    const pubkey: PublicKey = new PublicKey(accountAddress);
    if (PublicKey.isOnCurve(pubkey.toBytes()) && PublicKey.isOnCurve(pubkey.toString())) {
      return true;
    } else {
      return false;
    }
  } catch (error) {
    asyncLogger.error(`Error while validating Solana Address: ${error}`);
    return false;
  }
}
