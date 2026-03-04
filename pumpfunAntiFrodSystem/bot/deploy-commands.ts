import { REST, Routes, SlashCommandBuilder } from 'discord.js';
import config from './config';
import { asyncLogger } from '../config/appConfig';

const commands = [
  {
    name: 'register',
    description: 'Register your wallet for future payments.',
  },
  {
    name: 'purcase',
    description: 'Purchase API plan.',
  },
];

const rest = new REST({ version: '10' }).setToken(config.DISCORD_TOKEN);

(async () => {
  try {
    await rest.put(Routes.applicationGuildCommands(config.DISCORD_CLIENT_ID, config.GUILD_ID), {
      body: commands,
    });
    asyncLogger.info(`Successfully registered application commands.`);
  } catch (error) {
    asyncLogger.error(error);
  }
})();
