import {
  MessageFlags,
  SlashCommandBuilder,
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
} from "discord.js";
import { canUseAdminCommand } from "./adminAccess.js";
import type {
  CreditAction,
  CreditOperation,
  EconomyService,
} from "../services/economyService.js";

export const creditsCommand = {
  data: new SlashCommandBuilder()
    .setName("credits")
    .setDescription("Manage a user's guild credits.")
    .addStringOption((option) =>
      option
        .setName("action")
        .setDescription("Choose a credit action.")
        .setRequired(true)
        .addChoices(
          { name: "add", value: "add" },
          { name: "set", value: "set" },
          { name: "subtract", value: "subtract" },
          { name: "get", value: "get" },
        ),
    )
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
        .setMinValue(0)
        .setMaxValue(Number.MAX_SAFE_INTEGER),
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
      const action = interaction.options.getString(
        "action",
        true,
      ) as CreditAction;
      const username = interaction.options.getString("username", true);
      const amount = interaction.options.getInteger("amount");

      let response: string;

      if (action === "get") {
        if (amount !== null) {
          throw new Error("The get action does not require an amount.");
        }

        const balance = await economyService.getCredits(username);
        response = `${username} has ${balance} guild credits.`;
      } else {
        if (amount === null) {
          throw new Error("The amount is required for this action.");
        }

        const result = await economyService.changeCredits(
          username,
          action as CreditOperation,
          amount,
          interaction.user.id,
        );

        if (action === "add") {
          response = `${username}'s ${result.previousBalance} guild credits have been increased by ${amount}, and they now have ${result.finalBalance}.`;
        } else if (action === "subtract") {
          response = `${username}'s ${result.previousBalance} guild credits have been decreased by ${amount}, and they now have ${result.finalBalance}.`;
        } else {
          response = `${username}'s ${result.previousBalance} guild credits have been set to ${amount}, and they now have ${result.finalBalance}.`;
        }
      }

      await interaction.reply({
        content: response,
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
    const usernames = await economyService.searchMinecraftNames(String(query));
    await interaction.respond(
      usernames.map((username) => ({
        name: username,
        value: username,
      })),
    );
  },
};
