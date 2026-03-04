import { Client, Events, GatewayIntentBits } from 'discord.js';
import { asyncLogger } from '../config/appConfig';
import config from './config';
import AuthTokenStorageManager, { AuthToken } from 'api/authTokenStorageManager';
import { registrationModal } from './modals/registrationModal';

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
  ],
});

client.once(Events.ClientReady, (readyClient) => {
  asyncLogger.info(`Discord bot is ready! Logged in as ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'register') {
    await registrationModal(interaction);

    client.on('interactionCreate', async (interaction) => {
      try {
        if (interaction.isButton()) {
          const parts = interaction.customId.split('-');

          const action = parts[0];
          const userId = parts[3];

          if (action === 'Confirm') {
            const userInfo: AuthToken = {
              discordID: userId,
              token: null,
              expirationDate: null,
            };
            await AuthTokenStorageManager.addToken(userInfo);
            await interaction.reply(`Registration was successful!`);
            interaction.deferUpdate();
            return;
          } else if (action === 'Cancel') {
            await interaction.reply(`Registration cancelled.`);
            interaction.deferUpdate();
            return;
          }
        }
      } catch (error) {
        asyncLogger.error(`Error occurred while saving result of registration: ${error}`);
      }
    });
  }
});

client.login(config.DISCORD_TOKEN);
