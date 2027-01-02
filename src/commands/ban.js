const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const { addModLog } = require("../utils/modlogs");

module.exports = {
  data: new SlashCommandBuilder().setName("ban").setDescription("Ban a member from the server.")
    .addUserOption(o => o.setName("user").setDescription("Member to ban").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason").setMaxLength(500)),
  async execute(i, client, db, saveData) {
    if (!i.inGuild()) return i.reply({ content: "This command can only be used in a server.", ephemeral: true });
    if (!i.memberPermissions?.has(PermissionFlagsBits.BanMembers)) return i.reply({ content: "You need **Ban Members** permission.", ephemeral: true });
    const user = i.options.getUser("user", true);
    const reason = (i.options.getString("reason") || "No reason provided").trim() || "No reason provided";
    if (user.id === i.user.id || user.id === i.client.user.id) return i.reply({ content: "You cannot ban yourself or the bot.", ephemeral: true });
    const member = await i.guild.members.fetch(user.id).catch(() => null);
    if (member && i.guild.ownerId !== i.user.id) {
      const actor = await i.guild.members.fetch(i.user.id);
      if (actor.roles.highest.comparePositionTo(member.roles.highest) <= 0) return i.reply({ content: "You can only ban members below your highest role.", ephemeral: true });
    }
    const botMember = await i.guild.members.fetchMe();
    if (!botMember.permissions.has(PermissionFlagsBits.BanMembers) || (member && !member.bannable)) return i.reply({ content: "I cannot ban this member. Check my Ban Members permission and role hierarchy.", ephemeral: true });
    await i.deferReply({ ephemeral: true });
    try {
      await i.guild.members.ban(user.id, { reason: `${reason} | Moderator: ${i.user.tag}` });
      addModLog(db, { guildId: i.guild.id, userId: user.id, action: "Ban", reason, moderator: i.user.tag, moderatorId: i.user.id });
      try { saveData(); } catch (saveError) {
        console.error("Ban succeeded but moderation log could not be saved:", saveError);
        return i.editReply(`🔨 **${user.tag}** was banned, but the moderation log could not be saved.\nReason: ${reason}`);
      }
      return i.editReply(`🔨 **${user.tag}** was banned.\nReason: ${reason}`);
    } catch (error) {
      console.error("Ban command failed:", error);
      return i.editReply("The ban failed. Check the bot's permissions, role hierarchy, and audit-log access.");
    }
  }
};
