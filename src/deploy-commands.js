const { REST, Routes } = require("discord.js");
const config = require("./config");
const commands = require("./commands");

async function main() {
  const rest = new REST({ version: "10" }).setToken(config.token());
  const route = config.guildId
    ? Routes.applicationGuildCommands(config.clientId(), config.guildId)
    : Routes.applicationCommands(config.clientId());
  await rest.put(route, { body: commands });
  console.log(`Registered ${commands.length} slash commands${config.guildId ? ` in guild ${config.guildId}` : " globally"}.`);
}

main().catch(error => {
  console.error("Could not register slash commands:", error);
  process.exitCode = 1;
});
