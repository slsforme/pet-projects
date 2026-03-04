import bs58 from 'bs58';

export function encodeBuffer(data): string {
  const output = bs58.encode(Buffer.from(data, 'base64'));
  return output;
}

export async function encodeSignature(signature: Uint8Array): Promise<string> {
  return bs58.encode(Buffer.from(signature));
}

export async function encodeAccountKeys(accountKeys: Array<Uint8Array>): Promise<Array<string>> {
  const encodedAccountKeys: Array<string> = [];
  for (const accountKey of accountKeys) {
    const encodedAccountKey: string = encodeBuffer(accountKey);
    encodedAccountKeys.push(encodedAccountKey);
  }

  return encodedAccountKeys;
}
