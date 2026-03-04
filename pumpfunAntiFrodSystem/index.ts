import { spawn } from 'child_process';
import path from 'path';
import { asyncLogger } from './config/appConfig';

// Base directory paths
const SRC_PATH: string = 'src/'; // Source code root folder
const API_BASE_PATH: string = 'api/'; // API-related files location

/**
 * Executes a TypeScript file as separate child process
 * @param module - Relative path to TS file to execute
 */
async function runFile(module: string) {
  try {
    // Spawn child process with ts-node runtime
    const child = spawn('npx', ['ts-node', module], {
      stdio: 'inherit', // Share parent's stdin/stdout/stderr
    });

    // Log successful process creation
    asyncLogger.info(`Module ${module} started`);

    // Handle process launch errors
    child.on('error', (err) => {
      asyncLogger.error(`Failed to start ${module}: ${err}`);
    });

    // Handle process termination
    child.on('exit', (code) => {
      asyncLogger.warn(`${module} exited with code ${code}`);
    });
  } catch (error) {
    // Handle top-level execution errors
    asyncLogger.error(`Error starting ${module}: ${error}`);
  }
}

/**
 * Main entry point for process orchestration
 */
async function main() {
  // Configure base paths for different monitoring modules
  const BASE_PATH = path.join(__dirname, SRC_PATH);

  // Module category paths
  const PUMPFUN_MODULE_BASE_PATH = path.join(BASE_PATH, 'pumpfun/');
  const BLOCKS_MODULE_BASE_PATH = path.join(BASE_PATH, 'blocks/');
  const ACCOUNTS_MODULE_BASE_PATH = path.join(BASE_PATH, 'accounts/');

  // List of monitoring modules to execute
  const MODULES: Array<string> = [
    // Pumpfun monitoring
    path.join(PUMPFUN_MODULE_BASE_PATH, 'pumpFunMonitor.ts'),
    path.join(PUMPFUN_MODULE_BASE_PATH, 'tokenTransfersMonitor.ts'),

    // Blockchain monitoring
    path.join(BLOCKS_MODULE_BASE_PATH, 'transactionsMonitor.ts'),

    // Account monitoring
    path.join(ACCOUNTS_MODULE_BASE_PATH, 'accountsMonitor.ts'),

    // Price monitoring
    path.join(BASE_PATH, 'pricesMonitor.ts'),

    // API schema initialization
    path.join(API_BASE_PATH, 'schema.ts'),
  ];

  // Launch all modules in parallel
  for (const module of MODULES) {
    runFile(module);
  }
}

// Start application with global error handling
main().catch((error) => {
  asyncLogger.error(`Main process failed: ${error}`);
  process.exit(1); // Exit with failure code
});
