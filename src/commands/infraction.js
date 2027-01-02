const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { nextCaseNumber } = require("../utils/cases");

const BRAND = 0x172B43;
const WARNING = 0xD69E36;
const PERSONNEL_BANNER = process.env.PERSONNEL_BANNER_URL;

module.exports = {
  data: new SlashCommandBuilder()
    .setName("infraction")
    .setDescription("Issue and record a formal staff infraction.")
    .addUserOption(option => option.setName("user").setDescription("Staff member receiving the infraction").setRequired(true))
    .addStringOption(option => option.setName("type").setDescription("Infraction classification").setRequired(true)
      .addChoices(
        { name: "Verbal Warning", value: "Verbal Warning" },
        { name: "Written Warning", value: "Written Warning" },
        { name: "Formal Strike", value: "Formal Strike" },
        { name: "Suspension", value: "Suspension" }
      ))
    .addStringOption(option => option.setName("reason").setDescription("Reason for the infraction").setRequired(true).setMaxLength(700)),

  async execute(interaction, client, db, saveData) {
    if (!interaction.inGuild()) return interaction.reply({ content: "This command can only be used inside the server.", ephemeral: true });
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: "You need **Moderate Members** permission to issue staff infractions.", ephemeral: true });
    }

    const user = interaction.options.getUser("user", true);
    const type = interaction.options.getString("type", true);
    const reason = interaction.options.getString("reason", true).trim();
    if (!reason) return interaction.reply({ content: "Please provide a reason that is not blank.", ephemeral: true });
    if (user.bot || user.id === interaction.user.id) {
      return interaction.reply({ content: "You cannot issue an infraction to a bot or yourself.", ephemeral: true });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) return interaction.reply({ content: "That user is not currently a member of this server.", ephemeral: true });
    const actor = await interaction.guild.members.fetch(interaction.user.id);
    if (interaction.guild.ownerId !== interaction.user.id &&
        actor.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
      return interaction.reply({ content: "You can only issue infractions to members below your highest role.", ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });
    db.infractions ||= {};
    const key = `${interaction.guild.id}:${user.id}`;
    db.infractions[key] ||= [];
    const caseNumber = nextCaseNumber(db, interaction.guild.id, "infraction");
    const issuedAt = new Date();
    const timestamp = Math.floor(issuedAt.getTime() / 1000);
    db.infractions[key].push({
      caseNumber, type, reason, moderator: interaction.user.tag,
      moderatorId: interaction.user.id, at: issuedAt.toISOString()
    });
    saveData();

    const infractionCount = db.infractions[key].length;
    const caseId = `#${String(caseNumber).padStart(4, "0")}`;
    const dmEmbed = new EmbedBuilder()
      .setColor(WARNING)
      .setTitle("SHORELINE DISTRICT | STAFF INFRACTION NOTICE")
      .setDescription("A formal staff infraction has been recorded against your account.")
      .addFields(
        { name: "Infraction", value: type, inline: true },
        { name: "Case Number", value: caseId, inline: true },
        { name: "Total Infractions", value: String(infractionCount), inline: true },
        { name: "Issued By", value: interaction.user.tag, inline: true },
        { name: "Reason", value: reason },
        { name: "Date Issued", value: `<t:${timestamp}:F>` }
      )
      .setFooter({ text: "Shoreline District • Personnel Records" })
      .setTimestamp(issuedAt);

    const dmDelivered = await user.send({ embeds: [dmEmbed] }).then(() => true).catch(() => false);
    const staffEmbed = new EmbedBuilder()
      .setColor(BRAND)
      .setAuthor({ name: "SHORELINE DISTRICT • PERSONNEL DIVISION", iconURL: interaction.guild.iconURL({ size: 128 }) || undefined })
      .setTitle("STAFF INFRACTION")
      .setDescription("━━━━━━━━━━━━━━━━━━━━━━━━\\nA formal personnel action has been recorded.\\n━━━━━━━━━━━━━━━━━━━━━━━━")
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "🪪 Staff Member", value: `${user} (\`${user.tag}\`)`, inline: false },
        { name: "🛡️ Punishment", value: type, inline: true },
        { name: "📎 Appealable", value: "Contact Personnel Management", inline: true },
        { name: "📌 Reason", value: reason, inline: false },
        { name: "Personnel Record", value: `**${caseId}**  •  **${infractionCount}** total infraction(s)`, inline: false },
        { name: "Issued By", value: `${interaction.user}`, inline: true },
        { name: "Member DM", value: dmDelivered ? "Delivered" : "Not delivered", inline: true },
        { name: "Date Issued", value: `<t:${timestamp}:F>`, inline: true }
      )
      .setFooter({ text: "SHORELINE DISTRICT • CONFIDENTIAL PERSONNEL RECORDS" })
      .setTimestamp(issuedAt);
    if (PERSONNEL_BANNER) staffEmbed.setImage(PERSONNEL_BANNER);

    try {
      const publicMessage = await interaction.channel.send({
        embeds: [staffEmbed],
        allowedMentions: { users: [] }
      });
      return interaction.editReply({
        content: `Public infraction embed posted: ${publicMessage.url}`,
        allowedMentions: { parse: [] }
      });
    } catch (error) {
      console.error("Could not post public infraction embed:", error);
      return interaction.editReply({
        content: "The infraction was saved and the member was notified, but I could not post the public embed. Check that I have View Channel and Send Messages permissions here.",
        allowedMentions: { parse: [] }
      });
    }
  }
};
