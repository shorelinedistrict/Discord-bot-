const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const { addModLog } = require("../utils/modlogs");

module.exports = {
  data: new SlashCommandBuilder().setName("timeout").setDescription("Timeout a member for up to 28 days.")
    .addUserOption(o => o.setName("user").setDescription("Member to timeout").setRequired(true))
    .addIntegerOption(o => o.setName("minutes").setDescription("Duration in minutes (1-40320)").setRequired(true).setMinValue(1).setMaxValue(40320))
    .addStringOption(o => o.setName("reason").setDescription("Reason").setMaxLength(500)),
  async execute(i, client, db, saveData) {
    if (!i.inGuild()) return i.reply({ content: "This command can only be used in a server.", ephemeral: true });
    if (!i.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) return i.reply({ content: "You need **Moderate Members** permission.", ephemeral: true });
    const user = i.options.getUser("user", true);
    const minutes = i.options.getInteger("minutes", true);
    const reason = (i.options.getString("reason") || "No reason provided").trim() || "No reason provided";
    if (user.id === i.user.id || user.id === i.client.user.id) return i.reply({ content: "You cannot timeout yourself or the bot.", ephemeral: true });
    const member = await i.guild.members.fetch(user.id).catch(() => null);
    if (!member) return i.reply({ content: "That member is not in this server.", ephemeral: true });
    if (i.guild.ownerId !== i.user.id) {
      const actor = await i.guild.members.fetch(i.user.id);
      if (actor.roles.highest.comparePositionTo(member.roles.highest) <= 0) return i.reply({ content: "You can only timeout members below your highest role.", ephemeral: true });
    }
    if (!member.moderatable) return i.reply({ content: "I cannot timeout this member. Check my Moderate Members permission and role hierarchy.", ephemeral: true });
    await i.deferReply({ ephemeral: true });
    try {
      await member.timeout(minutes * 60000, `${reason} | Moderator: ${i.user.tag}`);
      addModLog(db, { guildId: i.guild.id, userId: user.id, action: `Timeout (${minutes}m)`, reason, moderator: i.user.tag, moderatorId: i.user.id });
      try { saveData(); } catch (saveError) {
        console.error("Timeout succeeded but moderation log could not be saved:", saveError);
        return i.editReply(`⏳ **${user.tag}** was timed out, but the moderation log could not be saved.\nReason: ${reason}`);
      }
      return i.editReply(`⏳ **${user.tag}** timed out for ${minutes} minute(s).\nReason: ${reason}`);
    } catch (error) {
      console.error("Timeout command failed:", error);
      return i.editReply("The timeout failed. Check the bot's permissions and role hierarchy.");
    }
  }
};
