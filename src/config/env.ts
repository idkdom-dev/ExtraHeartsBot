import dotenv from "dotenv";

dotenv.config();

export const env = {
  discordToken: process.env.BOT_TOKEN!,
  hypixelApiKey: process.env.HYPIXEL_API_KEY!,
};
