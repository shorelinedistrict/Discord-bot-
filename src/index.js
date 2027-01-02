require("dotenv").config();
const {
  Client,
  GatewayIntentBits,
  Events,
  Collection
} = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");

const TOKEN = process.env.DISCORD_TOKEN;

if (!TOKEN) {
  console.error("ERROR: DISCORD_TOKEN is missing in BotHosting environment variables.");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildMembers]
});

client.commands = new Collection();

// Enable join-burst monitoring and automatic verification escalation.
require("./events/antiRaid")(client);

// Simple JSON data store.
const DATA_FILE = path.join(__dirname, "..", "data.json");

function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify({}, null, 2));
      return {};
    }
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (error) {
    console.error("Could not load data.json:", error);
    return {};
  }
}

let db = loadData();

function saveData() {
  const temporaryFile = `${DATA_FILE}.tmp`;
  try {
    fs.writeFileSync(temporaryFile, JSON.stringify(db, null, 2), { encoding: "utf8", mode: 0o600 });
    fs.renameSync(temporaryFile, DATA_FILE);
    return true;
  } catch (error) {
    try { if (fs.existsSync(temporaryFile)) fs.unlinkSync(temporaryFile); } catch {}
    console.error("Could not save data.json:", error);
    throw new Error("Data could not be saved. Check that the host has writable persistent storage.", { cause: error });
  }
}

// Load standalone slash-command files from src/commands, if present.
const commandsPath = path.join(__dirname, "commands");

if (fs.existsSync(commandsPath)) {
  for (const file of fs.readdirSync(commandsPath).filter(name => name.endsWith(".js") && !["command.js", "gang.js", "rp.js"].includes(name))) {
    try {
      const command = require(path.join(commandsPath, file));
      if (command.data?.name && typeof command.execute === "function") {
        client.commands.set(command.data.name, command);
        console.log("Loaded command:", command.data.name);
      } else {
        console.warn("Skipping invalid command file:", file);
      }
    } catch (error) {
      console.error("Command load failed:", file, error);
    }
  }
}


// Shoreline District automatic welcome and member role assignment.
const WELCOME_CHANNEL_ID = "1588199255896629401";
const MEMBER_ROLE_ID = "1588191984001093704";

client.on(Events.GuildMemberAdd, async member => {
  try {
    const role = await member.guild.roles.fetch(MEMBER_ROLE_ID);
    if (!role) {
      console.error("Welcome role not found. Check MEMBER_ROLE_ID:", MEMBER_ROLE_ID);
    } else {
      await member.roles.add(role, "Automatic Shoreline District member welcome role");
    }
  } catch (error) {
    console.error("Could not assign the automatic welcome role. Check Manage Roles permission and role hierarchy:", error);
  }

  try {
    const welcomeChannel = await member.guild.channels.fetch(WELCOME_CHANNEL_ID);
    if (!welcomeChannel || !welcomeChannel.isTextBased()) {
      console.error("Welcome channel not found or is not a text channel:", WELCOME_CHANNEL_ID);
      return;
    }

    const welcomeEmbed = new (require("discord.js").EmbedBuilder)()
      .setColor(0x172B43)
      .setTitle("WELCOME TO SHORELINE DISTRICT")
      .setDescription([
        "━━━━━━━━━━━━━━━━━━━━━━━━",
        `Welcome ${member}!`,
        "We're glad to have you here. Please review the server information and follow the community rules.",
        "",
        "If you need assistance, open a ticket and a staff member will help you."
      ].join("\n"))
      .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
      .setFooter({ text: "Shoreline District • Community Welcome" })
      .setTimestamp();

    await welcomeChannel.send({
      embeds: [welcomeEmbed],
      allowedMentions: { users: [member.id], parse: [] }
    });
  } catch (error) {
    console.error("Could not post the welcome message. Check View Channel and Send Messages permissions:", error);
  }
});

// Anti-ping enforcement for the configured protected role.
client.on(Events.MessageCreate, async message => {
  if (!message.guild || message.author.bot) return;

  // Automatically clear a member's AFK status when they speak.
  const guildAfkUsers = db.afkUsers?.[message.guild.id];
  if (guildAfkUsers?.[message.author.id]) {
    delete guildAfkUsers[message.author.id];
    if (Object.keys(guildAfkUsers).length === 0) delete db.afkUsers[message.guild.id];
    try {
      saveData();
      const backMessage = await message.channel.send({
        content: `👋 Welcome back, ${message.author}. Your AFK status has been cleared.`,
        allowedMentions: { users: [], parse: [] }
      });
      setTimeout(() => backMessage.delete().catch(() => {}), 7000);
    } catch (error) {
      console.error("Could not clear AFK status:", error);
    }
  }

  // Let members know when they mention someone who is AFK.
  const afkUsers = db.afkUsers?.[message.guild.id] || {};
  const mentionedAfkUsers = [...message.mentions.users.values()]
    .filter(user => user.id !== message.author.id && afkUsers[user.id]);

  for (const user of mentionedAfkUsers) {
    const afk = afkUsers[user.id];
    const elapsed = Math.max(0, Date.now() - Number(afk.since || Date.now()));
    const minutes = Math.floor(elapsed / 60000);
    const duration = minutes < 1 ? "Less than a minute" : minutes < 60 ? `${minutes} minute(s)` : `${Math.floor(minutes / 60)} hour(s)`;

    try {
      await message.reply({
        content: `💤 **${user.username} is currently AFK.**\n**Reason:** ${afk.reason}\n**Message:** ${afk.reply}\n**Away for:** ${duration}`,
        allowedMentions: { repliedUser: false, users: [], roles: [], parse: [] }
      });
    } catch (error) {
      console.error("Could not send AFK notice:", error);
    }
  }

  const protectedRoleId = db.antipingRoles?.[message.guild.id];
  if (!protectedRoleId) return;
  // Let server managers/moderators bypass enforcement.
  if (message.member?.permissions.has("ManageMessages") || message.member?.permissions.has("Administrator")) return;
  const rolePinged = message.mentions.roles.has(protectedRoleId);
  const protectedMemberPinged = message.mentions.members.some(member => member.roles.cache.has(protectedRoleId));
  if (!rolePinged && !protectedMemberPinged) return;
  try {
    await message.delete();
    await message.channel.send({
      content: `🛡️ ${message.author}, pings to members with the protected role are blocked here.`,
      allowedMentions: { users: [message.author.id], parse: [] }
    }).then(msg => setTimeout(() => msg.delete().catch(() => {}), 7000)).catch(() => {});
  } catch (error) {
    console.error("Anti-ping couldn't delete message. Check Manage Messages permission:", error);
  }
});

client.once(Events.ClientReady, readyClient => {
  console.log("------------------------------------");
  console.log("Shoreline District Bot ONLINE");
  console.log("Logged in as:", readyClient.user.tag);
  console.log("Bot ID:", readyClient.user.id);
  console.log("Guild count:", readyClient.guilds.cache.size);
  console.log("Loaded slash commands:", client.commands.size);
  console.log("------------------------------------");
  readyClient.user.setActivity("Shoreline District | ERLC Roleplay");
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) {
    return interaction.reply({
      content: "That command is not loaded. Check the bot command files.",
      ephemeral: true
    }).catch(() => {});
  }

  try {
    await command.execute(interaction, client, db, saveData);
  } catch (error) {
    console.error("Slash command failed:", interaction.commandName, error);
    const response = {
      content: "Command failed. Please check the bot console and try again.",
      ephemeral: true
    };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
});

client.on(Events.Error, error => {
  console.error("Discord client error:", error);
});

process.on("unhandledRejection", error => {
  console.error("Unhandled promise rejection:", error);
});

client.login(TOKEN).catch(error => {
  console.error("Discord login failed:", error);
  process.exit(1);
});
