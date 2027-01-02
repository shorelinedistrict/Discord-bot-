const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("promotion")
    .setDescription("Record a member promotion in Shoreline District.")
    .addUserOption(option =>
      option.setName("user").setDescription("Member being promoted").setRequired(true))
    .addStringOption(option =>
      option.setName("rank").setDescription("New rank or position").setRequired(true).setMaxLength(100))
    .addStringOption(option =>
      option.setName("reason").setDescription("Reason for the promotion").setRequired(true).setMaxLength(500)),

  async execute(interaction, client, db, saveData) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({ content: "You need **Manage Roles** permission to record promotions.", ephemeral: true });
    }

    const user = interaction.options.getUser("user", true);
    const rank = interaction.options.getString("rank", true).trim();
    const reason = interaction.options.getString("reason", true).trim();

    if (user.bot) {
      return interaction.reply({ content: "Promotions can only be recorded for server members.", ephemeral: true });
    }

    db.promotions ||= {};
    const key = `${interaction.guild.id}:${user.id}`;
    db.promotions[key] ||= [];
    db.promotions[key].push({
      rank,
      reason,
      moderator: interaction.user.tag,
      moderatorId: interaction.user.id,
      at: new Date().toISOString()
    });
    saveData();

    return interaction.reply({
      content: `**PROMOTION RECORDED**\nMember: <@${user.id}>\nNew rank: **${rank}**\nReason: ${reason}\nRecorded by: <@${interaction.user.id}>`,
      allowedMentions: { users: [user.id, interaction.user.id], parse: [] }
    });
  }
};
