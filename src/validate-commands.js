const fs = require("node:fs");
const path = require("node:path");

const commandsPath = path.join(__dirname, "commands");
const files = fs.readdirSync(commandsPath).filter(file => file.endsWith(".js") && file !== "command.js").sort();
const names = new Set();
let failed = false;

for (const file of files) {
  try {
    const command = require(path.join(commandsPath, file));
    if (!command.data || typeof command.data.toJSON !== "function" ||
        typeof command.execute !== "function") {
      throw new Error("Command must export data (SlashCommandBuilder) and execute().");
    }
    const name = command.data.toJSON().name;
    if (names.has(name)) throw new Error(`Duplicate command name: /${name}`);
    names.add(name);
    console.log(`[OK] /${name} (${file})`);
  } catch (error) {
    failed = true;
    console.error(`[FAIL] ${file}: ${error.message}`);
  }
}

console.log(`Validated ${files.length} command file(s); ${names.size} valid slash command(s).`);
if (failed) process.exit(1);
