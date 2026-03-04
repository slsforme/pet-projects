import { BaseEntity, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
@Index(['accountAddress'], { unique: true })
export class BlacklistedWallet extends BaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    unique: true,
  })
  accountAddress: string;

  @Column()
  timestamp: Date;
}

@Entity()
@Index(['accountAddress'], { unique: true })
export class WhitelistedWallet extends BaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    unique: true,
  })
  accountAddress: string;
}

@Entity()
@Index(['discordID'], { unique: true })
export class AuthToken extends BaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    unique: true,
  })
  discordID: string;

  @Column({
    unique: true,
  })
  token: string;

  @Column()
  expirationDate: Date;

  @Column({
    unique: true,
  })
  ip: string;
}

@Entity()
export class User extends BaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  password: string;

  @Column()
  salt: string;
}

@Entity()
export class Configuration extends BaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  rpcURL: string;

  @Column()
  grpcURL: string;

  @Column()
  backupRpcURL: string;

  @Column()
  backupGrpcURL: string;

  @Column()
  currenciesPricesAPIURL: string;

  @Column()
  backupCurrenciesPricesAPIURL: string;

  @Column()
  tokensCacheTimeout: number;

  @Column()
  maxBondingCurvePercent: number;

  @Column()
  currenciesPricesFetchingTimeout: number;
}
