const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder().setName("unlock").setDescription("Unlock this channel for @everyone."),
  async execute(i) {
    if (!i.inGuild()) return i.reply({ content: "This command can only be used in a server.", ephemeral: true });
    if (!i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) return i.reply({ content: "You need **Manage Channels** permission.", ephemeral: true });
    const botMember = await i.guild.members.fetchMe();
    if (!botMember.permissionsIn(i.channel).has(PermissionFlagsBits.ManageChannels)) return i.reply({ content: "I need **Manage Channels** permission in this channel.", ephemeral: true });
    await i.deferReply({ ephemeral: true });
    try {
      await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: null, AddReactions: null }, { reason: `Channel unlocked by ${i.user.tag}` });
      return i.editReply("🔓 Channel unlocked; @everyone's channel defaults restored.");
    } catch (error) {
      console.error("Unlock command failed:", error);
      return i.editReply("I could not unlock this channel. Check my channel permissions.");
    }
  }
};
