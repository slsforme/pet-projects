export function getReadableDate(date: Date): string {
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  const year = date.getFullYear();
  const month = months[date.getMonth()];
  const day = date.getDate();

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${year} ${month} ${day} ${hours}:${minutes}:${seconds}`;
}

export function createNewExpirationDate(oldExpirationDate: Date, days: number) {
  return new Date(oldExpirationDate.getTime() + days * 24 * 60 * 50 * 1000);
}
