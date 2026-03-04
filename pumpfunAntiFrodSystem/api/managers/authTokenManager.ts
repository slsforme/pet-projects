import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

class AuthTokenManager {
  /**
   * Generates a secure authentication token with fixed-length components
   * @param discordId - User's Discord ID for token personalization
   * @returns Formatted token: 'FILTRED' + 16-char UUID + 16-char hashed ID (33 chars total)
   */
  static generateToken(discordId: string): string {
    // Generate UUID v4 (random), remove hyphens, take first 16 chars, uppercase
    const uuidPart = uuidv4()
      .replace(/-/g, '') // Remove UUID hyphens
      .slice(0, 16) // Truncate to 16 characters
      .toUpperCase(); // Standardize format

    // Process Discord ID hash
    const hash = crypto
      .createHash('sha256') // Use SHA-256 cryptographic hash
      .update(discordId) // Hash the input string
      .digest('hex'); // Get hexadecimal representation (0-9, a-f)

    const hashedDiscordId = hash
      .replace(/[^a-zA-Z0-9]/g, '') // Remove non-alphanumeric chars (safety)
      .toUpperCase() // Standardize case for consistency
      .padEnd(16, '0') // Ensure minimum 16 chars, pad with zeros if shorter
      .slice(0, 16); // Truncate to exactly 16 characters

    return `FILTRED-${uuidPart}${hashedDiscordId}`;
  }

  /**
   * Calculates future expiration date from current date
   * @param days - Number of days to add (supports decimals)
   * @returns Date object representing future expiration
   */
  static async generateDate(days: number): Promise<Date> {
    const today = new Date().getTime();
    const futureDate = new Date(today + days * 24 * 60 * 60 * 1000);

    return futureDate;
  }

  /**
   * Calculates days remaining until expiration date
   * @param date - Target expiration date to check
   * @returns Positive: days remaining, Zero: expires today, Negative: expired days ago
   */
  static async getExpirationsDaysCount(date: Date): Promise<number> {
    const today = new Date();
    const timeDiff = date.getTime() - today.getTime();
    const daysUntil = Math.ceil(timeDiff / (1000 * 3600 * 24));

    return daysUntil;
  }
}

export default AuthTokenManager;
