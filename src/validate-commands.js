const fs = require("node:fs");
const path = require("node:path");

const EXCLUDED_FILES = new Set(["command.js", "gang.js", "rp.js"]);
const commandsPath = path.join(__dirname, "commands");
const files = fs.readdirSync(commandsPath).filter(file => file.endsWith(".js") && !EXCLUDED_FILES.has(file)).sort();
const names = new Set();
let failed = false;

for (const file of files) {
  try {
    const command = require(path.join(commandsPath, file));
    if (!command.data || typeof command.data.toJSON !== "function" || typeof command.execute !== "function") {
      throw new Error("Command must export data (SlashCommandBuilder) and execute().");
    }
    const data = command.data.toJSON();
    if (names.has(data.name)) throw new Error(`Duplicate slash command name: /${data.name}`);
    names.add(data.name);
    console.log(`[OK] /${data.name} (${file})`);
  } catch (error) {
    failed = true;
    console.error(`[FAIL] ${file}: ${error.stack || error.message}`);
  }
}

console.log(`Validated ${files.length} command file(s); ${names.size} valid slash command(s).`);
if (failed) process.exit(1);
