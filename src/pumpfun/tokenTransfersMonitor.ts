import * as web3 from '@solana/web3.js';
import { CommitmentLevel, SubscribeRequest, SubscribeUpdate } from '@triton-one/yellowstone-grpc';
import { Consumer, Kafka } from 'kafkajs';

import { bondingCurvePercentage, rpcUrl } from '../../config/variablesConfig';
import { blacklistHandler } from '../accounts/accountsMonitor';
import { GrpcStreamManager } from '../utils/classes';
import { Token } from '../utils/intefaces';
import { getBondingCurvePercentage } from './utils/bondingCurveData';
import { transactionOutput } from './utils/transactionOutput';

import { asyncLogger, initializeDatabase, kafkaConfig } from '../../config/appConfig';
import { addToWallets } from '../../src/redis/transactionHandler';
import { FILTER_CONFIG } from './constants';

const conn = new web3.Connection(rpcUrl);
const kafkaConsumer: Consumer = new Kafka(kafkaConfig).consumer({
  groupId: 'tokens-manipulation-monitor',
});
const monitoredAddresses = new Set<string>();
const tokensCache = new Set<CachedToken>();

interface CachedToken extends Token {
  intervalId?: NodeJS.Timeout;
}

async function checkAndRemoveToken(conn: web3.Connection, token: CachedToken): Promise<void> {
  const percentage = await getBondingCurvePercentage(conn, token.bondingCurve);
  const now = new Date();
  if (percentage <= bondingCurvePercentage || percentage >= 100) {
    asyncLogger.info(
      `Removing token ${token.bondingCurve} from cache due to low bonding curve percentage: ${percentage}%`,
    );
    await clearInterval(token.intervalId);
    tokensCache.delete(token);
    monitoredAddresses.delete(token.bondingCurve);
    return;
  }

  if (token.expirationTime <= now) {
    asyncLogger.info(`Removing expired token from monitoring: ${token.mintAddress}`);
    await clearInterval(token.intervalId);
    tokensCache.delete(token);
    monitoredAddresses.delete(token.bondingCurve);
    return;
  }
}

function hasBondingCurve(tokensCache: Set<CachedToken>, accountKeys: string[]): boolean {
  const accountKeysSet = new Set(accountKeys);
  for (const token of tokensCache) {
    if (accountKeysSet.has(token.bondingCurve)) return true;
  }
  return false;
}

async function initKafkaConsumer() {
  try {
    await kafkaConsumer.connect();
    await kafkaConsumer.subscribe({ topic: 'tokensTransferTopic', fromBeginning: true });

    await kafkaConsumer.run({
      eachMessage: async ({ message }) => {
        const msg = JSON.parse(message.value?.toString());

        const mintAddress: string = msg.mintAddress;
        const bondingCurve: string = msg.bondingCurve;
        const expirationTime: Date = new Date(msg.expirationTime);

        const token: CachedToken = {
          mintAddress: mintAddress,
          bondingCurve: bondingCurve,
          expirationTime: expirationTime,
        };

        token.intervalId = setInterval(async () => {
          await checkAndRemoveToken(conn, token);
        }, 30000);

        tokensCache.add(token);

        asyncLogger.info(`Received information from PumpFun Monitor: ${JSON.stringify(msg)}`);
      },
    });
    asyncLogger.info('Token Manipulations Monitor Kafka consumer connected.');
  } catch (error) {
    asyncLogger.error(
      `Error while consuming data from Kafka on Token Manipulations Monitor: ${error}`,
    );
  }
}

async function monitorTokensTransfers() {
  await initializeDatabase();
  await initKafkaConsumer();

  const manager = new GrpcStreamManager(await handleTransactionUpdate);

  const subscribeRequest: SubscribeRequest = {
    accounts: {},
    slots: {},
    transactions: {
      pumpFunLatestTokens: {
        vote: false,
        failed: false,
        signature: undefined,
        accountInclude: FILTER_CONFIG.programIds,
        accountExclude: [],
        accountRequired: [],
      },
    },
    entry: {},
    blocks: {},
    blocksMeta: {},
    commitment: CommitmentLevel.CONFIRMED,
    accountsDataSlice: [],
    ping: undefined,
  };

  await manager.connect(subscribeRequest);


  asyncLogger.info(`Token Transfers Monitor started successfully.`);

  await manager.connect(subscribeRequest);
}

async function handleTransactionUpdate(data: SubscribeUpdate) {
  try {
    const encodedTx = await transactionOutput(data?.transaction?.transaction);

    if (!encodedTx) return;

    const balanceDifference = encodedTx.postBalance - encodedTx.preBalance;
    const accountKeys: string[] = encodedTx.accountKeys;
    const accountAddress: string = accountKeys[0];
    const signature: string = encodedTx.signature;
    const isOutflow = balanceDifference < 0;
    const flowType = isOutflow ? 'sell' : 'buy';
    const transferAmount = Math.abs(balanceDifference / 1_000_000_000);
    const numRequiredSignatures = encodedTx.numRequiredSignatures;

    const isAccountAddressBlacklisted: boolean = await blacklistHandler.isWalletInBlacklist(accountAddress);

    if (transferAmount < 0.1) return;

    if (!hasBondingCurve(tokensCache, accountKeys)) return;

    let mintAddress: string = '';

    accountKeys.forEach((accountKey) => {
      tokensCache.forEach((token) => {
        if (accountKey === token.bondingCurve || accountKey === token.mintAddress) {
          mintAddress = token.mintAddress;
        }
      });
    });

    asyncLogger.info(
      `Found ${flowType} tx on Token ${mintAddress}: ${signature} by ${accountAddress} amount: ${transferAmount} SOL`,
    );

    if (isAccountAddressBlacklisted) {
      asyncLogger.info(`This wallet is already in Blacklist cache: ${accountAddress}.`);
      return;
    }

    if (numRequiredSignatures > 2) {
      const ruggerAccountAddresses: Array<string> = accountKeys
        .slice(0, numRequiredSignatures)
        .filter((account) => account !== mintAddress);

      for (const accountAddress of ruggerAccountAddresses) {
        await blacklistHandler.addWalletToBlacklist(accountAddress);
        addToWallets(mintAddress, accountAddress);
        asyncLogger.info(
          `Added multiply - signer to blacklist directly from Token Manipulation Monitor: ${accountAddress} Signature: ${signature} MintAddress: ${mintAddress}`,
        );
      }
    }

    await addToWallets(mintAddress, accountAddress);
  } catch (error) {
    asyncLogger.info(
      `Error processing data in TokenBuysMonitor: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

monitorTokensTransfers().catch(asyncLogger.error);
