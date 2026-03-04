import Client from '@triton-one/yellowstone-grpc';
import winston from 'winston';
import fs from 'fs';
import path from 'path';
import Redis from 'ioredis';
import { DataSource } from 'typeorm';
import 'reflect-metadata';
import { logLevel } from 'kafkajs';

import { backupGrpcUrl, grpcUrl } from './variablesConfig';
import { AuthToken, BlacklistedWallet, WhitelistedWallet } from '../db/models/entity';

// logger
function getDailyLogFolder(): string {
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const logFolder = path.join('./logs', dateStr);

  if (!fs.existsSync(logFolder)) {
    fs.mkdirSync(logFolder, { recursive: true });
  }

  return logFolder;
}
function getLogFilePaths() {
  const logFolder = getDailyLogFolder();
  return {
    errorLog: path.join(logFolder, 'error.log'),
    infoLog: path.join(logFolder, 'info.log'),
  };
}

if (!fs.existsSync('./logs')) {
  fs.mkdirSync('./logs', { recursive: true });
}

const { errorLog, infoLog } = getLogFilePaths();

export const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'DD-MM-YYYY HH:mm:ss.SSS' }),
    winston.format.printf(({ timestamp, level, message }) => {
      return `[${timestamp}] ${level.toUpperCase()}: ${message}`;
    }),
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(winston.format.colorize()),
    }),
    new winston.transports.File({ filename: errorLog, level: 'error' }),
    new winston.transports.File({ filename: infoLog, level: 'info' }),
  ],
});

const createLoggerForModule = (moduleName: string) => {
  const moduleErrorLog = path.join(getDailyLogFolder(), 'API-logs', `${moduleName}-errors.log`);
  const moduleInfoLog = path.join(getDailyLogFolder(), 'API-logs', `${moduleName}-info.log`);

  return winston.createLogger({
    level: 'info',
    format: winston.format.combine(
      winston.format.timestamp({ format: 'DD-MM-YYYY HH:mm:ss.SSS' }),
      winston.format.printf(({ timestamp, level, message, module }) => {
        return `[${timestamp}] [${module}] ${level.toUpperCase()}: ${message}`;
      }),
    ),
    defaultMeta: { module: moduleName },
    transports: [
      new winston.transports.Console({
        format: winston.format.combine(winston.format.colorize()),
      }),
      new winston.transports.File({
        filename: moduleErrorLog,
        level: 'error',
        format: winston.format.combine(winston.format.uncolorize()),
      }),
      new winston.transports.File({
        filename: moduleInfoLog,
        level: 'info',
        format: winston.format.combine(winston.format.uncolorize()),
      }),
    ],
  });
};

const APILogger = createLoggerForModule('API');

export const asyncAPILogger = {
  info: (message: string) => {
    setImmediate(() => APILogger.info(message));
  },
  error: (message: string) => {
    setImmediate(() => APILogger.error(message));
  },
  warn: (message: string) => {
    setImmediate(() => APILogger.warn(message));
  },
  debug: (message: string) => {
    setImmediate(() => APILogger.debug(message));
  },
};

function updateLogFilePaths() {
  const { errorLog, infoLog } = getLogFilePaths();

  logger.transports.forEach((transport, index) => {
    if (transport instanceof winston.transports.File) {
      logger.transports.splice(index, 1);
    }
  });

  logger.add(new winston.transports.File({ filename: errorLog, level: 'error' }));
  logger.add(new winston.transports.File({ filename: infoLog, level: 'info' }));
}

function scheduleNextMidnight() {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);

  const timeUntilMidnight = tomorrow.getTime() - now.getTime();

  setTimeout(() => {
    updateLogFilePaths();
    scheduleNextMidnight();
  }, timeUntilMidnight);
}

scheduleNextMidnight();

export const asyncLogger = {
  info: (message: string) => {
    setImmediate(() => logger.info(message));
  },
  error: (message: string) => {
    setImmediate(() => logger.error(message));
  },
  warn: (message: string) => {
    setImmediate(() => logger.warn(message));
  },
  debug: (message: string) => {
    setImmediate(() => logger.debug(message));
  },
};

// gRPC Clients Configuration
const options = {
  'grpc.max_send_message_length': -1,
  'grpc.max_receive_message_length': -1,
};

export const client: Client = new Client(grpcUrl, undefined, options);
export const backupClient: Client = new Client(backupGrpcUrl, undefined, options);

// Redis
export const redis = new Redis({
  host: process.env.REDIS_HOST,
  port: parseInt(process.env.REDIS_PORT, 10),
  password: process.env.REDIS_PASSWORD,
});

// kafka
export const kafkaConfig = {
  clientId: 'my-client',
  brokers: [process.env.KAFKA_BROKERS],
  connectionTimeout: 10000,
  requestTimeout: 30000,
  maxPartitionFetchBytes: 1048576 * 2,
  maxFetchBytes: 52428800,
  fetchMaxBytes: 52428800,
  logLevel: logLevel.NOTHING, // TOCHANGE ON ERR ON PROD
};

// db
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  synchronize: true,
  logging: false,
  entities: [AuthToken, BlacklistedWallet, WhitelistedWallet],
  subscribers: [],
  migrations: [],
});

export const initializeDatabase = async () => {
  try {
    await AppDataSource.initialize();
    asyncLogger.info('PostgreSQL connection established successfully');
    return AppDataSource;
  } catch (error) {
    asyncLogger.error(`Error during PostgreSQL connection: ${error}`);
    throw error;
  }
};
