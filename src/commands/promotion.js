const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { nextCaseNumber } = require("../utils/cases");

const BRAND = 0x172B43;
const SUCCESS = 0x2E9D70;
const PERSONNEL_BANNER = process.env.PERSONNEL_BANNER_URL;

module.exports = {
  data: new SlashCommandBuilder()
    .setName("promotion")
    .setDescription("Promote or demote a member and update their server role.")
    .addUserOption(option =>
      option.setName("user").setDescription("Member whose rank is changing").setRequired(true))
    .addStringOption(option =>
      option.setName("action")
        .setDescription("Choose whether this is a promotion or demotion")
        .setRequired(true)
        .addChoices(
          { name: "Promote", value: "promote" },
          { name: "Demote", value: "demote" }
        ))
    .addRoleOption(option =>
      option.setName("new_role").setDescription("Role the member will receive").setRequired(true))
    .addRoleOption(option =>
      option.setName("old_role").setDescription("Member's current role to remove").setRequired(true))
    .addStringOption(option =>
      option.setName("reason").setDescription("Reason for the rank change").setRequired(true).setMaxLength(500)),

  async execute(interaction, client, db, saveData) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({
        content: "You need **Manage Roles** permission to change personnel roles.",
        ephemeral: true
      });
    }

    const user = interaction.options.getUser("user", true);
    const action = interaction.options.getString("action", true);
    const newRole = interaction.options.getRole("new_role", true);
    const oldRole = interaction.options.getRole("old_role", true);
    const reason = interaction.options.getString("reason", true).trim();
    if (!reason) return interaction.reply({ content: "Please provide a reason that is not blank.", ephemeral: true });

    if (user.bot) {
      return interaction.reply({ content: "This command cannot change bot accounts.", ephemeral: true });
    }

    if (newRole.id === oldRole.id) {
      return interaction.reply({ content: "Choose two different roles: one to add and one to remove.", ephemeral: true });
    }

    if (newRole.id === interaction.guild.id || oldRole.id === interaction.guild.id ||
        newRole.managed || oldRole.managed) {
      return interaction.reply({ content: "The @everyone role and integration-managed roles cannot be changed with this command.", ephemeral: true });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) {
      return interaction.reply({ content: "That user is not currently a member of this server.", ephemeral: true });
    }

    if (!member.roles.cache.has(oldRole.id)) {
      return interaction.reply({
        content: `The selected current role (**${oldRole.name}**) is not assigned to that member.`,
        ephemeral: true
      });
    }

    if (member.roles.cache.has(newRole.id)) {
      return interaction.reply({
        content: `That member already has **${newRole.name}**.`,
        ephemeral: true
      });
    }

    if (action === "promote" && newRole.position <= oldRole.position) {
      return interaction.reply({
        content: "For a promotion, the new role must be higher than the current role in the server's role list.",
        ephemeral: true
      });
    }

    if (action === "demote" && newRole.position >= oldRole.position) {
      return interaction.reply({
        content: "For a demotion, the new role must be lower than the current role in the server's role list.",
        ephemeral: true
      });
    }

    const botMember = await interaction.guild.members.fetchMe();
    if (botMember.roles.highest.comparePositionTo(newRole) <= 0 ||
        botMember.roles.highest.comparePositionTo(oldRole) <= 0) {
      return interaction.reply({
        content: "I cannot manage one or both selected roles. Move my bot role above them in Server Settings → Roles.",
        ephemeral: true
      });
    }

    const isGuildOwner = interaction.guild.ownerId === interaction.user.id;
    const actorMember = await interaction.guild.members.fetch(interaction.user.id);
    const actorHighest = actorMember.roles.highest;
    if (!isGuildOwner &&
        (actorHighest.comparePositionTo(newRole) <= 0 || actorHighest.comparePositionTo(oldRole) <= 0)) {
      return interaction.reply({
        content: "You can only change roles below your highest role in the server hierarchy.",
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      // Add the destination role first. If removing the old role fails, roll back the added role.
      await member.roles.add(newRole, `Shoreline District ${action}: ${reason}`);
      try {
        await member.roles.remove(oldRole, `Shoreline District ${action}: ${reason}`);
      } catch (removeError) {
        await member.roles.remove(newRole, "Rollback: could not remove the previous role").catch(() => null);
        throw removeError;
      }
    } catch (error) {
      console.error("Promotion role update failed:", error);
      return interaction.editReply({
        content: "The role update could not be completed. No personnel record was created. Check the bot's Manage Roles permission and role hierarchy, then try again."
      });
    }

    db.promotions ||= {};
    const key = `${interaction.guild.id}:${user.id}`;
    db.promotions[key] ||= [];

    const caseNumber = nextCaseNumber(db, interaction.guild.id, "promotion");
    const changedAt = new Date();
    const actionLabel = action === "promote" ? "Promotion" : "Demotion";

    db.promotions[key].push({
      caseNumber,
      action,
      oldRoleId: oldRole.id,
      oldRoleName: oldRole.name,
      newRoleId: newRole.id,
      newRoleName: newRole.name,
      reason,
      moderator: interaction.user.tag,
      moderatorId: interaction.user.id,
      at: changedAt.toISOString()
    });
    try {
      saveData();
    } catch (error) {
      db.promotions[key].pop();
      if (db.caseCounters?.[`${interaction.guild.id}:promotion`] === caseNumber) {
        db.caseCounters[`${interaction.guild.id}:promotion`]--;
      }
      await member.roles.remove(newRole, "Rollback: personnel record could not be saved").catch(() => null);
      await member.roles.add(oldRole, "Rollback: personnel record could not be saved").catch(() => null);
      console.error("Promotion record save failed; attempted role rollback:", error);
      return interaction.editReply("The personnel record could not be saved. I attempted to restore the member's previous role; verify their roles before retrying.");
    }

    const dmEmbed = new EmbedBuilder()
      .setColor(SUCCESS)
      .setTitle(`SHORELINE DISTRICT | ${actionLabel.toUpperCase()} NOTICE`)
      .setDescription(`Your server rank has been updated. This change has been recorded in the Shoreline District personnel system.`)
      .addFields(
        { name: "Previous Role", value: oldRole.name, inline: true },
        { name: "New Role", value: newRole.name, inline: true },
        { name: "Personnel Case", value: `#${String(caseNumber).padStart(4, "0")}`, inline: true },
        { name: "Reason", value: reason },
        { name: "Approved By", value: interaction.user.tag, inline: true },
        { name: "Date", value: `<t:${Math.floor(changedAt.getTime() / 1000)}:F>`, inline: true }
      )
      .setFooter({ text: "Shoreline District • Personnel Records" })
      .setTimestamp(changedAt);

    const dmDelivered = await user.send({ embeds: [dmEmbed] }).then(() => true).catch(() => false);

    const promotionCount = db.promotions[key].length;
    const staffEmbed = new EmbedBuilder()
      .setColor(SUCCESS)
      .setAuthor({ name: "SHORELINE DISTRICT • PERSONNEL DIVISION", iconURL: interaction.guild.iconURL({ size: 128 }) || undefined })
      .setTitle(action === "promote" ? "STAFF PROMOTION" : "STAFF DEMOTION")
      .setDescription("━━━━━━━━━━━━━━━━━━━━━━━━\\nA personnel rank change has been completed.\\n━━━━━━━━━━━━━━━━━━━━━━━━")
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "🪪 Staff Member", value: `${user} (\`${user.tag}\`)`, inline: false },
        { name: "⬆️ Previous Role", value: oldRole.name, inline: true },
        { name: "⬇️ New Role", value: newRole.name, inline: true },
        { name: "📌 Reason", value: reason, inline: false },
        { name: "Personnel Record", value: `**#${String(caseNumber).padStart(4, "0")}**  •  **${promotionCount}** total rank change(s)`, inline: false },
        { name: "Processed By", value: `${interaction.user}`, inline: true },
        { name: "Member DM", value: dmDelivered ? "Delivered" : "Not delivered", inline: true },
        { name: "Date", value: `<t:${Math.floor(changedAt.getTime() / 1000)}:F>`, inline: true }
      )
      .setFooter({ text: "SHORELINE DISTRICT • CONFIDENTIAL PERSONNEL RECORDS" })
      .setTimestamp(changedAt);
    if (PERSONNEL_BANNER) staffEmbed.setImage(PERSONNEL_BANNER);

    try {
      const publicMessage = await interaction.channel.send({
        embeds: [staffEmbed],
        allowedMentions: { users: [] }
      });
      return interaction.editReply({
        content: `Public personnel announcement posted: ${publicMessage.url}`,
        allowedMentions: { parse: [] }
      });
    } catch (error) {
      console.error("Could not post public promotion embed:", error);
      return interaction.editReply({
        content: "The role change and personnel record were completed, but I could not post the public embed. Check that I have View Channel and Send Messages permissions here.",
        allowedMentions: { parse: [] }
      });
    }
  }
};
