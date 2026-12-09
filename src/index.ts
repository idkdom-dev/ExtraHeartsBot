import { Client, Events, GatewayIntentBits } from "discord.js";
import { env } from "./config/env.js";
const HypixelAPI = require("hypixel-api-reborn");
const hypixel = new HypixelAPI(env.hypixelApiKey);
module.exports = { hypixel };

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
});

client.login(env.discordToken);
