import { Kafka } from 'kafkajs';

import { QueryFailedError, Repository } from 'typeorm';
import AuthTokenManager from '../../api/managers/authTokenManager';
import {
  AppDataSource,
  asyncLogger,
  initializeDatabase,
  kafkaConfig,
} from '../../config/appConfig';
import { AuthToken, BlacklistedWallet, WhitelistedWallet } from '../../db/models/entity';
import { hasHighBalance } from '../whitelist/hasHighBalance';
import { isWhitelistedProgram } from '../whitelist/programChecker';

export class BlacklistHandler {
  public BlacklistedWalletRepository: Repository<BlacklistedWallet>;
  public WhitelistedWalletRepository: Repository<WhitelistedWallet>;
  public AuthTokensRepository: Repository<AuthToken>;
  public blacklist: Set<string> = new Set<string>();
  private whitelist: Set<string> = new Set<string>();
  private accs: Record<string, Set<string>> = {};
  private accsCache = new Map<string, number>();
  private blacklistTracker = new Map<string, Map<string, Array<string>>>();

  constructor() {
    this.initializeDataSource();
  }

  public async isWalletOnBlacklist(wallet: string): Promise<boolean> {
    if (this.blacklist.has(wallet)) {
      return true;
    }

    return false;
  }

  public async isWalletOnWhitelist(wallet: string): Promise<boolean> {
    if (this.whitelist.has(wallet)) {
      return true;
    }

    return await hasHighBalance(wallet);
  }

  public async isWalletInBlacklist(accountAddress: string): Promise<boolean> {
    if (await this.BlacklistedWalletRepository.findOneBy({ accountAddress: accountAddress })) {
      return true;
    }

    return false;
  }

  public async isWalletOnWhitelistCache(wallet: string): Promise<boolean> {
    if (this.whitelist.has(wallet)) {
      return true;
    }

    return false;
  }

  public async shouldWalletBeWhitelisted(wallet: string): Promise<boolean> {
    if (this.whitelist.has(wallet)) {
      return false;
    }

    return await hasHighBalance(wallet);
  }


  public async addWalletToBlacklist(wallet: string): Promise<boolean> {
    try {
      if (this.blacklist.has(wallet)) return false;
      if (await isWhitelistedProgram(wallet)) return false;
      if (await hasHighBalance(wallet)) return false;

      await this.blacklist.add(wallet);

      const blacklistedWallet: BlacklistedWallet = new BlacklistedWallet();
      blacklistedWallet.accountAddress = wallet;
      blacklistedWallet.timestamp = new Date();

      await this.createEntity(blacklistedWallet, this.BlacklistedWalletRepository);

      asyncLogger.info(`Saved Blacklisted Wallet: ${wallet} to Database successfully.`);

      return true;
    } catch (error) {
      asyncLogger.error(`Error occurred while adding wallet to Blacklist: ${error}`);
    }
  }

  public async addWalletToWhitelist(accountAddress: string): Promise<void> {
    try {
      const whitelistedWallet = new WhitelistedWallet();
      whitelistedWallet.accountAddress = accountAddress;

      this.whitelist.add(accountAddress);
      await this.createEntity(whitelistedWallet, this.WhitelistedWalletRepository);
      asyncLogger.info(`Saved Whitelisted Wallet: ${accountAddress} to Database successfully.`);
    } catch (error) {
      asyncLogger.error(`Error occurred while adding wallet to Whitelist: ${error}`);
    }
  }

  public async initializeDataSource() {
    await initializeDatabase();
    this.BlacklistedWalletRepository = await AppDataSource.getRepository(BlacklistedWallet);
    this.WhitelistedWalletRepository = await AppDataSource.getRepository(WhitelistedWallet);
    this.AuthTokensRepository = await AppDataSource.getRepository(AuthToken);

    await this.saveInitialWhitelist();
    await this.readBlacklist();
    await this.readWhitelist();

    // TODELETE ON PRODUCTION
    const authToken3 = new AuthToken();
    authToken3.discordID = 'TEST3';
    authToken3.expirationDate = await AuthTokenManager.generateDate(30);
    authToken3.token = 'FILTRED-1EA6DBFB09C64FDD7nczdx79usDbZEiG';
    authToken3.ip = '77.51.12.203';
    await this.createEntity(authToken3, this.AuthTokensRepository);

    const authToken1 = new AuthToken();
    authToken1.discordID = 'TEST10';
    authToken1.expirationDate = await AuthTokenManager.generateDate(30);
    authToken1.token = 'FILTRED-ACA44FA743864794C0D19E4483571FF0';
    authToken1.ip = '45.146.160.17';
    await this.createEntity(authToken1, this.AuthTokensRepository);

    const authToken2 = new AuthToken();
    authToken2.discordID = 'TEST4';
    authToken2.expirationDate = await AuthTokenManager.generateDate(30);
    authToken2.token = 'FILTRED-461B8C5B778F4ACA58C761B268F1B716';
    authToken2.ip = '45.135.202.85';
    await this.createEntity(authToken2, this.AuthTokensRepository);

    const authToken4 = new AuthToken();
    authToken4.discordID = 'TEST5';
    authToken4.expirationDate = await AuthTokenManager.generateDate(30);
    authToken4.token = 'FILTRED-111120DD80C74C309E78B43EA00EDCAC';
    authToken4.ip = '45.155.76.172';
    await this.createEntity(authToken4, this.AuthTokensRepository);
  }

  public async createEntity<T>(entity: T, repository: Repository<T>): Promise<T> {
    try {
      return await repository.save(entity);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        /* No need to log - DB not gonna have dublicates because of unique fields */
      } else {
        asyncLogger.error(`Error while saving bulk - data to Database: ${error}`);
      }
    }
  }

  private async bulkCreateEntity<T>(entities: T[], repository: Repository<T>): Promise<T[]> {
    try {
      return await repository.save(entities);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        /* No need to log - DB not gonna have dublicates because of unique fields */
      } else {
        asyncLogger.error(`Error while saving bulk - data to Database: ${error}`);
      }
    }
  }

  public async getAllEntities<T>(repository: Repository<T>): Promise<T[]> {
    try {
      return await repository.find();
    } catch (error) {
      asyncLogger.error(`Error while retrieving data from Database: ${error}`);
    }
  }

  private async readBlacklist() {
    try {
      const blacklistedWallets: BlacklistedWallet[] = await this.getAllEntities(
        this.BlacklistedWalletRepository,
      );
      this.blacklist = new Set(blacklistedWallets.map(({ accountAddress }) => accountAddress));
    } catch (error) {
      asyncLogger.error(`Error while reading BlacklistedWallets from Database: ${error}`);
    }
  }

  private async readWhitelist() {
    try {
      const whitelistedWallets: WhitelistedWallet[] = await this.getAllEntities(
        this.WhitelistedWalletRepository,
      );
      this.whitelist = new Set(whitelistedWallets.map(({ accountAddress }) => accountAddress));
    } catch (error) {
      asyncLogger.error(`Error while reading BlacklistedWallets from Database: ${error}`);
    }
  }

  private async saveInitialWhitelist(): Promise<void> {
    try {
      const walletAddresses = [
        '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
        'Amf2mf2Ciap5wYAEKDtGoQHfHPWaKbyFYhutMK46hTRF',
        '6QJzieMYfp7yr3EdrePaQoG3Ghxs2wM98xSLRu8Xh56U',
        '6brjeZNfSpqjWoo16z1YbywKguAruXZhNz9bJMVZE8pD',
        'FyJBKcfcEBzGN74uNxZ95GxnCxeuJJujQCELpPv14ZfN',
        '42brAgAVNzMBP7aaktPvAmBSPEkehnFQejiZc53EpJFd',
        '67myoj9uyXjt6sdANo2ePyYhFwRFeZxnJdQXFea2am5h',
        'HVh6wHNBAsG3pq1Bj5oCzRjoWKVogEDHwUHkRz3ekFgt',
        '9un5wqE3q4oCjyrDkwsdD48KteCJitQX5978Vh7KKxHo',
        '8Tp9fFkZ2KcRBLYDTUNXo98Ez6ojGb6MZEPXfGDdeBzG',
        'EkUy8BB574iEVAQE9dywEiMhp9f2mFBuFu6TBKAkQxFY',
        'u6PJ8DtQuPFnfmwHbGFULQ4u4EgjDiyYKjVEsynXq2w',
        '43DbAvKxhXh1oSxkJSqGosNw3HpBnmsWiak6tB5wpecN',
        '57vSaRTqN9iXaemgh4AoDsZ63mcaoshfMK8NP3Z5QNbs',
        'BZ3kabSsMzbuJUguYxtmkRtzw7ACqw1DUMH8PcbvXiUr',
        'HiRpdAZifEsZGdzQ5Xo5wcnaH3D2Jj9SoNsUzcYNK78J',
        '2XxP4kS2vfkiMvpLpGNxry3fPUYimsuAmSbqL1KnuwZ8',
        'Cet3t77x2BBVSmiEFm8ZPoDSngbpso2RuWPL79Ky7SpA',
        'A5ANHizfayJUDBSwV5Cm7CNXCj6E6AAda49wzzdYPons',
        '8NBEbxLknGv5aRYefFrW2qFXoDZyi9fSHJNiJRvEcMBE',
        'BY4StcU9Y2BpgH8quZzorg31EGE4L1rjomN8FNsCBEcx',
        'ETZY5TjMKdV2KdHVmUNTN56pWhMc8TyjrXtQ7YexDCmG',
        '2E1UKoiiZPwsp4vn6tUh5k61kG2UqYpT7oBrFaJUJXXd',
        'FxteHmLwG9nk1eL4pjNve3Eub2goGkkz6g6TbvdmW46a',
        'CdkLi5GK8kGTNmHCTe1dem2dXxgU2V2Yxh5s4xPuk9UY',
        '3Nvb6UeEMVLf9DsehhqT8B5SNHrNLEpHdf42nXi9aLK8',
        '3gd3dqgtJ4jWfBfLYTX67DALFetjc5iS72sCgRhCkW2u',
        'BbHG9GvPActFGogv3iNrpDAj4qpXr8t3jF16uGxXcKci',
        'AeBwztwXScyNNuQCEdhS54wttRQrw3Nj1UtqddzB4C7b',
        '2ojv9BAiHUrvsm9gxDe7fJSzbNZSJcxZvf8dqmWGHG8S',
        'i57ExrKB2i4mSgjSuq2xz617mQXmu33WG2WEYypmdvX',
        'ASTyfSima4LLAdDgoFGkgqoKowG1LZFDr9fAQrg7iaJZ',
        '4DgunMfBb19GaMZ1Z48oqcymZ4eBA4v5SUdRnapzj66G',
        'HXsKP7wrBWaQ8T2Vtjry3Nj3oUgwYcqq9vrHDM12G664',
        'DRpbCBMxVnDK7maPM5tGv6MvB3v1sRMC86PZ8okm21hy',
        '88xTWZMeKfiTgbfEmPLdsUCQcZinwUfk25EBQZ21XMAZ',
        'Fe7SEekiKygziaEGKxsDsgLVzrCfNvVBvAYsaJBwFA8s',
        '5bJcc9eb2XE7mqcET2xDuAdMGuXWybb4YPmAHLjKLhQG',
        'H8z2yZcrKo7ngiMz3Vsuw823nYo11qdCqs3sJDDjeTdD',
        'H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS',
        '2AQdpHJ2JpcEgPiATUXjQxA8QmafFegfQwSLWSprPicm',
        'GJRs4FwHtemZ5ZE9x3FNvJ8TMwitKTh21yxdRPqn7npE',
        'ByuLjnBU9Ug3pNmL3R8tMwQ1V7KpSfb7pZuZjJiJmTKY',
        'AC5RDfQFmDS1deWZos921JfqscXdByf8BKHs5ACWjtW2',
        '28nYGHJyUVcVdxZtzKByBXEj127XnrUkrE3VaGuWj1ZU',
        '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1',
        'D89hHJT5Aqyx1trP6EnGY9jJUB3whgnq3aUvvCqedvzf',
        '5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9',
        'E1EfU3iKUS16mB2vdgj6mi3ssV32dm2Pxh7W74XxKuYu',
        'BmFdpraQhkiDQE6SnfG5omcA1VwzqfXrwtNYBwWTymy6',
        'FWznbcNXWQuHTawe9RxvQ2LdCENssh12dsznf4RiouN5',
        'Habp5bncMSsBC3vkChyebepym5dcTNRYeg2LVG464E96',
        '5ndLnEYqSFiA5yUFHo6LVZ1eWc6Rhh11K5CfJNkoHEPs',
        'A77HErqtfN1hLLpvZ9pCtu66FEtM8BveoaKbbMoZ4RiR',
        '8mowmVCEewZ9W2cEaQyQeQEeSxhGr1hvRviLwozwNtBt',
        '96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5',
        'HFqU5x63VTqvQss8hp11i4wVV8bD44PvwucfZ2bU7gRe',
        'Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY',
        'ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49',
        'DfXygSm4jCyNCybVYYK6DwvWqjKee8pbDmJGcLWNDXjh',
        'ADuUkR4vqLUMWXxW9gh6D6L8pMSawimctcNZ5pGwDcEt',
        'DttWaMuVvTiduZRnguLF7jNxTgiMBZ1hyAumKUiL2KRL',
        '3AVi9Tg9Uo68tJfuvoKvqKNWKkC5wPdSSdeBnizKZ6jT',
        'GZctHpWXmsZC1YHACTGGcHhYxjdRqQvTpYkb9LMvxDib',
        '9eZbWiHsPRsxLSiHxzg2pkXsAuQMwAjQrda7C7e21Fw6',
        'NexTbLoCkWykbLuB1NkjXgFWkX9oAtcoagQegygXXA2',
        'nextBLoCkPMgmG8ZgJtABeScP35qLa2AMCNKntAP7Xc',
        'NextbLoCkVtMGcV47JzewQdvBpLqT9TxQFozQkN98pE',
        'NEXTbLoCkB51HpLBLojQfpyVAMorm3zzKg7w9NFdqid',
        'NeXTBLoCKs9F1y5PJS9CKrFNNLU1keHW71rfh7KgA1X',
        'DSzLJLUQD55sxaCsJBHLFSV1SYngMmT7oY8rLpFhyGgb',
        'bXr9MyoUAaGusQZ4gaUPmSZByHAV7RRGr1FhCW5tFh8',
        'DCdTPyDbXNHrmdv4ZyPPzEfY4mPAqH4hDPtowAteoNgv',
        'bxrAptB5ZpZBhoLedJpoGWY5hBjjt3zvVBr2323Rrq6',
        'bXrKVQy7ioxnava8tfpnB77mnV5S75R6icpDVyoZvTd',
        '9kijdMTzHME3jWVBxqwNqXRJ1FUcahrL48jTLycLgVJA',
        'FZ1ZkY6uk1HKhc38sHEdrxxBZVuguJpnHgRXGn1VEg8a',
        'oPaLTmyvoUhW26QCMwLA5JNUeBYy72PDpFoXQF8SeX4',
        '7emL18Bnve7wbYE9Az7vYJjikxN6YPU81igf6rVU5FN8',
        'Haz7b47sZBpxh9SwggGndN3fAyNQ1S949BPdxWXS3ab6',
        'RuBYsjLeJYtWXbabcxPbNcbbFXQvMLrJGutpcqVRomz',
        'DTSUkYHd2e9P2HLyZfbLarsbDdPhQUhZnWjRYuJZQRC8',
        'oPaLtitM6cwpFVzP2rDhLsJLdY2vcbuZiJJyD1TFUKs',
        'FugJZepeGfh1Ruunhep19JC4F3Hr2FL3oKUMezoK8ajp',
        'rubyWZkfnjG716rx69n2oCAhevVZaMRQunir9VQcY2E',
        '5VCwKtCXgCJ6kit5FybXjvriW3xELsFDhYrPSqtJNmcD',
        'G9X7F4JzLzbSGMCndiBdWNi5YzZZakmtkdwq7xS3Q3FE',
        '5BCgqYg51CANe8qUMPYWJsqRA4Y8HnyfmvkoJxcEmQfY',
        'RBHdGVfDfMjfU6iUfCb1LczMJcQLx7hGnxbzRsoDNvx',
        '97UQvPXbadGSsVaGuJCBLRm3Mkm7A5DVJ2HktRzrnDTB',
        'FpwQQhQQoEaVu3WU2qZMfF1hx48YyfwsLoRgXG83E99Q',
        'AobVSwdW9BbpMdJvTqeCN4hPAmh4rHm7vwLnQ5ATSyrS',
        'GZL4NyJh4Cg6n3W4sDqqc8GFHrZ6gBKBmGEBmTAiHkAN',
        '6dUaYX9Z6aQPY66BgD4yzu1saifGAZLrhQqF9BugJxJ1',
        '4Ri6Rd7zN6M6H8jF3vPc6MqnmFioVcPaizZt3crLVGXd',
        'HBxZShcE86UMmF93KUM8eWJKqeEXi5cqWCLYLMMhqMYm',
        'AosAm7jEdS1UGC42RZeyrfndfW1EXyDL1gJZMpCngsiz',
        '6FEVkH17P9y8Q9aCkDdPcMDjvj7SVxrTETaYEm8f51Jy',
        'D5jx4wmxuPz18hqmgpCMLGVq3uSksCafCp5xjVe1nw8p',
        'nEXTBLockYgngeRmRrjDV31mGSekVPqZoMGhQEZtPVG',
        '6qkh2JcHt3ctFeiL4HBn1e9NU5aPw25XNhtgEv6ZCJ4U',
        '5F1seMKUqSNhv45f6FhB2cFmgJbk8U1avJw7M6TexUq1',
        '8YxUm2CgA67gSxu3Vdeij1cEpfbVRurCFHQnUC2sytFz',
        '2DtqsL3RQsY8akQMm3GmNLH6NQMerCDcV2ifByx5TEGg',
        '6TFv5atgoCaPaFXxFip6SFgBL2BJEhUhP4fv4CL5dsS8',
        '2Kr5MG6mkBXWUGXkYVJxmgSR5sLaFmkkHGEQDUujmNKS',
        'neXtBLock1LeC67jYd1QdAa32kbVeubsfPNTJC1V5At',
        'TEMPaMeCRFAS9EKF53Jd6KpHxgL47uWLcpFArU1Fanq',
        'noz3jAjPiHuBPqiSPkkugaJDkJscPuRhYnSpbi8UvC4',
        'noz3str9KXfpKknefHji8L1mPgimezaiUyCHYMDv1GE',
        'noz6uoYCDijhu1V7cutCpwxNiSovEwLdRHPwmgCGDNo',
        'noz9EPNcT7WH6Sou3sr3GGjHQYVkN3DNirpbvDkv9YJ',
        'nozc5yT15LazbLTFVZzoNZCwjh3yUtW86LoUyqsBu4L',
        'nozFrhfnNGoyqwVuwPAW4aaGqempx4PU6g6D9CJMv7Z',
        'nozievPk7HyK1Rqy1MPJwVQ7qQg2QoJGyP71oeDwbsu',
        'noznbgwYnBLDHu8wcQVCEw6kDrXkPdKkydGJGNXGvL7',
        'nozNVWs5N8mgzuD3qigrCG2UoKxZttxzZ85pvAQVrbP',
        'nozpEGbwx4BcGp6pvEdAh1JoC2CQGZdU6HbNP1v2p6P',
        'nozrhjhkCr3zXT3BiT4WCodYCUFeQvcdUkM7MqhKqge',
        'nozrwQtWhEdrA6W8dkbt9gnUaMs52PdAv5byipnadq3',
        'nozUacTVWub3cL4mJmGCYjKZTnE9RbdY5AP46iQgbPJ',
        'nozWCyTPppJjRuw2fpzDhhWbW355fzosWSzrrMYB1Qk',
        'nozWNju6dY353eMkMqURqwQEoM3SFgEKC6psLCSfUne',
        'nozxNBgWohjR75vdspfxR5H9ceC7XXH99xpxhVGt3Bb',
        '11111111111111111111111111111111',
      ];

      const whitelistedWalletEntities = await Promise.all(
        walletAddresses.map(async (address) => {
          const wallet = new WhitelistedWallet();
          wallet.accountAddress = address.trim();
          return wallet;
        }),
      );

      await this.bulkCreateEntity(whitelistedWalletEntities, this.WhitelistedWalletRepository);
    } catch (error) {
      asyncLogger.error(`Error while creating initial Whitelist: ${error}`);
    }
  }

  public async addAccountToCache(
    token: string,
    account: string,
    keyAccount?: string,
  ): Promise<void> {
    if (keyAccount) {
      this.addAccountToBlacklistTracker(token, account, keyAccount);

      if (!this.accsCache.has(account)) {
        this.accsCache.set(account, 0);
      }

      if (!(token in this.accs)) {
        this.accs[token] = new Set<string>();
      }

      asyncLogger.info(`${keyAccount} -> ${account}`);

      if (this.accs[token].has(account)) {
        const currentCount = this.accsCache.get(account) ?? 0;
        this.accsCache.set(account, currentCount + 1);
        asyncLogger.info(`Already has this account in cache: ${account}`);
      } else {
        this.accs[token].add(account);
      }

      for (const [key, value] of this.accsCache.entries()) {
        if (value >= 3) {
          const isBlacklisted = await this.isWalletOnBlacklist(key);
          if (!isBlacklisted) {
            const added = await this.addWalletToBlacklist(key);
            if (added) {
              asyncLogger.info(`Account ${key} got blacklisted.`);
              await this.findAndLogRelations(token, account);
            }
          }
        }
      }
    }
  }

  private addAccountToBlacklistTracker(token: string, account: string, keyAccount: string) {
    const keyAccountsMap = this.blacklistTracker.get(token) || new Map<string, Array<string>>();

    const accounts = keyAccountsMap.get(keyAccount) || [];

    accounts.push(account);

    keyAccountsMap.set(keyAccount, accounts);

    this.blacklistTracker.set(token, keyAccountsMap);
  }

  private async findAndLogRelations(token: string, account: string) {
    const keyAccountsMap = this.blacklistTracker.get(token);

    const relatedAccounts = new Array<Array<string>>();

    keyAccountsMap.forEach((accounts, keyAccount) => {
      if (accounts.includes(account)) {
        relatedAccounts.push([keyAccount, ...accounts]);
      }
    });

    asyncLogger.info('Found relation:');

    for (const related of relatedAccounts) {
      asyncLogger.info(related.join(' -> '));
      const uniqueWallets = [...new Set(related)];

      for (const wallet of uniqueWallets) {
        await this.addWalletToBlacklist(wallet);
        asyncLogger.info(`Added related wallet: ${wallet} to blacklist.`);
      }
    }
  }
}

class AccountsMonitor {
  private kafkaConsumer: any;

  constructor() {
    this.initKafkaConsumer();
  }

  private async initKafkaConsumer() {
    const kafka = new Kafka(kafkaConfig);

    this.kafkaConsumer = kafka.consumer({ groupId: 'accounts-monitor' });

    await this.kafkaConsumer.connect();
    await this.kafkaConsumer.subscribe({ topic: 'accountsTopic', fromBeginning: true });

    await this.kafkaConsumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        const msg = JSON.parse(message.value?.toString());

        const mintAddress: string = msg.mintAddress;
        const account: string = msg.account;
        const keyAccount: string = msg.keyAccount;

        blacklistHandler.addAccountToCache(mintAddress, account, keyAccount);
        asyncLogger.info(`Received information from blocksMonitor: ${JSON.stringify(msg)}`);
      },
    });

    asyncLogger.info(
      'accountsMonitor Kafka consumer connected and listening for messages on blocksTopic.',
    );
  }
}

export const blacklistHandler = new BlacklistHandler();
export const accountsMonitor = new AccountsMonitor();
