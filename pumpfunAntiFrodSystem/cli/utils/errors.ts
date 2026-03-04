export class NumberConversionError extends Error {
  constructor(value: unknown) {
    super(`Cannot convert '${value}' to Number`);
    this.name = 'NumberConversionError';
  }
}
