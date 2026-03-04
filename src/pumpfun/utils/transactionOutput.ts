import { encodeData } from './encodeData';

export async function transactionOutput(tx) {
  if (!tx || !tx.transaction) return;

  const message = tx.transaction?.message;
  const meta = tx.meta;

  const signature = encodeData(tx.signature);
  const signatures: Array<string> = [];
  if (tx?.transaction?.signatures) {
    signatures.push(...tx.transaction.signatures.map(encodeData));
  }
  const preBalance: number = parseInt(meta.preBalances[0]);
  const numRequiredSignatures: number = message?.header?.numRequiredSignatures;
  const postBalance: number = parseInt(meta.postBalances[0]);
  const accountKeys: Array<string> = message.accountKeys.map((decodedAccountKey: Uint8Array) => {
    return encodeData(decodedAccountKey);
  });
  return {
    accountKeys,
    preBalance,
    postBalance,
    signature,
    signatures,
    message,
    meta,
    numRequiredSignatures
  };
}
