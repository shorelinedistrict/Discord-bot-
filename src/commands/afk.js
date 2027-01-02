const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("afk")
    .setDescription("Set or update your AFK status.")
    .addStringOption(option =>
      option.setName("reason")
        .setDescription("Why you are away (shown when someone pings you).")
        .setMaxLength(500)
        .setRequired(true))
    .addStringOption(option =>
      option.setName("reply")
        .setDescription("Custom message people will see when they ping you.")
        .setMaxLength(500)
        .setRequired(false)),

  async execute(interaction, client, db, saveData) {
    if (!interaction.guild) {
      return interaction.reply({ content: "AFK status can only be set inside a server.", ephemeral: true });
    }

    const reason = interaction.options.getString("reason", true).trim();
    const reply = interaction.options.getString("reply")?.trim() || "I'm currently away and may not respond right away.";

    if (!reason) {
      return interaction.reply({ content: "Please provide an AFK reason.", ephemeral: true });
    }

    db.afkUsers ||= {};
    db.afkUsers[interaction.guild.id] ||= {};
    db.afkUsers[interaction.guild.id][interaction.user.id] = {
      reason,
      reply,
      since: Date.now()
    };

    saveData();

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle("AFK Status Enabled")
      .setDescription("Your AFK status is now active. It will automatically clear when you send a message.")
      .addFields(
        { name: "Reason", value: reason },
        { name: "Message shown to people who ping you", value: reply }
      )
      .setFooter({ text: "Shoreline District • AFK System" })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
};
