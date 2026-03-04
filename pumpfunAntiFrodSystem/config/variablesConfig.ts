import * as TOML from '@iarna/toml';
import { readFileSync } from 'fs';
import { join } from 'path';

function readConfig() {
  const tomlPath = join(__dirname, 'userConfig.toml');
  const tomlString = readFileSync(tomlPath, 'utf-8');
  return TOML.parse(tomlString) as any;
}

const configManager = {
  _getConfig() {
    return readConfig();
  },

  get rpcUrl(): string {
    return this._getConfig().nodes?.rpc_url || '';
  },

  get grpcUrl(): string {
    return this._getConfig().nodes?.grpc_url || '';
  },

  get backupRpcUrl(): string {
    return this._getConfig().nodes?.backup_rpc_url || '';
  },

  get backupGrpcUrl(): string {
    return this._getConfig().nodes?.backup_grpc_url || '';
  },

  get cacheExpirationMin(): number {
    return this._getConfig().time?.cache_expiration_min || 0;
  },

  get bondingCurvePercentage(): number {
    return this._getConfig().time?.bonding_curve_percent || 10;
  },

  get tokenPricesFetchingMin(): number {
    return this._getConfig().time?.token_prices_fetching_min || 10;
  },

  get pricesAPI(): string {
    return this._getConfig().api?.price_api || '';
  },
};

export const {
  rpcUrl,
  grpcUrl,
  backupRpcUrl,
  backupGrpcUrl,
  cacheExpirationMin,
  tokenPricesFetchingMin,
  pricesAPI,
  bondingCurvePercentage,
} = configManager;
