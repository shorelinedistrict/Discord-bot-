const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

const BRAND = 0x172B43;
const WARNING = 0xD69E36;

module.exports = {
  data: new SlashCommandBuilder()
    .setName("infraction")
    .setDescription("Issue and record a formal staff infraction.")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("Staff member receiving the infraction")
        .setRequired(true))
    .addStringOption(option =>
      option.setName("type")
        .setDescription("Infraction classification")
        .setRequired(true)
        .addChoices(
          { name: "Verbal Warning", value: "Verbal Warning" },
          { name: "Written Warning", value: "Written Warning" },
          { name: "Formal Strike", value: "Formal Strike" },
          { name: "Suspension", value: "Suspension" }
        ))
    .addStringOption(option =>
      option.setName("reason")
        .setDescription("Reason for the infraction")
        .setRequired(true)
        .setMaxLength(700)),

  async execute(interaction, client, db, saveData) {
    if (!interaction.inGuild()) {
      return interaction.reply({ content: "This command can only be used inside the server.", ephemeral: true });
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({
        content: "You need **Moderate Members** permission to issue staff infractions.",
        ephemeral: true
      });
    }

    const user = interaction.options.getUser("user", true);
    const type = interaction.options.getString("type", true);
    const reason = interaction.options.getString("reason", true).trim();

    if (user.bot) {
      return interaction.reply({ content: "Infractions cannot be issued to bot accounts.", ephemeral: true });
    }
    if (user.id === interaction.user.id) {
      return interaction.reply({ content: "You cannot issue an infraction to yourself.", ephemeral: true });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) {
      return interaction.reply({ content: "That user is not currently a member of this server.", ephemeral: true });
    }

    const actor = await interaction.guild.members.fetch(interaction.user.id);
    const isOwner = interaction.guild.ownerId === interaction.user.id;
    if (!isOwner && actor.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
      return interaction.reply({
        content: "You can only issue infractions to members below your highest role.",
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    db.infractions ||= {};
    const key = `${interaction.guild.id}:${user.id}`;
    db.infractions[key] ||= [];

    const caseNumber = db.infractions[key].length + 1;
    const issuedAt = new Date();
    const record = {
      caseNumber,
      type,
      reason,
      moderator: interaction.user.tag,
      moderatorId: interaction.user.id,
      at: issuedAt.toISOString()
    };

    db.infractions[key].push(record);
    if (typeof saveData === "function") saveData();

    const caseId = `#${String(caseNumber).padStart(4, "0")}`;
    const timestamp = Math.floor(issuedAt.getTime() / 1000);

    const dmEmbed = new EmbedBuilder()
      .setColor(WARNING)
      .setTitle("SHORELINE DISTRICT | STAFF INFRACTION NOTICE")
      .setDescription("A formal staff infraction has been recorded against your account.")
      .addFields(
        { name: "Infraction", value: type, inline: true },
        { name: "Case Number", value: caseId, inline: true },
        { name: "Issued By", value: interaction.user.tag, inline: true },
        { name: "Reason", value: reason },
        { name: "Date Issued", value: `<t:${timestamp}:F>` }
      )
      .setFooter({ text: "Shoreline District • Personnel Records" })
      .setTimestamp(issuedAt);

    const dmDelivered = await user.send({ embeds: [dmEmbed] }).then(() => true).catch(() => false);

    const staffEmbed = new EmbedBuilder()
      .setColor(BRAND)
      .setTitle("SHORELINE DISTRICT | INFRACTION RECORDED")
      .setDescription("The staff infraction has been saved to the personnel record.")
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "Staff Member", value: `${user} (${user.tag})`, inline: true },
        { name: "Infraction", value: type, inline: true },
        { name: "Case Number", value: caseId, inline: true },
        { name: "Reason", value: reason },
        { name: "Issued By", value: `${interaction.user}`, inline: true },
        { name: "Member DM", value: dmDelivered ? "Delivered" : "Not delivered — their DMs may be disabled.", inline: true },
        { name: "Date", value: `<t:${timestamp}:F>`, inline: true }
      )
      .setFooter({ text: "Shoreline District • Confidential Staff Records" })
      .setTimestamp(issuedAt);

    return interaction.editReply({
      embeds: [staffEmbed],
      allowedMentions: { users: [] }
    });
  }
};
