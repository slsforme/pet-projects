import { LAMPORTS_PER_SOL } from '@solana/web3.js';
import {
  CommitmentLevel,
  SubscribeRequest,
  SubscribeUpdate,
  SubscribeUpdateTransactionInfo,
} from '@triton-one/yellowstone-grpc';
import { CompiledInstruction } from '@triton-one/yellowstone-grpc/dist/grpc/solana-storage';
import { Kafka, Producer } from 'kafkajs';

import { asyncLogger, initializeDatabase, kafkaConfig } from '../../config/appConfig';
import { blacklistHandler } from '../accounts/accountsMonitor';
import { addToWallets, findMatchInTransaction } from '../redis/transactionHandler';
import { GrpcStreamManager } from '../utils/classes';
import { sendInfoToTopic } from '../utils/kafka';
import { encodeData } from './utils/encodeData';


const kafkaProducer: Producer = new Kafka(kafkaConfig).producer();

async function initKafkaProducer() {
  try {
    await kafkaProducer.connect();
    asyncLogger.info('Transactions Monitor Kafka consumer connected.');
  } catch (error) {
    asyncLogger.error(
      `Error while setting up Producer data from Kafka on Transactions Monitor: ${error}`,
    );
  }
}

interface TransferInstructionData {
  lamports: bigint;
  toAccount: string;
  fromAccount: string;
}

async function parseTransactionsWithInstructions(
  txs: SubscribeUpdateTransactionInfo[],
): Promise<void> {
  for (const tx of txs) {
    await parseSingleTransaction(tx);
  }
}

function translateLamportsToSol(lamports: bigint) {
  return Number(lamports) / LAMPORTS_PER_SOL;
}

function checkMultiSigTransaction(
  numRequiredSignatures: number, 
  accountKeys: Array<string>, 
  mintAddress: string, 
): Array<string> {
  if (numRequiredSignatures > 1) {
    const ruggerAccountAddresses: Array<string> = accountKeys
      .slice(0, numRequiredSignatures)
      .filter((account) => account !== mintAddress);
    
    ruggerAccountAddresses.forEach(account => {
      addToWallets(mintAddress, account);
    })

    return ruggerAccountAddresses;
  } else return [];
}

function checkMultiTransaferTransaction(
  transferInstructionDataList: TransferInstructionData[],
  mintAddress: string,
  signature: string
): Set<string> {
  const accountStats = {
    toAccounts: new Set<string>(),
    fromAccounts: new Set<string>(),
    allCounts: new Map<string, number>()
  };

  for (const transfer of transferInstructionDataList) {
    accountStats.allCounts.set(transfer.toAccount, 
      (accountStats.allCounts.get(transfer.toAccount) || 0) + 1);
    accountStats.allCounts.set(transfer.fromAccount, 
      (accountStats.allCounts.get(transfer.fromAccount) || 0) + 1);

    accountStats.toAccounts.add(transfer.toAccount);
    accountStats.fromAccounts.add(transfer.fromAccount);
  }

  const walletsToBlacklist = new Set<string>();
  let needAction = false;

  for (const [account, count] of accountStats.allCounts) {
    if (count > 2) {
      needAction = true;
      const isToAccount = accountStats.toAccounts.has(account);
      const isFromAccount = accountStats.fromAccounts.has(account);

      for (const transfer of transferInstructionDataList) {
        if (isToAccount) {
          walletsToBlacklist.add(transfer.fromAccount);
        }
        if (isFromAccount) {
          walletsToBlacklist.add(transfer.toAccount);
          walletsToBlacklist.add(transfer.fromAccount);
        }
      }
    }
  }

  if (needAction) {
    for (const wallet of walletsToBlacklist) {
      asyncLogger.info(`Added multu-sender ruggers from Blocks Monitor: ${wallet} Signature: ${signature} MintAddress: ${mintAddress}`);
      addToWallets(mintAddress, wallet);
    }
    return walletsToBlacklist;
  }

  return new Set<string>();
}

interface TransferInstructionData {
  lamports: bigint;
  toAccount: string;
  fromAccount: string;
}

function measureTimeMillis(block: () => void): number {
  const start = performance.now();
  block();
  return performance.now() - start;
}

function measureTimeNanos(block: () => void): bigint {
  const start = performance.now(); 
  block();
  const elapsedMs = performance.now() - start;
  return BigInt(Math.round(elapsedMs * 1_000_000)); 
}

async function parseSingleTransaction(tx: SubscribeUpdateTransactionInfo) {
  try {
    if (!tx || !tx?.transaction || !tx?.transaction?.message) return;

    const filteredTransactionsData: TransferInstructionData[] = [];

    const message = tx?.transaction?.message;
    const decodedAccountKeys = message?.accountKeys;
    const signature = encodeData(tx.signature);
    const numRequiredSignatures: number = tx?.transaction?.message?.header?.numRequiredSignatures;

    const accountKeys: Array<string> = decodedAccountKeys.map((decodedAccountKey: Uint8Array) => {
      return encodeData(decodedAccountKey);
    });

    const indexOfSystemProgram = accountKeys.indexOf('11111111111111111111111111111111');
    if (indexOfSystemProgram === -1) return;
    
    const indexOfComputeBudget = accountKeys.indexOf('ComputeBudget111111111111111111111111111111');

    if (!indexOfSystemProgram) return;

    const intstructions: CompiledInstruction[] = message.instructions;
    for (const instruction of intstructions) {
      if (instruction.programIdIndex === indexOfSystemProgram) {
        const decodedBytes: Uint8Array = instruction.data;
        const buffer: Buffer = Buffer.from(decodedBytes);
        const instructionType: number = buffer.readUInt32LE(0);

        if (instructionType == 2) {
          const instructionData: TransferInstructionData = {
            lamports: buffer.readBigUint64LE(4),
            fromAccount: accountKeys[instruction.accounts[0]],
            toAccount: accountKeys[instruction.accounts[1]],
          };
          filteredTransactionsData.push(instructionData);
        }
        else if (instructionType === 4) continue; 
        else return;
      } 
      else if (indexOfComputeBudget !== 1 && instruction.programIdIndex === indexOfComputeBudget) continue;
      else return;
    }

    let isTransactionChecked: boolean = false;
    
    for (const filteredTransaction of filteredTransactionsData) {
      if (filteredTransaction.fromAccount === filteredTransaction.toAccount) continue;

      const startTime = performance.now(); 
      const transferAmount = translateLamportsToSol(filteredTransaction.lamports);
      if (transferAmount < 0.1) continue;

      const startCacheTime = performance.now()
      const [matchedWallets, mintAddress, keyAccount] = await findMatchInTransaction([
        filteredTransaction.fromAccount,
        filteredTransaction.toAccount,
      ]);

      const endCacheTime = performance.now()
      const elapsedCacheTime = endCacheTime - startCacheTime;
      asyncLogger.info(`Time for cache checking: ${elapsedCacheTime}`);
      if (!matchedWallets?.length) continue;

      if (!isTransactionChecked) {
        const multiSigWallets: Array<string> = checkMultiSigTransaction(numRequiredSignatures, accountKeys, mintAddress);
        const multiSenderWallets = checkMultiTransaferTransaction(filteredTransactionsData, mintAddress, signature);

        if (multiSigWallets.length > 0) {
          for (const wallet of multiSigWallets) {
            await blacklistHandler.addWalletToBlacklist(wallet);
          }
        };

        if (multiSenderWallets.size > 0) {
          for (const wallet of multiSenderWallets) {
            await blacklistHandler.addWalletToBlacklist(wallet);
          }
        };  
        isTransactionChecked = true;
      }

      const endTime = performance.now();
      const elapsedTime = endTime - startTime;
      asyncLogger.info(`Time for first half of checking TX: ${elapsedTime}`);

      const startSecondPartTime = performance.now();

      const accountFromCache: string = matchedWallets[0];
      const accountToCheck: string =
        accountFromCache === filteredTransaction.toAccount
          ? filteredTransaction.fromAccount
          : filteredTransaction.toAccount;
      const isOutflow: boolean = accountFromCache === filteredTransaction.toAccount ? false : true;
      const flowType = isOutflow ? 'outflow' : 'inflow';

      asyncLogger.info(
        `Found ${flowType} tx: ${signature} by ${accountFromCache} Tracking ${isOutflow ? 'receiver' : 'sender'} wallet: ${accountToCheck}`,
      );
      
      const shouldWalletBeWhitelisted = await blacklistHandler.shouldWalletBeWhitelisted(accountToCheck);

      if (shouldWalletBeWhitelisted) {
        await blacklistHandler.addWalletToWhitelist(accountToCheck);
        return;
      } 
      
      const isCachedAccountBlacklisted: boolean = await blacklistHandler.isWalletInBlacklist(accountFromCache);
      const isAccountToCheckBlacklisted: boolean = await blacklistHandler.isWalletInBlacklist(accountToCheck);

      const endSecondPartTime = performance.now();
      const elapsedSecondPartTime = endSecondPartTime - startSecondPartTime;
      asyncLogger.info(`Time for SECOND half of checking TX: ${elapsedSecondPartTime}`);

      const startThirdPartTime = performance.now();

      if (isAccountToCheckBlacklisted) {
        await blacklistHandler.addWalletToBlacklist(accountFromCache);
        asyncLogger.info(
          `Blacklisted wallet ${accountToCheck} got ${flowType} tx to wallet: ${accountFromCache}. Keep tracking it.`,
        );
      } else if (isCachedAccountBlacklisted) {
        await blacklistHandler.addWalletToBlacklist(accountToCheck);
        asyncLogger.info(
          `Blacklisted wallet ${accountFromCache} got ${flowType} tx to wallet: ${accountToCheck}. Keep tracking it.`,
        );
      }

      const message = {
        mintAddress: mintAddress,
        account: accountToCheck,
        keyAccount: keyAccount,
      };

      asyncLogger.info(`Added ${accountToCheck} to cache from Blocks Monitor.`);

      addToWallets(mintAddress, accountToCheck);
      await sendInfoToTopic(message, kafkaProducer, 'accountsTopic', 'Accounts Monitor');

      const endThirdPartTime = performance.now();
      const elapsedThirdPartTime = endThirdPartTime - startThirdPartTime;
      asyncLogger.info(`Time for THIRD half of checking TX: ${elapsedThirdPartTime}`);

    }
  } catch (error) {
    console.error(
      `Error processing transaction: ${error instanceof Error ? error.message : error}`,
    );
  }
}

async function monitorNewBlocks() {
  await initializeDatabase();
  await initKafkaProducer();

  const manager = new GrpcStreamManager(await handleUpdate);

  const subscribeRequest: SubscribeRequest = {
    accounts: {},
    slots: {},
    transactions: {},
    entry: {},
    blocks: {
      blocks: {
        accountInclude: [],
      },
    },
    blocksMeta: {},
    accountsDataSlice: [],
    ping: undefined,
    commitment: CommitmentLevel.PROCESSED,
  };

  await manager.connect(subscribeRequest);
}

async function handleUpdate(data: SubscribeUpdate) {
  try {
    if (data?.block?.transactions) {
      await parseTransactionsWithInstructions(data?.block?.transactions);
    }
  } catch (error) {
    asyncLogger.error(`Error occurred while parsing block: ${error}`);
  }
}

monitorNewBlocks().catch(asyncLogger.error);
