import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

export interface DailyLeaderboardEntry {
  uuid: string;
  name: string;
  xp: number;
  position: number;
}

export interface DailyLeaderboardAward {
  uuid: string;
  amount: number;
}

export interface DailyLeaderboardRepository {
  recordDailyLeaderboard(
    date: Date,
    entries: readonly DailyLeaderboardEntry[],
    awards: readonly DailyLeaderboardAward[],
  ): Promise<void>;
  isDoubleCreditDay(date: Date): Promise<boolean>;
  addDoubleCreditDay(date: Date, adminId: string): Promise<void>;
  removeDoubleCreditDay(date: Date): Promise<void>;
  listDoubleCreditDays(): Promise<Date[]>;
  getMinecraftNames(uuids: readonly string[]): Promise<Map<string, string>>;
  deleteInactiveUsers(): Promise<number>;
}

export class PrismaDailyLeaderboardRepository implements DailyLeaderboardRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async recordDailyLeaderboard(
    date: Date,
    entries: readonly DailyLeaderboardEntry[],
    awards: readonly DailyLeaderboardAward[],
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const users = new Map<string, number>();

      for (const entry of entries) {
        const user = await transaction.user.upsert({
          where: { minecraftUuid: entry.uuid },
          update: { minecraftName: entry.name },
          create: {
            minecraftUuid: entry.uuid,
            minecraftName: entry.name,
          },
        });
        users.set(entry.uuid, user.id);

        await transaction.dailyGuildXp.upsert({
          where: {
            userId_date: {
              userId: user.id,
              date,
            },
          },
          update: {
            xp: BigInt(entry.xp),
            position: entry.position,
          },
          create: {
            userId: user.id,
            date,
            xp: BigInt(entry.xp),
            position: entry.position,
          },
        });
      }

      for (const award of awards) {
        if (award.amount <= 0) {
          continue;
        }

        const userId = users.get(award.uuid);
        if (userId === undefined) {
          throw new Error(
            `Cannot award credits for unknown UUID: ${award.uuid}`,
          );
        }

        const rewardClaim = await transaction.dailyGuildXp.updateMany({
          where: {
            userId,
            date,
            rewardedAt: null,
          },
          data: {
            creditsAwarded: BigInt(award.amount),
            rewardedAt: new Date(),
          },
        });

        if (rewardClaim.count === 0) {
          continue;
        }

        await transaction.user.update({
          where: { id: userId },
          data: {
            credits: {
              increment: BigInt(award.amount),
            },
          },
        });
        await transaction.creditTransaction.create({
          data: {
            userId,
            amount: BigInt(award.amount),
            reason: `Daily guild credits for ${date.toISOString().slice(0, 10)}`,
          },
        });
      }
    });
  }

  async isDoubleCreditDay(date: Date): Promise<boolean> {
    const day = await this.prisma.doubleCreditDay.findUnique({
      where: { date },
    });
    return day !== null;
  }

  async addDoubleCreditDay(date: Date, adminId: string): Promise<void> {
    await this.prisma.doubleCreditDay.upsert({
      where: { date },
      update: { createdBy: adminId },
      create: {
        date,
        createdBy: adminId,
      },
    });
  }

  async removeDoubleCreditDay(date: Date): Promise<void> {
    await this.prisma.doubleCreditDay.deleteMany({
      where: { date },
    });
  }

  async listDoubleCreditDays(): Promise<Date[]> {
    const days = await this.prisma.doubleCreditDay.findMany({
      orderBy: { date: "asc" },
    });
    return days.map((day) => day.date);
  }

  async getMinecraftNames(
    uuids: readonly string[],
  ): Promise<Map<string, string>> {
    if (uuids.length === 0) {
      return new Map();
    }

    const users = await this.prisma.user.findMany({
      where: {
        minecraftUuid: {
          in: [...uuids],
        },
      },
      select: {
        minecraftUuid: true,
        minecraftName: true,
      },
    });

    return new Map(
      users.map((user) => [user.minecraftUuid, user.minecraftName]),
    );
  }

  async deleteInactiveUsers(): Promise<number> {
    // Delete users who have no guild credits and no daily guild xp records
    const result = await this.prisma.user.deleteMany({
      where: {
        credits: 0n,
        dailyXp: {
          none: {},
        },
      },
    });

    return result.count;
  }
}

export function createPrismaClient(databaseUrl: string): PrismaClient {
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  return new PrismaClient({ adapter });
}
