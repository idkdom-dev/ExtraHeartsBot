import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { canUseAdminCommand } from "./adminAccess.js";
import type { DailyLeaderboardRepository } from "../repositories/dailyLeaderboardRepository.js";

function parseDate(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Date must be a valid YYYY-MM-DD value.");
  }
  return date;
}

export const doubleCreditCommand = {
  data: new SlashCommandBuilder()
    .setName("double-credit")
    .setDescription("Manage days with double guild credits.")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("add")
        .setDescription("Add a double-credit day.")
        .addStringOption((option) =>
          option
            .setName("date")
            .setDescription("UTC date in YYYY-MM-DD format.")
            .setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("remove")
        .setDescription("Remove a double-credit day.")
        .addStringOption((option) =>
          option
            .setName("date")
            .setDescription("UTC date in YYYY-MM-DD format.")
            .setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("list")
        .setDescription("List configured double-credit days."),
    ),

  async execute(
    interaction: ChatInputCommandInteraction,
    repository: DailyLeaderboardRepository,
  ): Promise<void> {
    if (!canUseAdminCommand(interaction)) {
      await interaction.reply({
        content: "You need the Administrator permission to use this command.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    try {
      const subcommand = interaction.options.getSubcommand();

      if (subcommand === "list") {
        const dates = await repository.listDoubleCreditDays();
        const response =
          dates.length === 0
            ? "No double-credit days are configured."
            : dates.map((date) => date.toISOString().slice(0, 10)).join(", ");

        await interaction.reply({
          content: response,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      const date = parseDate(interaction.options.getString("date", true));
      const dateKey = date.toISOString().slice(0, 10);

      if (subcommand === "add") {
        await repository.addDoubleCreditDay(date, interaction.user.id);
        await interaction.reply({
          content: `Added ${dateKey} as a double-credit day.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await repository.removeDoubleCreditDay(date);
      await interaction.reply({
        content: `Removed ${dateKey} from double-credit days.`,
        flags: MessageFlags.Ephemeral,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "An unknown error occurred.";
      await interaction.reply({
        content: `Could not update double-credit days: ${message}`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
