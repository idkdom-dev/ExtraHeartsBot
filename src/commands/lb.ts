import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  EmbedBuilder,
  MessageFlags,
  SlashCommandBuilder,
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
} from "discord.js";
import type {
  CreditsLeaderboardEntry,
  CreditsLeaderboardRepository,
} from "../repositories/profileRepository.js";

const PAGE_SIZE = 10;
const COLLECTOR_TIMEOUT_MS = 60_000;

function formatGuildRank(guildRank: string): string {
  switch (guildRank.toUpperCase()) {
    case "GUILDMASTER":
      return "[GM]";
    case "STAFF":
      return "[STAFF]";
    case "GENERAL":
      return "[IV]";
    case "SERGEANT":
      return "[III]";
    case "PRIVATE":
      return "[II]";
    case "ROOKIE":
      return "[I]";
    default:
      return `[${guildRank}]`;
  }
}

function createEmbed(
  entries: CreditsLeaderboardEntry[],
  total: number,
  startIndex: number,
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor("Red")
    .setTitle("Guild Credits Leaderboard")
    .setAuthor({
      name: "Extra Hearts",
      url: "https://extraheartsguild.webnode.com/",
      iconURL:
        "https://cdn.discordapp.com/avatars/1106906856334565387/4f334cd265a071ea19cd83b42127f782.webp?size=256",
    })
    .setFooter({
      text: `Page ${Math.floor(startIndex / PAGE_SIZE) + 1} of ${Math.max(1, Math.ceil(total / PAGE_SIZE))} | Bot made by @idkdom`,
      iconURL:
        "https://cdn.discordapp.com/avatars/1101610763057102929/4dfb55a51e44eea78b6e6259e7b98578.webp?size=160",
    });

  if (entries.length === 0) {
    return embed.setDescription("No guild credits have been recorded yet.");
  }

  return embed.addFields(
    entries.flatMap((entry, index) => {
      const field = {
        name: `#${startIndex + index + 1} ${formatGuildRank(entry.guildRank)} ${entry.minecraftName}`,
        value: `${entry.credits.toLocaleString()} Guild Credits`,
        inline: true,
      };

      return index % 2 === 1
        ? [field, { name: "\u200B", value: "\u200B", inline: true }]
        : [field];
    }),
  );
}

function createButtons(startIndex: number, total: number) {
  const lastPageStart = Math.max(
    0,
    Math.ceil(total / PAGE_SIZE) * PAGE_SIZE - PAGE_SIZE,
  );

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("lb:first")
      .setLabel("<<")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(startIndex === 0),
    new ButtonBuilder()
      .setCustomId("lb:previous")
      .setLabel("<")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(startIndex === 0),
    new ButtonBuilder()
      .setCustomId("lb:next")
      .setLabel(">")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(startIndex >= lastPageStart),
    new ButtonBuilder()
      .setCustomId("lb:last")
      .setLabel(">>")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(startIndex >= lastPageStart),
  );
}

export const lbCommand = {
  data: new SlashCommandBuilder()
    .setName("lb")
    .setDescription("Displays the guild credits leaderboard.")
    .addStringOption((option) =>
      option
        .setName("username")
        .setDescription("Jump to a specific guild member.")
        .setAutocomplete(true),
    ),

  async execute(
    interaction: ChatInputCommandInteraction,
    repository: CreditsLeaderboardRepository,
  ): Promise<void> {
    try {
      const username = interaction.options.getString("username");
      let startIndex = 0;

      if (username) {
        const position =
          await repository.getCreditsLeaderboardPosition(username);
        if (position === null) {
          await interaction.reply({
            content: `No leaderboard entry found for "${username}".`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        startIndex = Math.floor((position - 1) / PAGE_SIZE) * PAGE_SIZE;
      }

      const page = await repository.getCreditsLeaderboardPage(
        startIndex,
        PAGE_SIZE,
      );
      let total = page.total;
      const embed = createEmbed(page.entries, page.total, startIndex);
      const response = await interaction.reply({
        embeds: [embed],
        components: [createButtons(startIndex, total)],
        withResponse: true,
      });
      const message = response.resource?.message;

      if (!message) {
        throw new Error("Could not retrieve the leaderboard message.");
      }

      const collector = message.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: COLLECTOR_TIMEOUT_MS,
      });

      collector.on("collect", async (buttonPress) => {
        if (buttonPress.user.id !== interaction.user.id) {
          await buttonPress.reply({
            content: "These buttons aren't for you.",
            flags: MessageFlags.Ephemeral,
          });
          return;
        }

        if (buttonPress.customId === "lb:first") {
          startIndex = 0;
        } else if (buttonPress.customId === "lb:previous") {
          startIndex = Math.max(0, startIndex - PAGE_SIZE);
        } else if (buttonPress.customId === "lb:next") {
          startIndex = Math.min(
            Math.max(0, Math.ceil(total / PAGE_SIZE) * PAGE_SIZE - PAGE_SIZE),
            startIndex + PAGE_SIZE,
          );
        } else if (buttonPress.customId === "lb:last") {
          startIndex = Math.max(
            0,
            Math.ceil(total / PAGE_SIZE) * PAGE_SIZE - PAGE_SIZE,
          );
        }

        try {
          const nextPage = await repository.getCreditsLeaderboardPage(
            startIndex,
            PAGE_SIZE,
          );
          total = nextPage.total;
          await buttonPress.update({
            embeds: [createEmbed(nextPage.entries, nextPage.total, startIndex)],
            components: [createButtons(startIndex, nextPage.total)],
          });
          collector.resetTimer();
        } catch (error: unknown) {
          console.error("Failed to update credits leaderboard page:", error);
          await buttonPress.reply({
            content: "Could not load that leaderboard page.",
            flags: MessageFlags.Ephemeral,
          });
        }
      });

      collector.on("end", () => {
        void interaction
          .editReply({ components: [] })
          .catch((error: unknown) => {
            console.error("Failed to disable leaderboard buttons:", error);
          });
      });
    } catch (error: unknown) {
      console.error("Failed to display credits leaderboard:", error);
      const content = "Could not load the guild credits leaderboard.";
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content,
          flags: MessageFlags.Ephemeral,
        });
      } else {
        await interaction.reply({
          content,
          flags: MessageFlags.Ephemeral,
        });
      }
    }
  },

  async autocomplete(
    interaction: AutocompleteInteraction,
    repository: CreditsLeaderboardRepository,
  ): Promise<void> {
    const query = String(interaction.options.getFocused(true).value);
    const usernames = await repository.searchMinecraftNames(query);
    await interaction.respond(
      usernames.map((username) => ({ name: username, value: username })),
    );
  },
};
