import { PublicKey } from '@solana/web3.js';
import {
  CommitmentLevel,
  SubscribeRequest,
  SubscribeUpdate,
  SubscribeUpdateTransaction,
} from '@triton-one/yellowstone-grpc';
import { Kafka, Producer } from 'kafkajs';

import { asyncLogger, initializeDatabase, kafkaConfig } from '../../config/appConfig';

import {
  ACCOUNTS_TO_INCLUDE,
  FILTER_CONFIG,
  PROGRAMS_FILTER,
  PUMPFUN_MINT_AUTHORITY_PROGRAM,
  PUMPFUN_PROGRAM,
} from './constants';

import { encodeAccountKeys, encodeBuffer, encodeSignature } from '../utils/encode';

import { blacklistHandler } from '../accounts/accountsMonitor';
import { addToWallets } from '../redis/transactionHandler';
import { GrpcStreamManager } from '../utils/classes';
import { getExpirationTime } from '../utils/datetime';
import { Token } from '../utils/intefaces';
import { sendInfoToTopic } from '../utils/kafka';

interface CompiledInstruction {
  programIdIndex: number;
  accounts: Uint8Array;
  data: Uint8Array;
}

const kafkaProducer: Producer = new Kafka(kafkaConfig).producer();

async function initKafkaProducer() {
  await kafkaProducer.connect();
  asyncLogger.info('PumpFun Monitor Kafka producer connected.');
}

async function getRuggerSigners(
  decodedSignatures: Array<Uint8Array>,
): Promise<Array<string> | null> {
  const encodedSignatures = await Promise.all(
    decodedSignatures.map((signature) => encodeBuffer(signature)),
  );

  return encodedSignatures.length > 2 ? encodedSignatures : null;
}

function matchesInstructionDiscriminator(ix: CompiledInstruction): boolean {
  return (
    ix?.data &&
    FILTER_CONFIG.instructionDiscriminators.some((discriminator) =>
      Buffer.from(discriminator).equals(ix.data.slice(0, 8)),
    )
  );
}

function getBondingCurveAddress(mintAddress: PublicKey) {
  const [PublicKeyOfBondingCurve] = PublicKey.findProgramAddressSync(
    [Buffer.from('bonding-curve'), mintAddress.toBytes()],
    new PublicKey(PUMPFUN_PROGRAM),
  );
  return PublicKeyOfBondingCurve.toString();
}

function isSubscribeUpdateTransaction(
  data: SubscribeUpdate,
): data is SubscribeUpdate & { transaction: SubscribeUpdateTransaction } {
  return (
    'transaction' in data &&
    typeof data.transaction === 'object' &&
    data.transaction !== null &&
    'slot' in data.transaction &&
    'transaction' in data.transaction
  );
}

async function monitorNewPumpFunTokens() {
  await initializeDatabase();
  await initKafkaProducer();

  const manager = new GrpcStreamManager(await handleUpdate);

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
}

async function handleUpdate(data: SubscribeUpdate): Promise<void> {
  if (!isSubscribeUpdateTransaction(data) || !data.filters.includes('pumpFunLatestTokens')) {
    return;
  }

  const txInfo = data?.transaction?.transaction;
  const txMessage = txInfo?.transaction?.message;

  if (!txInfo || !txMessage) {
    return;
  }

  let accountKeys = await encodeAccountKeys(txMessage.accountKeys);

  if (
    !accountKeys.includes(PUMPFUN_MINT_AUTHORITY_PROGRAM) &&
    txMessage.addressTableLookups.length === 0
  ) {
    return;
  }
  const matchingInstruction = txMessage.instructions.find(matchesInstructionDiscriminator);

  if (!matchingInstruction) {
    return;
  }

  const signature: string = await encodeSignature(txInfo.signature);
  let signers: Array<string> = await getRuggerSigners(txInfo.transaction.signatures);

  accountKeys = accountKeys.filter((accountKey) => !PROGRAMS_FILTER.includes(accountKey));

  const mintAddressRecord = ACCOUNTS_TO_INCLUDE.reduce<Record<string, string>>(
    (acc, { name, index }) => {
      const accountIndex = matchingInstruction.accounts[index];
      const publicKey = accountKeys[accountIndex];
      acc[name] = new PublicKey(publicKey).toBase58();
      return acc;
    },
    {},
  );

  const mintAddress = Object.values(mintAddressRecord)[0];

  if (txMessage.addressTableLookups.length > 0) {
    asyncLogger.info(`This address has lookup table: ${mintAddress} Signature: ${signature}`);
  }

  const bondingCurve: string = await getBondingCurveAddress(new PublicKey(mintAddress));
  const expirationTime: Date = await getExpirationTime();

  const message: Token = {
    mintAddress: mintAddress,
    bondingCurve: bondingCurve,
    expirationTime: expirationTime,
  };

  asyncLogger.info(
    `Detected new PumpFun token: ${mintAddress} with Bonding Curve: ${bondingCurve} Signature: ${signature}`,
  );

  if (signers) {
    const ruggerAccountAddresses: Array<string> = accountKeys
      .slice(0, signers.length)
      .filter((account) => account !== mintAddress);

    for (const accountAddress of ruggerAccountAddresses) {
       await blacklistHandler.addWalletToBlacklist(accountAddress);
       addToWallets(mintAddress, accountAddress);
       asyncLogger.info(
        `Added multiply - signer to blacklist directly from PumpFun Monitor: ${accountAddress} Signature: ${signature} MintAddress: ${mintAddress}`,
      );
    }
  }

  await sendInfoToTopic(message, kafkaProducer, 'tokensTransferTopic', 'Tokens Transfer');
}

monitorNewPumpFunTokens().catch(asyncLogger.error);
