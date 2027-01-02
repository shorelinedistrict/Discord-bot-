const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("infractions")
    .setDescription("Record or review a member's staff infractions.")
    .addSubcommand(subcommand =>
      subcommand
        .setName("issue")
        .setDescription("Record an infraction against a member.")
        .addUserOption(option =>
          option.setName("user").setDescription("Member receiving the infraction").setRequired(true))
        .addStringOption(option =>
          option.setName("type").setDescription("Infraction type").setRequired(true)
            .addChoices(
              { name: "Warning", value: "Warning" },
              { name: "Strike", value: "Strike" },
              { name: "Suspension", value: "Suspension" },
              { name: "Other", value: "Other" }
            ))
        .addStringOption(option =>
          option.setName("reason").setDescription("Reason for the infraction").setRequired(true).setMaxLength(500)))
    .addSubcommand(subcommand =>
      subcommand
        .setName("view")
        .setDescription("View a member's recorded infractions.")
        .addUserOption(option =>
          option.setName("user").setDescription("Member to review").setRequired(true))),

  async execute(interaction, client, db, saveData) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: "You need **Moderate Members** permission to manage infractions.", ephemeral: true });
    }

    const action = interaction.options.getSubcommand();
    const user = interaction.options.getUser("user", true);
    const key = `${interaction.guild.id}:${user.id}`;

    if (action === "issue") {
      if (user.bot) {
        return interaction.reply({ content: "Infractions can only be recorded for server members.", ephemeral: true });
      }

      const type = interaction.options.getString("type", true);
      const reason = interaction.options.getString("reason", true).trim();
      db.infractions ||= {};
      db.infractions[key] ||= [];
      db.infractions[key].push({
        type,
        reason,
        moderator: interaction.user.tag,
        moderatorId: interaction.user.id,
        at: new Date().toISOString()
      });
      saveData();

      return interaction.reply({
        content: `**INFRACTION RECORDED**\nMember: <@${user.id}>\nType: **${type}**\nReason: ${reason}\nRecorded by: <@${interaction.user.id}>\nTotal recorded: **${db.infractions[key].length}**`,
        allowedMentions: { users: [user.id, interaction.user.id], parse: [] }
      });
    }

    const entries = db.infractions?.[key] || [];
    if (!entries.length) {
      return interaction.reply({ content: `No recorded infractions for **${user.tag}**.`, ephemeral: true });
    }

    const recent = entries.slice(-10);
    const startNumber = entries.length - recent.length + 1;
    const lines = recent.map((entry, index) =>
      `**${startNumber + index}. ${entry.type}** — ${entry.reason}\nModerator: ${entry.moderator} • ${new Date(entry.at).toLocaleDateString()}`
    );

    return interaction.reply({
      content: `**INFRACTION HISTORY: ${user.tag}**\nTotal recorded: **${entries.length}**\n\n${lines.join("\n\n")}`,
      ephemeral: true
    });
  }
};
