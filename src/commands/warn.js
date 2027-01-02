const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const { addModLog } = require("../utils/modlogs");

module.exports = {
  data: new SlashCommandBuilder().setName("warn").setDescription("Issue and record a staff warning.")
    .addUserOption(o => o.setName("user").setDescription("Member to warn").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Warning reason").setRequired(true).setMaxLength(500)),
  async execute(i, client, db, saveData) {
    if (!i.inGuild()) return i.reply({ content: "This command can only be used in a server.", ephemeral: true });
    if (!i.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) return i.reply({ content: "You need **Moderate Members** permission.", ephemeral: true });
    const user = i.options.getUser("user", true);
    const reason = i.options.getString("reason", true).trim();
    if (!reason) return i.reply({ content: "Please provide a reason that is not blank.", ephemeral: true });
    if (user.bot || user.id === i.user.id) return i.reply({ content: "You cannot warn a bot or yourself.", ephemeral: true });
    const member = await i.guild.members.fetch(user.id).catch(() => null);
    if (!member) return i.reply({ content: "That member is not in this server.", ephemeral: true });
    if (i.guild.ownerId !== i.user.id) {
      const actor = await i.guild.members.fetch(i.user.id);
      if (actor.roles.highest.comparePositionTo(member.roles.highest) <= 0) return i.reply({ content: "You can only warn members below your highest role.", ephemeral: true });
    }
    await i.deferReply({ ephemeral: true });
    const key = `${i.guild.id}:${user.id}`;
    db.warnings ||= {};
    db.warnings[key] ||= [];
    const entry = { reason, moderator: i.user.tag, moderatorId: i.user.id, at: new Date().toISOString() };
    db.warnings[key].push(entry);
    addModLog(db, { guildId: i.guild.id, userId: user.id, action: "Warning", reason, moderator: i.user.tag, moderatorId: i.user.id, at: entry.at });
    saveData();
    const dmDelivered = await user.send(`You received a warning in **${i.guild.name}**.\nReason: ${reason}`).then(() => true).catch(() => false);
    return i.editReply(`⚠️ Warned **${user.tag}**. Total recorded warnings: ${db.warnings[key].length}.\nReason: ${reason}\nMember DM: ${dmDelivered ? "delivered" : "not delivered"}.`);
  }
};
