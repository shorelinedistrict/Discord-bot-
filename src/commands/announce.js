const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("announce")
    .setDescription("Publish an official server announcement.")
    .addStringOption(option =>
      option.setName("title")
        .setDescription("Announcement title")
        .setRequired(true)
        .setMaxLength(256)
    )
    .addStringOption(option =>
      option.setName("message")
        .setDescription("Announcement text")
        .setRequired(true)
        .setMaxLength(4000)
    )
    .addChannelOption(option =>
      option.setName("channel")
        .setDescription("Target channel; defaults to this channel")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    ),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    if (!interaction.inGuild()) {
      return interaction.editReply({ content: "This command can only be used in a server." });
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.editReply({ content: "You need the Manage Messages permission to publish announcements." });
    }

    const title = interaction.options.getString("title", true).trim();
    const message = interaction.options.getString("message", true).trim();
    const target = interaction.options.getChannel("channel") || interaction.channel;

    if (!title || !message) {
      return interaction.editReply({ content: "Please provide a title and announcement message." });
    }

    if (!target || !target.isTextBased() || typeof target.send !== "function") {
      return interaction.editReply({ content: "That channel cannot receive messages. Choose a text or announcement channel." });
    }

    const botMember = interaction.guild.members.me;
    const permissions = target.permissionsFor(botMember);
    if (!permissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
      return interaction.editReply({ content: "I need View Channel, Send Messages, and Embed Links permissions in the target channel." });
    }

    const embed = new EmbedBuilder()
      .setColor(0x0B1F3A)
      .setTitle(title)
      .setDescription(message)
      .setFooter({ text: "Shoreline District • Official Announcement" })
      .setTimestamp();

    try {
      await target.send({ embeds: [embed], allowedMentions: { parse: [] } });
      return interaction.editReply({ content: `Announcement posted successfully in <#${target.id}>.` });
    } catch (error) {
      console.error("Announcement command failed:", error);
      return interaction.editReply({ content: "I couldn't publish the announcement. Check the bot's channel permissions and try again." });
    }
  }
};
