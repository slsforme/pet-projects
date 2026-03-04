import { input } from '@inquirer/prompts';
import { bold, underline } from 'colorette';
import readline from 'readline';
import { AuthToken } from '../../db/models/entity';
import { isAccountAddressValid } from '../../src/utils/pubkey';
import { getReadableDate } from './datetime';
import { NumberConversionError } from './errors';
import { validateDataWithRegex } from './regex';

export function exit() {
  console.log(bold('- Bye!'));
  process.exit(0);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function paginateAuthTokens(data: AuthToken[], pageSize = 5) {
  let currentPage = 0;
  const totalPages = Math.ceil(data.length / pageSize);

  function displayPage(page: number) {
    console.clear();
    const start = page * pageSize;
    const end = start + pageSize;
    const pageData = data.slice(start, end);

    console.log(bold(`Current Auth Tokens in System (Page ${page + 1}/${totalPages}):`));

    pageData.forEach((token: AuthToken) => {
      console.log('='.repeat(60) + '\n');
      console.log(bold(`Discord ID: ${token.discordID}`));
      console.log(bold(`Token: ${token.token}`));
      console.log(bold(`Expiration date: ${getReadableDate(new Date(token.expirationDate))}`));
      console.log(bold(`Whitelisted IP: ${token.ip}`));
      console.log('\n' + '='.repeat(60) + '\n'.repeat(2));
    });

    console.log(bold('Navigation:'));
    console.log('← Previous Page → Next Page | Q: Quit');
  }

  if (process.stdin.isTTY) {
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
  } else {
    console.error('Terminal is not TTY, keyboard navigation will not work');
    displayPage(0);
    return;
  }

  return new Promise<void>((resolve) => {
    const handleKeyPress = (str: string, key: any) => {
      if (key && key.name === 'left') {
        currentPage = Math.max(0, currentPage - 1);
        displayPage(currentPage);
      } else if (key && key.name === 'right') {
        currentPage = Math.min(totalPages - 1, currentPage + 1);
        displayPage(currentPage);
      } else if (key && (key.name === 'q' || (key.ctrl && key.name === 'c'))) {
        process.stdin.setRawMode(false);
        process.stdin.removeListener('keypress', handleKeyPress);
        process.stdin.pause();
        console.clear();
        resolve();
      }
    };

    process.stdin.on('keypress', handleKeyPress);
    process.stdin.resume(); 
    displayPage(currentPage);
  });
}

export async function inputData(message: string): Promise<string> {
  return (await input({ message: message })).trim();
}

export async function validateInput(
  message: string,
  regex: RegExp,
  errorMessage: string = bold('Invalid input. Try again'),
): Promise<string> {
  while (true) {
    const input = await inputData(message);
    if (validateDataWithRegex(input, regex)) {
      return input;
    }
    console.log(bold(underline(errorMessage)));
  }
}

export async function validateSolanaAddressInput(
  message: string
): Promise<string> {
  while (true) {
    const input = await inputData(message);
    if (await isAccountAddressValid(input)) {
      return input;
    }
    console.log(bold(underline("Given Solana Address is Invalid. Try again")));
  }
}

export async function validDaysInput(): Promise<number> {
  while (true) {
    try {
      const daysInput = await input({
        message: 'Enter amount of Days: ',
      });

      const days = Number(daysInput);

      if (Number.isNaN(days)) {
        throw new NumberConversionError('Incorrent number');
      }

      if (days < 0) {
        throw new Error('Number cannot be below 0.');
      }

      return days;
    } catch (e) {
      if (e instanceof NumberConversionError) {
        console.log(bold('You typed number incorrectly. Try again.'));
      } else if (e instanceof Error) {
        console.log(bold(`Error: ${e.message}`));
      } else {
        console.log(bold('Error. Contact Developer'));
      }
    }
  }
}
