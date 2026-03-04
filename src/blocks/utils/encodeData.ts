import base58 from 'bs58';

export function encodeData(data) {
  const output = base58.encode(Buffer.from(data, 'base64'));
  return output;
}
