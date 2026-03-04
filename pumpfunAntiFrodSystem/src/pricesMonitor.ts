import { asyncLogger } from '../config/appConfig'; // Custom async logger instance
import { pricesAPI } from '../config/variablesConfig'; // Base URL for prices API
import { promises as fs } from 'fs'; // File system module with Promise API
import path from 'path'; // Path manipulation utilities

/**
 * Supported cryptocurrency tokens to track.
 * @constant {Array.<string>}
 * @default
 *
 * Modify this array to add/remove tracked tokens:
 * - Must match API's token symbols
 * - USDT trading pairs will be automatically constructed
 */
const TOKENS = ['SOL', 'JUP', 'RAY'];

/**
 * Path to prices storage file.
 * @constant {string}
 *
 * File structure:
 * - Created in 'data' directory relative to this script
 * - File format: JSON with token symbols as keys
 *
 * Example output:
 * {
 *   "SOL": 150.25,
 *   "JUP": 0.75,
 *   "RAY": 1.50
 * }
 */
const pricesFilePath = path.join(__dirname, '/data/tokenPrices.json');

/**
 * Main function to fetch and persist token prices.
 * @async
 *
 * Execution flow:
 * 1. Sequentially fetches prices for all TOKENS
 * 2. Creates storage directory if missing
 * 3. Writes prices to JSON file
 *
 * Error handling:
 * - Individual token failures don't block others
 * - File write errors are logged but don't stop execution
 */
async function fetchPrices() {
  try {
    // Initialize empty price storage object
    const tokenPrices = {};

    // Iterate through all configured tokens
    for (const token of TOKENS) {
      // Construct API endpoint URL: <pricesAPI><token>USDT
      // Example: "https://api.example.com/prices/SOLUSDT"
      const response = await fetch(pricesAPI + token + 'USDT');

      // Throw error for non-2xx responses
      if (!response.ok) {
        throw new Error(`HTTP error while retrieving ${token} price! status: ${response.status}`);
      }

      // Extract price from response
      const data = await response.json();
      tokenPrices[token] = data.price;

      // Log successful price retrieval
      asyncLogger.info(`Successfully retrieved ${token} price: ${data.price}`);
    }

    // Persist prices to file system
    try {
      // Ensure directory structure exists
      await fs.mkdir(path.dirname(pricesFilePath), { recursive: true });

      // Write prices as formatted JSON
      await fs.writeFile(pricesFilePath, JSON.stringify(tokenPrices, null, 2), 'utf8');

      // Log successful file write
      asyncLogger.info('Token prices saved to file successfully');
    } catch (error) {
      // File system errors don't block future executions
      asyncLogger.error(`Error writing to file: ${error}`);
    }
  } catch (error) {
    // General error handler for fetch operations
    asyncLogger.error(`Error while retrieving token prices: ${error}`);
  }
}

// Initial execution
fetchPrices();

// Schedule periodic execution every 30 minutes
// Interval: 30 minutes = 60,000 ms * 30 = 1,800,000 ms
setInterval(fetchPrices, 60_000 * 30);
