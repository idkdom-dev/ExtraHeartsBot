import { Client, Events, GatewayIntentBits } from "discord.js";
import cron from "node-cron";
import { creditsCommand } from "./commands/credits.js";
import { doubleCreditCommand } from "./commands/doubleCredit.js";
import { lbCommand } from "./commands/lb.js";
import { memberCommand } from "./commands/member.js";
// import { leaderboardTestCommand } from "./commands/leaderboardTest.js";
import { env } from "./config/env.js";
import {
  HypixelGuildProvider,
  type HypixelClient,
} from "./integrations/hypixelGuildProvider.js";
import { runDailyLeaderboard } from "./jobs/dailyLeaderboard.js";
import { runDailyUserCleanup } from "./jobs/dailyUserCleanup.js";
import {
  createPrismaClient,
  PrismaDailyLeaderboardRepository,
} from "./repositories/profileRepository.js";
import { GuildService } from "./services/guildService.js";
import { EconomyService } from "./services/economyService.js";
import { RewardService } from "./services/rewardService.js";

interface HypixelApiConstructor {
  new (apiKey: string): HypixelClient;
}

const HypixelAPI = (
  require("hypixel-api-reborn") as {
    Client: HypixelApiConstructor;
  }
).Client;
const hypixel = new HypixelAPI(env.hypixelApiKey);
const prisma = createPrismaClient(env.databaseUrl);
const repository = new PrismaDailyLeaderboardRepository(prisma);
const economyService = new EconomyService(repository);
const guildService = new GuildService(
  new HypixelGuildProvider(hypixel, env.hypixelGuildName, repository),
);
const rewardService = new RewardService();

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

const dailyLeaderboardDependencies = {
  client,
  channelId: env.discordLeaderboardChannelId,
  guildService,
  rewardService,
  repository,
};

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);

  void (async () => {
    const guild = await readyClient.guilds.fetch(env.discordGuildId);
    await readyClient.application.commands.set([]);
    await guild.commands.set([
      doubleCreditCommand.data.toJSON(),
      creditsCommand.data.toJSON(),
      lbCommand.data.toJSON(),
      memberCommand.data.toJSON(),
      // leaderboardTestCommand.data.toJSON(),
    ]);
  })().catch((error: unknown) => {
    console.error("Failed to register slash commands:", error);
  });

  cron.schedule(
    env.dailyLeaderboardCron,
    () => {
      void (async () => {
        await runDailyLeaderboard({
          ...dailyLeaderboardDependencies,
        });

        const deletedUsers = await runDailyUserCleanup({ repository });
        console.log(`Daily user cleanup deleted ${deletedUsers} users.`);
      })().catch((error: unknown) => {
        console.error("Daily leaderboard task failed:", error);
      });
    },
    {
      timezone: "UTC",
    },
  );
});

client.on(Events.InteractionCreate, (interaction) => {
  if (!interaction.isChatInputCommand()) {
    return;
  }

  if (interaction.commandName === doubleCreditCommand.data.name) {
    void doubleCreditCommand
      .execute(interaction, repository)
      .catch((error: unknown) => {
        console.error("Double-credit command failed:", error);
      });
    return;
  }

  if (interaction.commandName === creditsCommand.data.name) {
    void creditsCommand
      .execute(interaction, economyService)
      .catch((error: unknown) => {
        console.error("Credits command failed:", error);
      });
    return;
  }

  if (interaction.commandName === lbCommand.data.name) {
    void lbCommand.execute(interaction, repository).catch((error: unknown) => {
      console.error("Credits leaderboard command failed:", error);
    });
    return;
  }

  if (interaction.commandName === memberCommand.data.name) {
    void memberCommand
      .execute(interaction, repository)
      .catch((error: unknown) => {
        console.error("Member command failed:", error);
      });
  }

  // Commented out as it's a test command, doesn't need to be used in deployment
  // if (interaction.commandName === leaderboardTestCommand.data.name) {
  //   void leaderboardTestCommand
  //     .execute(interaction, dailyLeaderboardDependencies)
  //     .catch((error: unknown) => {
  //       console.error("Leaderboard test command failed:", error);
  //     });
  // }
});

client.on(Events.InteractionCreate, (interaction) => {
  if (!interaction.isAutocomplete()) {
    return;
  }

  if (interaction.commandName === creditsCommand.data.name) {
    void creditsCommand
      .autocomplete(interaction, economyService)
      .catch((error: unknown) => {
        console.error("Credits autocomplete failed:", error);
      });
    return;
  }

  if (interaction.commandName === lbCommand.data.name) {
    void lbCommand
      .autocomplete(interaction, repository)
      .catch((error: unknown) => {
        console.error("Credits leaderboard autocomplete failed:", error);
      });
    return;
  }

  if (interaction.commandName === memberCommand.data.name) {
    void memberCommand
      .autocomplete(interaction, repository)
      .catch((error: unknown) => {
        console.error("Member autocomplete failed:", error);
      });
  }
});

client.login(env.discordToken);
