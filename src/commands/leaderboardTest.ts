// import {
//   MessageFlags,
//   SlashCommandBuilder,
//   type ChatInputCommandInteraction,
// } from "discord.js";
// import { canUseAdminCommand } from "./adminAccess.js";
// import {
//   runDailyLeaderboard,
//   type DailyLeaderboardDependencies,
// } from "../jobs/dailyLeaderboard.js";

// export const leaderboardTestCommand = {
//   data: new SlashCommandBuilder()
//     .setName("leaderboard-test")
//     .setDescription("Run the daily leaderboard process and send its embed."),

//   async execute(
//     interaction: ChatInputCommandInteraction,
//     dependencies: DailyLeaderboardDependencies,
//   ): Promise<void> {
//     if (!canUseAdminCommand(interaction)) {
//       await interaction.reply({
//         content: "You need the Administrator permission to use this command.",
//         flags: MessageFlags.Ephemeral,
//       });
//       return;
//     }

//     await interaction.deferReply({ flags: MessageFlags.Ephemeral });

//     try {
//       await runDailyLeaderboard(dependencies);
//       await interaction.editReply({
//         content: "Daily leaderboard process completed and the embed was sent.",
//       });
//     } catch (error: unknown) {
//       const message =
//         error instanceof Error ? error.message : "An unknown error occurred.";
//       await interaction.editReply({
//         content: `Daily leaderboard process failed: ${message}`,
//       });
//     }
//   },
// };
