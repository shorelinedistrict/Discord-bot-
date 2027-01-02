const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder().setName("lock").setDescription("Lock this channel for @everyone."),
  async execute(i) {
    if (!i.inGuild()) return i.reply({ content: "This command can only be used in a server.", ephemeral: true });
    if (!i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) return i.reply({ content: "You need **Manage Channels** permission.", ephemeral: true });
    const botMember = await i.guild.members.fetchMe();
    if (!botMember.permissionsIn(i.channel).has(PermissionFlagsBits.ManageChannels)) return i.reply({ content: "I need **Manage Channels** permission in this channel.", ephemeral: true });
    await i.deferReply({ ephemeral: true });
    try {
      await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: false, AddReactions: false }, { reason: `Channel locked by ${i.user.tag}` });
      return i.editReply("🔒 Channel locked for @everyone.");
    } catch (error) {
      console.error("Lock command failed:", error);
      return i.editReply("I could not lock this channel. Check my channel permissions.");
    }
  }
};
