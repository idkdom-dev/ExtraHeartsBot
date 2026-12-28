/**
 * Application-level shape for a guild member. The Hypixel integration should
 * translate the API's response into this shape before returning it.
 */
export interface GuildMember {
  uuid: string;
  name: string;
  dailyGexp: number;
}

/**
 * Keep the Hypixel SDK behind this boundary so services can be tested with a
 * small fake provider and don't depend on the SDK's response types.
 */
export interface GuildProvider {
  getMembers(date: Date): Promise<GuildMember[]>;
}

export class GuildService {
  constructor(private readonly guildProvider: GuildProvider) {}

  getMembers(date: Date): Promise<GuildMember[]> {
    return this.guildProvider.getMembers(date);
  }

  async getLeaderboard(
    limit = 10,
    date = new Date(),
  ): Promise<GuildMember[]> {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new RangeError("Leaderboard limit must be a positive integer.");
    }

    const members = await this.getMembers(date);
    return [...members]
      .sort((a, b) => b.dailyGexp - a.dailyGexp)
      .slice(0, limit);
  }
}