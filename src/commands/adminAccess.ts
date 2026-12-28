import {
  PermissionFlagsBits,
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
} from "discord.js";
import { env } from "../config/env.js";

const EXPLICIT_COMMAND_USER_ID = env.discordAdminId;

export function canUseAdminCommand(
  interaction: ChatInputCommandInteraction | AutocompleteInteraction,
): boolean {
  if (!interaction.inGuild()) {
    return false;
  }

  return (
    interaction.user.id === EXPLICIT_COMMAND_USER_ID ||
    interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ===
      true
  );
}
