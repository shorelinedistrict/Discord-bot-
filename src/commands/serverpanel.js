const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require("discord.js");

const CHANNELS = {
  announcements: "1588199621199528007",
  sessions: "1588199432560709783",
  departmentHub: "1588219084674437354"
};

const DASHBOARD_URL = "https://shorelinedistrict.github.io/shoreline-district-dashboard/?utm_source=chatgpt.com";
const channel = id => `<#${id}>`;

module.exports = {
  data: new SlashCommandBuilder()
    .setName("serverpanel")
    .setDescription("Post the complete Shoreline District server directory.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    if (!interaction.guild) {
      return interaction.reply({ content: "This command can only be used in a server.", ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setColor(0x172B43)
      .setTitle("SHORELINE DISTRICT")
      .setDescription([
        "━━━━━━━━━━━━━━━━━━━━━━━━",
        "**SERVER NAVIGATION & INFORMATION**",
        "Use the channel links below to find the right place.",
        "Department and channel links are listed when configured."
      ].join("\n"))
      .addFields(
        {
          name: "🎫 TICKETS & SUPPORT",
          value: [
            "**Ticket Center:** Vacant",
            "**Support:** Vacant"
          ].join("\n"),
          inline: true
        },
        {
          name: "🗓️ ROLEPLAY SESSIONS",
          value: [
            `**Sessions:** ${channel(CHANNELS.sessions)}`,
            "Check the session channel for announcements, schedules, and host information."
          ].join("\n"),
          inline: true
        },
        {
          name: "🏛️ DEPARTMENT DIRECTORY",
          value: [
            `**Department Hub:** ${channel(CHANNELS.departmentHub)}`,
            "**Law Enforcement:** Vacant",
            "**Fire & Rescue:** Vacant",
            "**Emergency Medical Services:** Vacant",
            "**Civilian Operations:** Vacant",
            "**Communications:** Vacant"
          ].join("\n"),
          inline: false
        },
        {
          name: "📢 SERVER INFORMATION",
          value: [
            `**Announcements:** ${channel(CHANNELS.announcements)}`,
            "**Need help?** Open a ticket or contact an available staff member."
          ].join("\n"),
          inline: false
        },
        {
          name: "🌐 MANAGEMENT DASHBOARD",
          value: `[Open the Shoreline District Dashboard](${DASHBOARD_URL})`,
          inline: false
        }
      )
      .setFooter({ text: "Shoreline District • Official Server Directory" })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], allowedMentions: { parse: [] } });
  }
};
