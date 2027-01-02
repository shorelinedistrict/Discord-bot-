const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

const BRAND = 0x172B43;
const SUCCESS = 0x2E9D70;

module.exports = {
  data: new SlashCommandBuilder()
    .setName("promotion")
    .setDescription("Record and notify a member of their promotion.")
    .addUserOption(option =>
      option.setName("user").setDescription("Member being promoted").setRequired(true))
    .addStringOption(option =>
      option.setName("rank").setDescription("New rank or position").setRequired(true).setMaxLength(100))
    .addStringOption(option =>
      option.setName("reason").setDescription("Reason for the promotion").setRequired(true).setMaxLength(500)),

  async execute(interaction, client, db, saveData) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({
        content: "You need **Manage Roles** permission to record promotions.",
        ephemeral: true
      });
    }

    const user = interaction.options.getUser("user", true);
    const rank = interaction.options.getString("rank", true).trim();
    const reason = interaction.options.getString("reason", true).trim();

    if (user.bot) {
      return interaction.reply({
        content: "Promotions can only be recorded for server members.",
        ephemeral: true
      });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) {
      return interaction.reply({
        content: "That user is not currently a member of this server.",
        ephemeral: true
      });
    }

    db.promotions ||= {};
    const key = `${interaction.guild.id}:${user.id}`;
    db.promotions[key] ||= [];

    const caseNumber = db.promotions[key].length + 1;
    const promotedAt = new Date();

    db.promotions[key].push({
      caseNumber,
      rank,
      reason,
      moderator: interaction.user.tag,
      moderatorId: interaction.user.id,
      at: promotedAt.toISOString()
    });
    saveData();

    const dmEmbed = new EmbedBuilder()
      .setColor(SUCCESS)
      .setTitle("SHORELINE DISTRICT | PROMOTION")
      .setDescription(`Congratulations, ${member} — your promotion has been officially recorded.`)
      .addFields(
        { name: "New Rank / Position", value: rank, inline: true },
        { name: "Promotion Case", value: `#${String(caseNumber).padStart(4, "0")}`, inline: true },
        { name: "Reason", value: reason },
        { name: "Approved By", value: interaction.user.tag, inline: true },
        { name: "Date", value: `<t:${Math.floor(promotedAt.getTime() / 1000)}:F>`, inline: true }
      )
      .setFooter({ text: "Shoreline District • Personnel Records" })
      .setTimestamp(promotedAt);

    const dmDelivered = await user.send({ embeds: [dmEmbed] })
      .then(() => true)
      .catch(() => false);

    const staffEmbed = new EmbedBuilder()
      .setColor(BRAND)
      .setTitle("SHORELINE DISTRICT | PROMOTION RECORDED")
      .setDescription("The personnel record has been updated.")
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "Member", value: `${user} (\`${user.tag}\`)`, inline: true },
        { name: "New Rank / Position", value: rank, inline: true },
        { name: "Case Number", value: `#${String(caseNumber).padStart(4, "0")}`, inline: true },
        { name: "Reason", value: reason },
        { name: "Recorded By", value: `${interaction.user}`, inline: true },
        { name: "Member Notification", value: dmDelivered ? "Delivered by DM" : "Not delivered — the member may have DMs disabled.", inline: true }
      )
      .setFooter({ text: "Shoreline District • Confidential Staff Records" })
      .setTimestamp(promotedAt);

    return interaction.reply({
      embeds: [staffEmbed],
      ephemeral: true,
      allowedMentions: { users: [] }
    });
  }
};
