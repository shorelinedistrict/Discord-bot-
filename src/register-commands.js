require("dotenv").config();
const fs = require("node:fs");
const path = require("node:path");
const { REST, Routes } = require("discord.js");

const commandsPath = path.join(__dirname, "commands");
const commandFiles = fs.readdirSync(commandsPath)
  .filter(file => file.endsWith(".js") && !["command.js", "gang.js", "rp.js"].includes(file))
  .sort();

const commands = [];
const names = new Set();

for (const file of commandFiles) {
  const command = require(path.join(commandsPath, file));
  if (!command.data || typeof command.data.toJSON !== "function" ||
      typeof command.execute !== "function") {
    throw new Error(`Invalid command module: ${file}. Each command must export data and execute().`);
  }

  const data = command.data.toJSON();
  if (names.has(data.name)) {
    throw new Error(`Duplicate slash command name: /${data.name}`);
  }
  names.add(data.name);
  commands.push(data);
}

if (!process.env.DISCORD_TOKEN || !process.env.CLIENT_ID) {
  console.error("Set DISCORD_TOKEN and CLIENT_ID in your hosting environment.");
  process.exit(1);
}

const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);
const route = process.env.GUILD_ID
  ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
  : Routes.applicationCommands(process.env.CLIENT_ID);

(async () => {
  try {
    await rest.put(route, { body: commands });
    console.log(`Registered ${commands.length} implemented Shoreline District slash commands:`);
    for (const command of commands) console.log(` - /${command.name}`);
  } catch (error) {
    console.error("Slash-command registration failed:", error);
    process.exitCode = 1;
  }
})();