import { NextFunction, Request, Response } from 'express';
import { asyncAPILogger } from '../config/appConfig';
import { DataFromDB } from './schema';

/**
 * Factory function that creates an Express middleware to handle API authentication.
 *
 * This middleware performs the following checks:
 * 1. Bypasses authentication for routes under `/docs`
 * 2. Validates the presence and format of the Authorization header
 * 3. Verifies token validity against stored tokens
 * 4. Checks token expiration dates
 * 5. Provides detailed error responses and logging
 *
 * @returns {Function} Express middleware function
 */
export const createAuthorizationMiddleware = () => {
  /**
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {NextFunction} next - Express next function
   */
  return async (req: Request, res: Response, next: NextFunction) => {
    // Retriving client's IP
    const ip: string | string[] = req.headers['x-forwarded-for'];

    const clientIp: string = (typeof ip === 'string' ? ip : ip[0]).trim();

    // Validate Authorization header presence
    const authHeader = req.get('Authorization');
    if (!authHeader) {
      res.status(401).json({
        blacklisted: false,
        message: 'No Authentication token provided',
      });
      return;
    }

    try {
      // Token verification workflow
      const foundToken = DataFromDB.authTokens.find((entry) => entry.token === authHeader);

      // Log current token count for monitoring
      asyncAPILogger.info(`Current length of Tokens in Database: ${DataFromDB.authTokens.length}`);

      // Handle invalid token case
      if (!foundToken) {
        // Log all stored tokens for debugging (use with caution)
        DataFromDB.authTokens.forEach((token) => {
          asyncAPILogger.info(`Token from DB: ${token.token}`);
        });

        res.status(401).json({
          blacklisted: false,
          message: 'Invalid Authentication token',
        });
        return;
      }

      if (clientIp !== foundToken.ip) {
        asyncAPILogger.info(`USER'S IP: ${clientIp}`);
        asyncAPILogger.info(`typeof IP: ${typeof clientIp}`);

        res.status(403).json({
          blacklisted: false,
          message: 'Provided IP is not Whitelisted',
        });
        return;
      }

      // Expiration check
      const currentDate = new Date();
      const expirationDate = new Date(foundToken.expirationDate);

      if (currentDate > expirationDate) {
        res.status(403).json({
          blacklisted: false,
          message: 'Authentication token has expired',
        });
        return;
      }

      // Successful authentication
      next();
    } catch (error) {
      // System error handling
      asyncAPILogger.error(`Error reading the auth tokens: ${error}`);
      res.status(500).json({
        blacklisted: false,
        message: 'Error on server occurred',
      });
    }
  };
};
