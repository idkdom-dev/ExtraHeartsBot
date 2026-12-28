/*
  Warnings:

  - You are about to drop the column `discordId` on the `User` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "User_discordId_key";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "discordId",
ADD COLUMN     "guildRank" TEXT NOT NULL DEFAULT 'Rookie';
