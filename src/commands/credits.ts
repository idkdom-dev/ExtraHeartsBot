import {
  MessageFlags,
  SlashCommandBuilder,
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  type SlashCommandSubcommandBuilder,
} from "discord.js";
import { canUseAdminCommand } from "./adminAccess.js";
import type {
  CreditOperation,
  EconomyService,
} from "../services/economyService.js";

function addCreditsOptions(
  subcommand: SlashCommandSubcommandBuilder,
  minimum: number,
): SlashCommandSubcommandBuilder {
  return subcommand
    .addStringOption((option) =>
      option
        .setName("username")
        .setDescription("Minecraft username.")
        .setRequired(true)
        .setAutocomplete(true),
    )
    .addIntegerOption((option) =>
      option
        .setName("amount")
        .setDescription("Credit amount.")
        .setRequired(true)
        .setMinValue(minimum)
        .setMaxValue(Number.MAX_SAFE_INTEGER),
    );
}

export const creditsCommand = {
  data: new SlashCommandBuilder()
    .setName("credits")
    .setDescription("Add, subtract, or set a user's guild credits.")
    .addSubcommand((subcommand) =>
      addCreditsOptions(
        subcommand
          .setName("add")
          .setDescription("Add guild credits to a user."),
        1,
      ),
    )
    .addSubcommand((subcommand) =>
      addCreditsOptions(
        subcommand
          .setName("subtract")
          .setDescription("Subtract guild credits from a user."),
        1,
      ),
    )
    .addSubcommand((subcommand) =>
      addCreditsOptions(
        subcommand
          .setName("set")
          .setDescription("Set a user's guild credits."),
        0,
      ),
    ),

  async execute(
    interaction: ChatInputCommandInteraction,
    economyService: EconomyService,
  ): Promise<void> {
    if (!canUseAdminCommand(interaction)) {
      await interaction.reply({
        content: "You need the Administrator permission to use this command.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    try {
      const operation = interaction.options.getSubcommand() as CreditOperation;
      const username = interaction.options.getString("username", true);
      const amount = interaction.options.getInteger("amount", true);

      const balance = await economyService.changeCredits(
        username,
        operation,
        amount,
        interaction.user.id,
      );

      await interaction.reply({
        content: `${username}'s guild credits are now ${balance}.`,
        flags: MessageFlags.Ephemeral,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "An unknown error occurred.";
      await interaction.reply({
        content: `Could not update guild credits: ${message}`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },

  async autocomplete(
    interaction: AutocompleteInteraction,
    economyService: EconomyService,
  ): Promise<void> {
    if (!canUseAdminCommand(interaction)) {
      await interaction.respond([]);
      return;
    }

    const query = interaction.options.getFocused(true).value;
    const usernames = await economyService.searchMinecraftNames(
      String(query),
    );
    await interaction.respond(
      usernames.map((username) => ({
        name: username,
        value: username,
      })),
    );
  },
};
