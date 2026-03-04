/* Interfaces for Request & Response */
export interface CheckerRequestBody {
  /**
   * Request from Client should include only:
   * - Account Addresses
   */
  accountAddresses: string[];
}

export interface CheckerResponse {
  /**
   * Response from Server should include only:
   * - Status of Blacklist
   * - Message
   */
  blacklisted: boolean;
  message: string;
}

export interface DefaultResponse {
  message: string;
}

export interface EntitiesGetResponse<T> extends DefaultResponse {
  entities: T[];
}

export interface EntityGetResponse<T> extends DefaultResponse {
  entity: T;
}

export interface EntityPutResponse<T> extends DefaultResponse {
  entity: T;
}

export interface EntityDeleteResponse<T> extends DefaultResponse {
  entity: T;
}

export interface EntityPostResponse<T> extends DefaultResponse {
  entity: T;
}

export interface IAuthToken {
  ip: string;
  token: string;
  discordID: string;
  expirationDate: Date;
}
