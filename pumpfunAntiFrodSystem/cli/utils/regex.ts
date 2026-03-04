export async function validateDataWithRegex(data: string, regex: RegExp): Promise<boolean> {
  return regex.test(data);
}
