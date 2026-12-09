import { Client, GatewayIntentBits } from "discord.js";
import { env } from "./config/env.js";

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once("ready", () => {
  console.log(`Logged in as ${client.user?.tag}`);
});

client.login(env.discordToken);
