import type { GuildMember } from "./guildService.js";
import type { EconomyService } from "./economyService.js";

const DAILY_REWARD_MEMBER_LIMIT = 10;
const GEXP_PER_CREDIT = 10_000;

export interface DailyReward {
  uuid: string;
  name: string;
  dailyGexp: number;
  creditsAwarded: number;
}

export class RewardService {
  constructor(
    private readonly economyService?: Pick<EconomyService, "addCredits">,
  ) {}

  /**
   * Calculate rewards without changing balances. This is useful for previewing
   * or announcing the leaderboard before credits are applied.
   */
  calculateDailyRewards(
    members: readonly GuildMember[],
    creditMultiplier = 1,
  ): DailyReward[] {
    if (
      !Number.isSafeInteger(creditMultiplier) ||
      creditMultiplier < 1
    ) {
      throw new RangeError(
        "Credit multiplier must be a positive safe integer.",
      );
    }

    return [...members]
      .sort((a, b) => b.dailyGexp - a.dailyGexp)
      .slice(0, DAILY_REWARD_MEMBER_LIMIT)
      .map((member) => ({
        uuid: member.uuid,
        name: member.name,
        dailyGexp: member.dailyGexp,
        creditsAwarded:
          Math.floor(member.dailyGexp / GEXP_PER_CREDIT) * creditMultiplier,
      }));
  }

  /**
   * Apply the calculated rewards. This is a separate step from calculating the rewards so that
   * the leaderboard can be previewed or announced before credits are applied.
   *
   * @param members The guild members to calculate rewards for.
   * @returns The calculated rewards, including the credits awarded.
   */
  async awardDailyRewards(
    members: readonly GuildMember[],
  ): Promise<DailyReward[]> {
    const rewards = this.calculateDailyRewards(members);

    for (const reward of rewards) {
      if (reward.creditsAwarded > 0) {
        if (!this.economyService) {
          throw new Error(
            "An economy service is required to award daily rewards.",
          );
        }
        await this.economyService.addCredits(
          reward.uuid,
          reward.creditsAwarded,
        );
      }
    }

    return rewards;
  }
}
