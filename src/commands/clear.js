const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder().setName("clear").setDescription("Bulk-delete recent messages (up to 100).")
    .addIntegerOption(o => o.setName("amount").setDescription("Number of messages to delete").setRequired(true).setMinValue(1).setMaxValue(100)),
  async execute(i) {
    if (!i.inGuild()) return i.reply({ content: "This command can only be used in a server.", ephemeral: true });
    if (!i.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) return i.reply({ content: "You need **Manage Messages** permission.", ephemeral: true });
    const botMember = await i.guild.members.fetchMe();
    if (!botMember.permissionsIn(i.channel).has(PermissionFlagsBits.ManageMessages)) return i.reply({ content: "I need **Manage Messages** permission in this channel.", ephemeral: true });
    if (!i.channel?.bulkDelete) return i.reply({ content: "This command only works in a standard text channel.", ephemeral: true });
    const amount = i.options.getInteger("amount", true);
    await i.deferReply({ ephemeral: true });
    try {
      const deleted = await i.channel.bulkDelete(amount, true);
      return i.editReply(`🧹 Deleted ${deleted.size} recent messages. Messages older than 14 days are skipped by Discord.`);
    } catch (error) {
      console.error("Clear command failed:", error);
      return i.editReply("I could not delete those messages. Check channel permissions and try again.");
    }
  }
};
