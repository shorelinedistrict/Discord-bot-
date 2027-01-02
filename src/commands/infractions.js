const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { nextCaseNumber } = require("../utils/cases");

const BRAND_COLOR = 0x172B43;
const INFRACTION_COLOR = 0xC94B4B;
const PERSONNEL_BANNER = process.env.PERSONNEL_BANNER_URL;

module.exports = {
  data: new SlashCommandBuilder()
    .setName("infractions")
    .setDescription("Record or review a member's staff infractions.")
    .addSubcommand(subcommand =>
      subcommand.setName("issue").setDescription("Record an infraction and notify the member by DM.")
        .addUserOption(option => option.setName("user").setDescription("Member receiving the infraction").setRequired(true))
        .addStringOption(option => option.setName("type").setDescription("Infraction type").setRequired(true)
          .addChoices(
            { name: "Warning", value: "Warning" },
            { name: "Strike", value: "Strike" },
            { name: "Suspension", value: "Suspension" },
            { name: "Other", value: "Other" }
          ))
        .addStringOption(option => option.setName("reason").setDescription("Reason for the infraction").setRequired(true).setMaxLength(500)))
    .addSubcommand(subcommand =>
      subcommand.setName("view").setDescription("View a member's recorded infractions.")
        .addUserOption(option => option.setName("user").setDescription("Member to review").setRequired(true))),

  async execute(interaction, client, db, saveData) {
    if (!interaction.inGuild()) return interaction.reply({ content: "This command can only be used in a server.", ephemeral: true });
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: "You need **Moderate Members** permission to manage infractions.", ephemeral: true });
    }

    const action = interaction.options.getSubcommand();
    const user = interaction.options.getUser("user", true);
    const key = `${interaction.guild.id}:${user.id}`;

    if (action === "issue") {
      if (user.bot || user.id === interaction.user.id) {
        return interaction.reply({ content: "You cannot issue an infraction to a bot or yourself.", ephemeral: true });
      }
      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      if (!member) return interaction.reply({ content: "That user is not currently a member of this server.", ephemeral: true });

      if (interaction.guild.ownerId !== interaction.user.id) {
        const actor = await interaction.guild.members.fetch(interaction.user.id);
        if (actor.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
          return interaction.reply({ content: "You can only issue infractions to members below your highest role.", ephemeral: true });
        }
      }

      const type = interaction.options.getString("type", true);
      const reason = interaction.options.getString("reason", true).trim();
      if (!reason) return interaction.reply({ content: "Please provide a reason that is not blank.", ephemeral: true });

      await interaction.deferReply({ ephemeral: true });
      db.infractions ||= {};
      db.infractions[key] ||= [];
      const caseNumber = nextCaseNumber(db, interaction.guild.id, "infraction");
      const entry = {
        caseNumber,
        type,
        reason,
        moderator: interaction.user.tag,
        moderatorId: interaction.user.id,
        at: new Date().toISOString()
      };
      db.infractions[key].push(entry);
      saveData();

      const issuedAt = new Date(entry.at);
      const infractionCount = db.infractions[key].length;
      const caseId = `#${String(caseNumber).padStart(4, "0")}`;
      const dmEmbed = new EmbedBuilder()
        .setColor(INFRACTION_COLOR)
        .setTitle("SHORELINE DISTRICT | STAFF INFRACTION")
        .setDescription("A staff infraction has been recorded for you in Shoreline District.")
        .addFields(
          { name: "Infraction type", value: type, inline: true },
          { name: "Case number", value: caseId, inline: true },
          { name: "Total infractions", value: String(infractionCount), inline: true },
          { name: "Reason", value: reason },
          { name: "Issued by", value: interaction.user.tag, inline: true },
          { name: "Date issued", value: `<t:${Math.floor(issuedAt.getTime() / 1000)}:F>`, inline: true }
        )
        .setFooter({ text: "Shoreline District • Staff Records" })
        .setTimestamp(issuedAt);

      const dmDelivered = await user.send({ embeds: [dmEmbed] }).then(() => true).catch(() => false);
      const staffEmbed = new EmbedBuilder()
        .setColor(INFRACTION_COLOR)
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
          { name: "Date Issued", value: `<t:${Math.floor(issuedAt.getTime() / 1000)}:F>`, inline: true }
        )
        .setFooter({ text: "SHORELINE DISTRICT • CONFIDENTIAL PERSONNEL RECORDS" })
        .setTimestamp(issuedAt);
      if (PERSONNEL_BANNER) staffEmbed.setImage(PERSONNEL_BANNER);

      try {
        const publicMessage = await interaction.channel.send({
          embeds: [staffEmbed],
          allowedMentions: { parse: [] }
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

    const entries = db.infractions?.[key] || [];
    if (!entries.length) return interaction.reply({ content: `No recorded infractions for **${user.tag}**.`, ephemeral: true });

    const recent = entries.slice(-10).reverse();
    const startNumber = entries.length;
    const historyEmbed = new EmbedBuilder()
      .setColor(BRAND_COLOR)
      .setTitle("SHORELINE DISTRICT | INFRACTION HISTORY")
      .setDescription(`Member: **${user.tag}**\nTotal recorded infractions: **${entries.length}**\nShowing the latest ${recent.length} record(s).`)
      .setFooter({ text: "Shoreline District • Confidential Staff Records" })
      .setTimestamp();

    for (let index = 0; index < recent.length; index++) {
      const entry = recent[index];
      const caseNumber = Number.isSafeInteger(entry.caseNumber) ? entry.caseNumber : startNumber - index;
      const date = new Date(entry.at);
      historyEmbed.addFields({
        name: `Case #${String(caseNumber).padStart(4, "0")} • ${entry.type}`,
        value: `**Reason:** ${entry.reason}\n**Moderator:** ${entry.moderator}\n**Date:** <t:${Math.floor(date.getTime() / 1000)}:F>`,
        inline: false
      });
    }

    return interaction.reply({ embeds: [historyEmbed], allowedMentions: { parse: [] }, ephemeral: true });
  }
};
