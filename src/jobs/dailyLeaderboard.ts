import { EmbedBuilder, type Client } from "discord.js";
import type { DailyLeaderboardRepository } from "../repositories/dailyLeaderboardRepository.js";
import type { GuildService } from "../services/guildService.js";
import type { RewardService } from "../services/rewardService.js";

export interface DailyLeaderboardDependencies {
  client: Client;
  channelId: string;
  guildService: GuildService;
  rewardService: RewardService;
  repository: DailyLeaderboardRepository;
}

export function getDailyLeaderboardDate(now = new Date()): Date {
  const date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  date.setUTCDate(date.getUTCDate() - 1);
  return date;
}

export function createDailyLeaderboardEmbed(
  date: Date,
  rewards: readonly {
    uuid: string;
    name: string;
    dailyGexp: number;
    creditsAwarded: number;
  }[],
  doubleCredits: boolean,
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`Daily Leaderboard | ${date.toISOString().slice(0, 10)}`)
    .setColor("Red")
    .setFooter({
      text: doubleCredits
        ? "**DOUBLE GUILD CREDITS ACTIVE**"
        : "Regular Guild Credits Awarded",
    });

  if (rewards.length === 0) {
    return embed.setDescription("No guild GEXP was recorded for this day.");
  }

  const columns = [
    rewards.filter((_, index) => index % 2 === 0),
    rewards.filter((_, index) => index % 2 === 1),
  ];

  return embed.addFields(
    columns
      .filter((column) => column.length > 0)
      .map((column) => ({
        name: "\u200B",
        value: column
          .map((reward) => {
            const rank = rewards.indexOf(reward) + 1;
            return (
              `**${rank}. ${reward.name}**` +
              `${reward.dailyGexp.toLocaleString("en-US")} GEXP | ` +
              `${reward.creditsAwarded.toLocaleString("en-US")} credits`
            );
          })
          .join("\n"),
        inline: true,
      })),
  );
}

export async function runDailyLeaderboard(
  dependencies: DailyLeaderboardDependencies,
  now = new Date(),
): Promise<void> {
  const date = getDailyLeaderboardDate(now);
  const doubleCredits = await dependencies.repository.isDoubleCreditDay(date);
  const creditMultiplier = doubleCredits ? 2 : 1;

  const members = await dependencies.guildService.getMembers(date);
  const rankedMembers = [...members].sort(
    (left, right) => right.dailyGexp - left.dailyGexp,
  );
  const rewards = dependencies.rewardService.calculateDailyRewards(
    rankedMembers,
    creditMultiplier,
  );

  await dependencies.repository.recordDailyLeaderboard(
    date,
    rankedMembers.map((member, index) => ({
      uuid: member.uuid,
      name: member.name,
      xp: member.dailyGexp,
      position: index + 1,
    })),
    rewards.map((reward) => ({
      uuid: reward.uuid,
      amount: reward.creditsAwarded,
    })),
  );

  const channel = await dependencies.client.channels.fetch(
    dependencies.channelId,
  );
  if (!channel?.isSendable()) {
    throw new Error(
      `Discord leaderboard channel ${dependencies.channelId} is not text-based.`,
    );
  }

  await channel.send({
    embeds: [createDailyLeaderboardEmbed(date, rewards, doubleCredits)],
  });
}
