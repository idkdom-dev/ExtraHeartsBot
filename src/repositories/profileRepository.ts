import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import type {
  CreditChangeResult,
  CreditsRepository,
  CreditOperation,
} from "../services/economyService.js";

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

export interface CreditsLeaderboardEntry {
  minecraftName: string;
  guildRank: string;
  credits: bigint;
}

export interface CreditsLeaderboardPage {
  entries: CreditsLeaderboardEntry[];
  total: number;
}

export interface CreditsLeaderboardRepository {
  getCreditsLeaderboardPage(
    skip: number,
    take: number,
  ): Promise<CreditsLeaderboardPage>;
  getCreditsLeaderboardPosition(username: string): Promise<number | null>;
  searchMinecraftNames(query: string): Promise<string[]>;
}

export interface MemberProfile {
  minecraftUuid: string;
  minecraftName: string;
  guildRank: string;
  credits: bigint;
  totalDailyXp: bigint;
  leaderboardDays: number;
  createdAt: Date;
}

export interface MemberProfileRepository {
  getMemberProfile(username: string): Promise<MemberProfile | null>;
  searchMinecraftNames(query: string): Promise<string[]>;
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

export class PrismaDailyLeaderboardRepository
  implements
    DailyLeaderboardRepository,
    CreditsRepository,
    CreditsLeaderboardRepository,
    MemberProfileRepository
{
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

  async getBalance(playerUuid: string): Promise<number> {
    const user = await this.prisma.user.findUnique({
      where: { minecraftUuid: playerUuid },
      select: { credits: true },
    });

    if (!user) {
      throw new Error(`No user found for UUID ${playerUuid}.`);
    }

    return Number(user.credits);
  }

  async addCredits(playerUuid: string, amount: number): Promise<number> {
    const user = await this.prisma.user.update({
      where: { minecraftUuid: playerUuid },
      data: {
        credits: {
          increment: BigInt(amount),
        },
      },
      select: { credits: true },
    });

    return Number(user.credits);
  }

  async searchMinecraftNames(query: string): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: query
        ? {
            minecraftName: {
              contains: query,
              mode: "insensitive",
            },
          }
        : undefined,
      distinct: ["minecraftName"],
      orderBy: { minecraftName: "asc" },
      take: 25,
      select: { minecraftName: true },
    });

    return users.map((user) => user.minecraftName);
  }

  async changeCreditsByMinecraftName(
    username: string,
    operation: CreditOperation,
    amount: number,
    adminId: string,
  ): Promise<CreditChangeResult> {
    return this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.findFirst({
        where: {
          minecraftName: {
            equals: username,
            mode: "insensitive",
          },
        },
        select: {
          id: true,
          credits: true,
        },
      });

      if (!user) {
        throw new Error(`No user found with Minecraft username "${username}".`);
      }

      let credits = user.credits;
      let transactionAmount = BigInt(amount);

      if (operation === "add") {
        credits += transactionAmount;
      } else if (operation === "subtract") {
        if (user.credits < transactionAmount) {
          throw new Error(
            `Cannot subtract ${amount} credits from ${username}; their balance is ${user.credits}.`,
          );
        }
        credits -= transactionAmount;
        transactionAmount = -transactionAmount;
      } else {
        transactionAmount = BigInt(amount) - user.credits;
        credits = BigInt(amount);
      }

      const updatedUser = await transaction.user.update({
        where: { id: user.id },
        data: { credits },
        select: { credits: true },
      });

      await transaction.creditTransaction.create({
        data: {
          userId: user.id,
          amount: transactionAmount,
          reason: `Admin credit ${operation} by ${adminId}`,
          adminId,
        },
      });

      return {
        previousBalance: Number(user.credits),
        finalBalance: Number(updatedUser.credits),
      };
    });
  }

  async getCreditsByMinecraftName(username: string): Promise<number> {
    const user = await this.prisma.user.findFirst({
      where: {
        minecraftName: {
          equals: username,
          mode: "insensitive",
        },
      },
      select: { credits: true },
    });

    if (!user) {
      throw new Error(`No user found with Minecraft username "${username}".`);
    }

    return Number(user.credits);
  }

  async getCreditsLeaderboardPage(
    skip: number,
    take: number,
  ): Promise<CreditsLeaderboardPage> {
    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        orderBy: [{ credits: "desc" }, { id: "asc" }],
        skip,
        take,
        select: {
          minecraftName: true,
          guildRank: true,
          credits: true,
        },
      }),
      this.prisma.user.count(),
    ]);

    return { entries: users, total };
  }

  async getCreditsLeaderboardPosition(
    username: string,
  ): Promise<number | null> {
    const user = await this.prisma.user.findFirst({
      where: {
        minecraftName: {
          equals: username,
          mode: "insensitive",
        },
      },
      orderBy: { id: "asc" },
      select: { id: true, credits: true },
    });

    if (!user) {
      return null;
    }

    const usersAhead = await this.prisma.user.count({
      where: {
        OR: [
          { credits: { gt: user.credits } },
          { credits: user.credits, id: { lt: user.id } },
        ],
      },
    });

    return usersAhead + 1;
  }

  async getMemberProfile(username: string): Promise<MemberProfile | null> {
    return this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.findFirst({
        where: {
          minecraftName: {
            equals: username,
            mode: "insensitive",
          },
        },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          minecraftUuid: true,
          minecraftName: true,
          guildRank: true,
          credits: true,
          createdAt: true,
        },
      });

      if (!user) {
        return null;
      }

      const dailyXp = await transaction.dailyGuildXp.aggregate({
        where: { userId: user.id },
        _sum: { xp: true },
        _count: { _all: true },
      });

      return {
        minecraftUuid: user.minecraftUuid,
        minecraftName: user.minecraftName,
        guildRank: user.guildRank,
        credits: user.credits,
        totalDailyXp: dailyXp._sum.xp ?? 0n,
        leaderboardDays: dailyXp._count._all,
        createdAt: user.createdAt,
      };
    });
  }
}

export function createPrismaClient(databaseUrl: string): PrismaClient {
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  return new PrismaClient({ adapter });
}
