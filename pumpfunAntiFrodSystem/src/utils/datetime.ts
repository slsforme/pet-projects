import { cacheExpirationMin } from '../../config/variablesConfig';

export async function getExpirationTime(): Promise<Date> {
  const expirationTime: Date = new Date();
  expirationTime.setMinutes(expirationTime.getMinutes() + cacheExpirationMin);
  return expirationTime;
}
