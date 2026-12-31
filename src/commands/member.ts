import {
  EmbedBuilder,
  MessageFlags,
  SlashCommandBuilder,
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
} from "discord.js";
import type { MemberProfileRepository } from "../repositories/profileRepository.js";

export const memberCommand = {
  data: new SlashCommandBuilder()
    .setName("member")
    .setDescription("Check a guild member's profile and credits.")
    .addStringOption((option) =>
      option
        .setName("username")
        .setDescription("Minecraft username to look up.")
        .setRequired(true)
        .setAutocomplete(true),
    ),

  async execute(
    interaction: ChatInputCommandInteraction,
    repository: MemberProfileRepository,
  ): Promise<void> {
    try {
      const username = interaction.options.getString("username", true);
      const profile = await repository.getMemberProfile(username);

      if (!profile) {
        await interaction.reply({
          content: `No member profile found for "${username}".`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      const embed = new EmbedBuilder()
        .setColor("Red")
        .setTitle(`${profile.minecraftName}'s Member Profile`)
        .addFields(
          {
            name: "Guild Rank",
            value: profile.guildRank,
            inline: true,
          },
          {
            name: "Guild Credits",
            value: profile.credits.toLocaleString("en-US"),
          },
          {
            name: "Profile Tracked Since",
            value: `<t:${Math.floor(profile.createdAt.getTime() / 1000)}:D>`,
            inline: true,
          },
        );

      await interaction.reply({ embeds: [embed] });
    } catch (error: unknown) {
      console.error("Failed to load member profile:", error);
      await interaction.reply({
        content: "Could not load that member profile.",
        flags: MessageFlags.Ephemeral,
      });
    }
  },

  async autocomplete(
    interaction: AutocompleteInteraction,
    repository: MemberProfileRepository,
  ): Promise<void> {
    const query = String(interaction.options.getFocused(true).value);
    const usernames = await repository.searchMinecraftNames(query);
    await interaction.respond(
      usernames.map((username) => ({ name: username, value: username })),
    );
  },
};
