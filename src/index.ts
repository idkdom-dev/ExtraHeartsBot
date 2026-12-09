import { Client, Events, GatewayIntentBits } from "discord.js";
import { env } from "./config/env.js";

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
});

client.login(env.discordToken);
