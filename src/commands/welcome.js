const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require("discord.js");

const WELCOME_CHANNEL_ID = "1588199255896629401";
const MEMBER_ROLE_ID = "1588191984001093704";

module.exports = {
  data: new SlashCommandBuilder()
    .setName("welcome")
    .setDescription("Post or resend a member welcome message.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addUserOption(option =>
      option.setName("member")
        .setDescription("Member to welcome")
        .setRequired(true)
    ),

  async execute(interaction) {
    const user = interaction.options.getUser("member", true);
    await interaction.deferReply({ ephemeral: true });

    try {
      const member = await interaction.guild.members.fetch(user.id);
      const role = await interaction.guild.roles.fetch(MEMBER_ROLE_ID);
      if (!role) {
        return interaction.editReply("The configured welcome role could not be found. Check the role ID.");
      }

      await member.roles.add(role, "Manual Shoreline District welcome");
      const channel = await interaction.guild.channels.fetch(WELCOME_CHANNEL_ID);
      if (!channel || !channel.isTextBased()) {
        return interaction.editReply("The configured welcome channel could not be found or is not a text channel.");
      }

      const embed = new EmbedBuilder()
        .setColor(0x172B43)
        .setTitle("WELCOME TO SHORELINE DISTRICT")
        .setDescription([
          "━━━━━━━━━━━━━━━━━━━━━━━━",
          `Welcome ${member}!`,
          "We're glad to have you here. Please review the server information and follow the community rules.",
          "",
          "If you need assistance, open a ticket and a staff member will help you."
        ].join("\n"))
        .setThumbnail(user.displayAvatarURL({ size: 256 }))
        .setFooter({ text: "Shoreline District • Community Welcome" })
        .setTimestamp();

      await channel.send({
        embeds: [embed],
        allowedMentions: { users: [user.id], parse: [] }
      });

      return interaction.editReply(`Welcome message posted for ${user.tag}, and the welcome role was assigned.`);
    } catch (error) {
      console.error("Manual welcome command failed:", error);
      return interaction.editReply("Could not complete the welcome. Check the bot's Manage Roles and channel permissions, plus the role hierarchy.");
    }
  }
};
