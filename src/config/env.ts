import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string): string | undefined {
  return process.env[name] || undefined;
}

export const env = {
  databaseUrl: required("DATABASE_URL"),
  discordToken: required("BOT_TOKEN"),
  discordLeaderboardChannelId: required("DISCORD_LEADERBOARD_CHANNEL_ID"),
  discordClientId: required("DISCORD_CLIENT_ID"),
  discordGuildId: required("DISCORD_GUILD_ID"),
  discordAdminId: optional("DISCORD_ADMIN_ID"),
  hypixelApiKey: required("HYPIXEL_API_KEY"),
  hypixelGuildName: required("HYPIXEL_GUILD_NAME"),
  dailyLeaderboardCron: optional("DAILY_LEADERBOARD_CRON") ?? "0 5 * * *",
};
