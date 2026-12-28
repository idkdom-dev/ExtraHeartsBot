-- AlterTable
ALTER TABLE "DailyGuildXp"
ADD COLUMN "creditsAwarded" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN "rewardedAt" TIMESTAMP(3);
