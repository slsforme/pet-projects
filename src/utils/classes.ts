import Client, { SubscribeRequest, SubscribeUpdate } from '@triton-one/yellowstone-grpc';

import { asyncLogger, backupClient, client } from '../../config/appConfig';

import { backupGrpcUrl, grpcUrl } from '../../config/variablesConfig';

export class GrpcStreamManager {
  protected client: Client;
  protected stream: any;
  protected isConnected: boolean = false;
  protected reconnectAttempts: number = 0;
  protected readonly maxReconnectAttempts: number = 1;
  protected readonly reconnectInterval: number = 1000;
  protected readonly connectionTimeout: number = 3000;
  protected readonly dataHandler: (data: any) => void;

  constructor(dataHandler: (data: any) => void) {
    this.client = client;
    this.dataHandler = dataHandler;
    this.handleMainClient();
  }

  async connect(subscribeRequest: SubscribeRequest): Promise<void> {
    try {
      const isEndpointResponsive = await this.pingEndpoint();
      if (!isEndpointResponsive) {
        throw new Error('Endpoint not responsive');
      }

      const connectionPromise = this.establishConnection();
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Connection timeout')), this.connectionTimeout);
      });

      this.stream = await Promise.race([connectionPromise, timeoutPromise]);
      this.isConnected = true;
      this.reconnectAttempts = 0;

      this.stream.on('data', this.handleData.bind(this));
      this.stream.on('error', this.handleError.bind(this));
      this.stream.on('end', () => this.handleDisconnect(subscribeRequest));
      this.stream.on('close', () => this.handleDisconnect(subscribeRequest));

      await this.write(subscribeRequest);
      this.startPing();
    } catch (error) {
      asyncLogger.error(`Connection error: ${error}`);
      await this.reconnect(subscribeRequest);
    }
  }

  async initialize(): Promise<void> {
    const resetRequest: SubscribeRequest = {
      slots: {},
      accounts: {},
      transactions: {
        pumpfun: {
          accountInclude: [],
          accountExclude: [],
          accountRequired: [],
        },
      },
      blocks: {},
      blocksMeta: {},
      accountsDataSlice: [],
      entry: {},
      ping: { id: 0 },
    };

    if (this.isConnected && this.stream) {
      this.stream.end();
      this.isConnected = false;
    }

    // Reconnect with reset filters
    await this.connect(resetRequest);
  }

  protected async establishConnection(): Promise<any> {
    return this.client.subscribe();
  }

  protected async pingEndpoint(): Promise<boolean> {
    const endpoint = this.client === client ? grpcUrl : backupGrpcUrl;
    try {
      const pingTimeout: number = 1000;
      const pingPromise = this.client.getLatestBlockhash();
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Ping timeout')), pingTimeout);
      });

      await Promise.race([pingPromise, timeoutPromise]);
      return true;
    } catch (error) {
      asyncLogger.info(`${endpoint} is not responsive`);
      return false;
    }
  }

  protected async handleMainClient() {
    setInterval(async () => {
      try {
        const pingTimeout: number = 1000;
        const pingPromise = await this.client.getBlockHeight();
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Ping timeout')), pingTimeout);
        });

        await Promise.race([pingPromise, timeoutPromise]);
        this.client = this.client === backupClient ? client : this.client;
      } catch (error) {
        asyncLogger.info(`${grpcUrl} is not responsive yet.`);
        asyncLogger.error(`Error: ${error}`);
      }
    }, 1000);
  }

  protected async write(req: SubscribeRequest): Promise<void> {
    return new Promise((resolve, reject) => {
      this.stream.write(req, (err: any) => (err ? reject(err) : resolve()));
    });
  }

  protected async reconnect(subscribeRequest: SubscribeRequest): Promise<void> {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      asyncLogger.warn('Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    asyncLogger.info(`Reconnecting... Attempt ${this.reconnectAttempts}`);

    setTimeout(
      async () => {
        try {
          this.client = this.client === client ? backupClient : client;
          await this.connect(subscribeRequest);
        } catch (error) {
          asyncLogger.error(`Reconnection failed: ${error}`);
          await this.reconnect(subscribeRequest);
        }
      },
      this.reconnectInterval * Math.min(this.reconnectAttempts, 5),
    );
  }

  protected startPing(): void {
    setInterval(() => {
      if (this.isConnected) {
        this.write({
          ping: { id: 1 },
          accounts: {},
          accountsDataSlice: [],
          transactions: {},
          blocks: {},
          blocksMeta: {},
          entry: {},
          slots: {},
        }).catch(asyncLogger.error);
      }
    }, 30000);
  }

  protected handleData(data: SubscribeUpdate): void {
    try {
      this.dataHandler(data);
    } catch (error) {
      asyncLogger.error(`Error processing data: ${error}`);
    }
  }

  protected handleError(error: any): void {
    asyncLogger.error(`Stream error: ${error}`);
    this.isConnected = false;
  }

  protected handleDisconnect(subscribeRequest: SubscribeRequest): void {
    asyncLogger.info(`Stream disconnected`);
    this.isConnected = false;
    this.reconnect(subscribeRequest);
  }
}
