const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("embed")
    .setDescription("Send a custom professional embed.")
    .addStringOption(option =>
      option.setName("title")
        .setDescription("Embed title")
        .setRequired(true)
        .setMaxLength(256)
    )
    .addStringOption(option =>
      option.setName("message")
        .setDescription("Embed text")
        .setRequired(true)
        .setMaxLength(4000)
    )
    .addStringOption(option =>
      option.setName("color")
        .setDescription("Hex color, e.g. 0B1F3A")
        .setMaxLength(6)
    ),

  async execute(interaction) {
    // Acknowledge immediately so Discord does not show "The application did not respond".
    await interaction.deferReply({ ephemeral: true });

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.editReply({
        content: "You need the Manage Messages permission to use this command."
      });
    }

    const title = interaction.options.getString("title", true);
    const message = interaction.options.getString("message", true);
    const rawColor = interaction.options.getString("color") || "0B1F3A";
    const normalizedColor = rawColor.replace(/^#/, "");

    if (!/^[0-9A-Fa-f]{6}$/.test(normalizedColor)) {
      return interaction.editReply({
        content: "Invalid color. Enter a six-digit hex color, such as 0B1F3A."
      });
    }

    if (!interaction.channel || !interaction.channel.isTextBased() || !interaction.channel.send) {
      return interaction.editReply({
        content: "I can't send an embed in this channel."
      });
    }

    const embed = new EmbedBuilder()
      .setColor(parseInt(normalizedColor, 16))
      .setTitle(title)
      .setDescription(message)
      .setFooter({ text: "Shoreline District" })
      .setTimestamp();

    try {
      await interaction.channel.send({ embeds: [embed] });
      return interaction.editReply({ content: "Your embed was posted successfully." });
    } catch (error) {
      console.error("Embed command failed:", error);
      return interaction.editReply({
        content: "I couldn't post the embed. Check that I have View Channel, Send Messages, and Embed Links permissions."
      });
    }
  }
};
