const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("modlogs")
    .setDescription("View recent moderation records.")
    .addUserOption(option =>
      option.setName("user").setDescription("Optional member to filter")
    ),

  async execute(interaction, client, db) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({
        content: "You need **Moderate Members** permission.",
        ephemeral: true
      });
    }

    const target = interaction.options.getUser("user");
    const records = (db.modlogs || [])
      .filter(record =>
        record.guildId === interaction.guild.id &&
        (!target || record.userId === target.id)
      )
      .slice(-10)
      .reverse();

    if (!records.length) {
      return interaction.reply({
        content: "No saved moderation log entries found. Warnings are currently recorded separately.",
        ephemeral: true
      });
    }

    const lines = records.map(record =>
      `**${record.action}** — <@${record.userId}>\nReason: ${record.reason}\nModerator: ${record.moderator} • ${new Date(record.at).toLocaleString()}`
    );

    return interaction.reply({
      content: `Recent moderation records:\n\n${lines.join("\n\n")}`,
      allowedMentions: { parse: [] },
      ephemeral: true
    });
  }
};