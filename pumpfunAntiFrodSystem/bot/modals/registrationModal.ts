import {
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder,
  ModalSubmitInteraction,
  ButtonBuilder,
  ButtonStyle,
} from 'discord.js';

import { asyncLogger } from 'config/appConfig';

export async function registrationModal(interaction) {
  const modal = new ModalBuilder({
    custom_id: `User-Registration-${interaction.user.id}`,
    title: 'Account Registration',
  });

  const walletInput = new TextInputBuilder({
    custom_id: 'walletInput',
    label: 'Your SOL Wallet Address',
    style: TextInputStyle.Short,
  });

  const row = new ActionRowBuilder<TextInputBuilder>().addComponents(walletInput);

  modal.addComponents(row);

  await interaction.showModal(modal);

  const filter = (interaction: ModalSubmitInteraction) =>
    interaction.customId === `User-Registration-${interaction.user.id}`;

  interaction
    .awaitModalSubmit({ filter, time: 60_000 })
    .then((modalInteraction) => {
      const wallet = modalInteraction.fields.getTextInputValue('walletInput');

      const embed = new EmbedBuilder()
        .setColor('#0099ff')
        .setTitle('Registration Successful')
        .setDescription(
          `Check your information:\nYour Discord ID:\n${modalInteraction.user.id}Your wallet:\n${wallet}`,
        );

      const confirmButton = new ButtonBuilder()
        .setCustomId(`Confirm-Registration-User-${modalInteraction.user.id}`)
        .setLabel('Confirm')
        .setStyle(ButtonStyle.Primary);

      const cancelButton = new ButtonBuilder()
        .setCustomId(`Cancel-Registration-User-${modalInteraction.user.id}`)
        .setLabel('Cancel')
        .setStyle(ButtonStyle.Secondary);

      const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        confirmButton,
        cancelButton,
      );

      modalInteraction.reply({ embeds: [embed], components: [actionRow] });
    })
    .catch((error) => {
      asyncLogger.error(`Error occurred while showing Registration Modal Window: ${error}`);
    });
}
