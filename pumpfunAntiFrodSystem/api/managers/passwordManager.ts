import { createHash, randomBytes, timingSafeEqual } from 'crypto';

class PasswordManager {
  static readonly SALT_LENGTH = 16;
  static readonly HASH_LENGTH = 32;
  static readonly algorithm = 'sha256';

  static async generateSaltedHash(password: string): Promise<string> {
    const salt = randomBytes(this.SALT_LENGTH);
    // to save
    const hash = createHash(this.algorithm)
      .update(Buffer.concat([Buffer.from(password), salt]))
      .digest();

    const mixedBuffer = this.xorMix(salt, hash);
    return mixedBuffer.toString('base64');
  }

  static async verifySaltedHash(password: string, mixedHash: string): Promise<boolean> {
    const mixedBuffer = Buffer.from(mixedHash, 'base64');

    const [salt, hash] = this.unmixBuffers(mixedBuffer);

    const testHash = createHash(this.algorithm)
      .update(Buffer.concat([Buffer.from(password), salt]))
      .digest();

    return timingSafeEqual(testHash, hash);
  }

  private static xorMix(salt: Buffer, hash: Buffer): Buffer {
    const mixed = Buffer.alloc(salt.length + hash.length);
    salt.copy(mixed);
    for (let i = 0; i < hash.length; i++) {
      mixed[i + salt.length] = hash[i] ^ salt[i % salt.length];
    }
    return mixed;
  }

  private static unmixBuffers(mixed: Buffer): [Buffer, Buffer] {
    const salt = mixed.subarray(0, this.SALT_LENGTH);
    const hashPart = mixed.subarray(this.SALT_LENGTH);

    const hash = Buffer.alloc(this.HASH_LENGTH);
    for (let i = 0; i < hash.length; i++) {
      hash[i] = hashPart[i] ^ salt[i % salt.length];
    }

    return [salt, hash];
  }
}

export default PasswordManager;
