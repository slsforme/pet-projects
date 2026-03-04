import cors from 'cors';
import express, { Request, Response } from 'express';
import helmet from 'helmet';
import * as http from 'http';

import { asyncAPILogger } from '../config/appConfig';
import {
  AuthToken
} from '../db/models/entity';
import { blacklistHandler } from '../src/accounts/accountsMonitor';
import { createAuthorizationMiddleware } from './middleware';
import { AuthTokenRouter } from './routers/AuthTokenRouter';
import { BlacklistRouter } from './routers/BlacklistRouter';
import { ConfigurationRouter } from './routers/ConfigurationRouter';
import { WhitelistRouter } from './routers/WhitelistRouter';
import {
  CheckerRequestBody,
  CheckerResponse
} from './types';

const app = express();
const PORT = parseInt(process.env.PORT) || 3000; // Port configuration
const DEFAULT_API_PATH: string = '/api/v1/'; // Base API path
const DEFAULT_INTERNAL_API_PATH: string = '/internal/v1';

export class DataFromDB {
  /**
   * Stores authentication tokens in memory
   * @static
   * @type {AuthToken[]}
   */
  public static authTokens: AuthToken[] = [];

  /**
   * Stores blacklisted addresses in a Set for O(1) lookups
   * @static
   * @type {Set<string>}
   */
  public static blacklistedAddresses: Set<string> = new Set<string>();
}

app.use(express.json()); // Parse JSON bodies

app.use(
  cors({
    origin: '*', // Allow all origins
    methods: ['GET', 'POST', 'DELETE', 'PUT'], // Allowed methods
    allowedHeaders: ['Content-Type', 'Authorization'], // Allowed headers
    credentials: false, // Disable credentials
  }),
);

app.use(helmet()); // Security headers

app.use(DEFAULT_API_PATH, createAuthorizationMiddleware());

/**
 * POST /api/v1/check
 * @description Check if any wallet address is blacklisted
 * @param {CheckerRequestBody} req.body - Array of wallet addresses
 * @returns {CheckerResponse} Blacklist status
 */
app.post(
  DEFAULT_API_PATH + 'check',
  async (req: Request<{}, {}, CheckerRequestBody>, res: Response<CheckerResponse>) => {
    try {
      const { accountAddresses } = req.body;
      const result = accountAddresses.some((address) =>
        DataFromDB.blacklistedAddresses.has(address),
      );

      res.status(200).json({
        blacklisted: result,
        message: result ? 'Blacklisted wallet found' : 'Blacklisted wallet not found',
      });
    } catch (error) {
      asyncAPILogger.error(`Check error: ${error}`);
      res.status(500).json({
        blacklisted: false,
        message: 'Server error',
      });
    }
  },
);

/**
 * Synchronizes in-memory data with database
 * @async
 * @function getDataFromDatabase
 * @description Updates blacklist and auth tokens every second
 */
async function getDataFromDatabase() {
  try {
    const [newBlacklisted, newAuthTokens] = await Promise.all([
      blacklistHandler.getAllEntities(blacklistHandler.BlacklistedWalletRepository),
      blacklistHandler.getAllEntities(blacklistHandler.AuthTokensRepository),
    ]);

    // Update blacklist by replacing the entire set
    const newAddresses = newBlacklisted.map(({ accountAddress }) => accountAddress);
    DataFromDB.blacklistedAddresses = new Set(newAddresses);

    // Update auth tokens by replacing the array
    DataFromDB.authTokens = [...newAuthTokens];
  } catch (error) {
    asyncAPILogger.error(`Database sync failed: ${error}`);
  }
}

app.use(DEFAULT_INTERNAL_API_PATH + '/tokens', new AuthTokenRouter().getRouter());
app.use(DEFAULT_INTERNAL_API_PATH + '/whitelist', new WhitelistRouter().getRouter());
app.use(DEFAULT_INTERNAL_API_PATH + '/blacklist', new BlacklistRouter().getRouter());
app.use(DEFAULT_INTERNAL_API_PATH + '/config', new ConfigurationRouter().getRouter())

//
// Server
//
const server = http.createServer(app);

// Database synchronization interval (1 second)
setInterval(async () => {
  await getDataFromDatabase();
}, 1000);

// Start server
server.listen(PORT, async () => {
  asyncAPILogger.info(`Server running on port ${PORT}`);
});

// Error handling
server.on('error', (error) => {
  asyncAPILogger.error(`Server error: ${error.message}`);
  process.exit(1);
});
