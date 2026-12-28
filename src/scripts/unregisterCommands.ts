import "dotenv/config";
import { REST, Routes } from "discord.js";

const token = process.env.DISCORD_TOKEN!;
const clientId = process.env.DISCORD_CLIENT_ID!;
const guildId = process.env.DISCORD_GUILD_ID!;

const rest = new REST({ version: "10" }).setToken(token);

async function unregisterCommands() {
  // Remove all guild-specific commands
  await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
    body: [],
  });

  // Remove all global commands
  await rest.put(Routes.applicationCommands(clientId), { body: [] });

  console.log("Successfully unregistered all application commands.");
}

unregisterCommands().catch(console.error);
