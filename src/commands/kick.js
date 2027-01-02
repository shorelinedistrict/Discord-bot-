const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const { addModLog } = require("../utils/modlogs");

module.exports = {
  data: new SlashCommandBuilder().setName("kick").setDescription("Kick a member from the server.")
    .addUserOption(o => o.setName("user").setDescription("Member to kick").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason").setMaxLength(500)),
  async execute(i, client, db, saveData) {
    if (!i.inGuild()) return i.reply({ content: "This command can only be used in a server.", ephemeral: true });
    if (!i.memberPermissions?.has(PermissionFlagsBits.KickMembers)) return i.reply({ content: "You need **Kick Members** permission.", ephemeral: true });
    const user = i.options.getUser("user", true);
    const reason = (i.options.getString("reason") || "No reason provided").trim() || "No reason provided";
    if (user.bot && user.id === i.client.user.id) return i.reply({ content: "I cannot kick myself.", ephemeral: true });
    if (user.id === i.user.id) return i.reply({ content: "You cannot kick yourself.", ephemeral: true });
    const member = await i.guild.members.fetch(user.id).catch(() => null);
    if (!member) return i.reply({ content: "That member is not in this server.", ephemeral: true });
    if (i.guild.ownerId !== i.user.id) {
      const actor = await i.guild.members.fetch(i.user.id);
      if (actor.roles.highest.comparePositionTo(member.roles.highest) <= 0) return i.reply({ content: "You can only kick members below your highest role.", ephemeral: true });
    }
    if (!member.kickable) return i.reply({ content: "I cannot kick this member. Check my Kick Members permission and role hierarchy.", ephemeral: true });
    await i.deferReply({ ephemeral: true });
    try {
      await member.kick(`${reason} | Moderator: ${i.user.tag}`);
      addModLog(db, { guildId: i.guild.id, userId: user.id, action: "Kick", reason, moderator: i.user.tag, moderatorId: i.user.id });
      try { saveData(); } catch (saveError) {
        console.error("Kick succeeded but moderation log could not be saved:", saveError);
        return i.editReply(`👢 **${user.tag}** was kicked, but the moderation log could not be saved.\nReason: ${reason}`);
      }
      return i.editReply(`👢 **${user.tag}** was kicked.\nReason: ${reason}`);
    } catch (error) {
      console.error("Kick command failed:", error);
      return i.editReply("The kick failed. Check the bot's permissions and role hierarchy.");
    }
  }
};
