const { Events, EmbedBuilder, VerificationLevel } = require("discord.js");

// Detect rapid join bursts and raise verification rather than automatically
// banning or kicking members. Staff retain control over further action.
const WINDOW_MS = Math.max(5000, Number(process.env.ANTI_RAID_WINDOW_MS) || 15000);
const JOIN_THRESHOLD = Math.max(3, Number(process.env.ANTI_RAID_JOIN_THRESHOLD) || 8);
const COOLDOWN_MS = Math.max(60000, Number(process.env.ANTI_RAID_COOLDOWN_MS) || 300000);
const LOG_CHANNEL_ID = process.env.ANTI_RAID_LOG_CHANNEL_ID || "";

module.exports = function attachAntiRaid(client) {
  const joinsByGuild = new Map();
  const lastTriggeredByGuild = new Map();

  client.on(Events.GuildMemberAdd, async member => {
    const now = Date.now();
    const recent = (joinsByGuild.get(member.guild.id) || [])
      .filter(timestamp => now - timestamp <= WINDOW_MS);
    recent.push(now);
    joinsByGuild.set(member.guild.id, recent);

    if (recent.length < JOIN_THRESHOLD) return;
    if (now - (lastTriggeredByGuild.get(member.guild.id) || 0) < COOLDOWN_MS) return;
    lastTriggeredByGuild.set(member.guild.id, now);

    let verificationRaised = false;
    try {
      if (member.guild.verificationLevel !== VerificationLevel.High &&
          member.guild.verificationLevel !== VerificationLevel.VeryHigh) {
        await member.guild.setVerificationLevel(
          VerificationLevel.High,
          `Anti-raid: ${recent.length} accounts joined within ${Math.round(WINDOW_MS / 1000)} seconds`
        );
        verificationRaised = true;
      }
    } catch (error) {
      console.error("[Anti-Raid] Could not raise server verification level:", error);
    }

    const alert = new EmbedBuilder()
      .setColor(0xC94B4B)
      .setTitle("SHORELINE DISTRICT | ANTI-RAID ALERT")
      .setDescription("A rapid member-join burst was detected. The bot raised the server verification requirement where permitted.")
      .addFields(
        { name: "Recent joins", value: String(recent.length), inline: true },
        { name: "Detection window", value: `${Math.round(WINDOW_MS / 1000)} seconds`, inline: true },
        { name: "Verification update", value: verificationRaised ? "Raised to High" : "Already High/Very High or update failed", inline: false },
        { name: "Action", value: "No members were automatically banned or kicked. Staff review is required.", inline: false }
      )
      .setFooter({ text: "Shoreline District • Automated Security" })
      .setTimestamp();

    console.warn(`[Anti-Raid] Join burst in ${member.guild.name}: ${recent.length} joins in ${WINDOW_MS}ms`);

    if (!LOG_CHANNEL_ID) return;
    try {
      const channel = await member.guild.channels.fetch(LOG_CHANNEL_ID);
      if (channel?.isTextBased() && channel.send) {
        await channel.send({ embeds: [alert], allowedMentions: { parse: [] } });
      } else {
        console.error("[Anti-Raid] Configured log channel is missing or not text-based:", LOG_CHANNEL_ID);
      }
    } catch (error) {
      console.error("[Anti-Raid] Could not send alert to the configured log channel:", error);
    }
  });

  console.log("[Anti-Raid] Join-burst monitoring enabled.");
};
