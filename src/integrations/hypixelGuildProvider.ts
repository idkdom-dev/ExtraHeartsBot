import type { GuildProvider, GuildMember } from "../services/guildService.js";

interface HypixelGuildMember {
  uuid: string;
  expHistory: Array<{ day: string; exp: number }>;
}

interface HypixelGuild {
  members: HypixelGuildMember[];
}

interface HypixelPlayer {
  nickname: string;
}

export interface MinecraftNameProvider {
  getMinecraftNames(
    uuids: readonly string[],
  ): Promise<Map<string, string>>;
}

export interface HypixelClient {
  getGuild(
    searchParameter: "name",
    query: string,
  ): Promise<HypixelGuild>;
  getPlayer(query: string): Promise<HypixelPlayer>;
}

export class HypixelGuildProvider implements GuildProvider {
  constructor(
    private readonly client: HypixelClient,
    private readonly guildName: string,
    private readonly nameProvider: MinecraftNameProvider,
  ) {}

  private readonly guildCache = new Map<string, Promise<HypixelGuild>>();
  private readonly playerCache = new Map<
    string,
    Promise<HypixelPlayer>
  >();

  async getMembers(date: Date): Promise<GuildMember[]> {
    const dateKey = date.toISOString().slice(0, 10);
    let guildRequest = this.guildCache.get(dateKey);

    if (!guildRequest) {
      guildRequest = this.client.getGuild("name", this.guildName);
      this.guildCache.set(dateKey, guildRequest);
      guildRequest.catch(() => {
        this.guildCache.delete(dateKey);
      });
    }

    const guild = await guildRequest;
    const storedNames = await this.nameProvider.getMinecraftNames(
      guild.members.map((member) => member.uuid),
    );
    const members: GuildMember[] = [];

    for (const member of guild.members) {
      const playerCacheKey = `${dateKey}:${member.uuid}`;
      let playerRequest = this.playerCache.get(playerCacheKey);
      if (!playerRequest) {
        playerRequest = this.client.getPlayer(member.uuid);
        this.playerCache.set(playerCacheKey, playerRequest);
        playerRequest.catch(() => {
          this.playerCache.delete(playerCacheKey);
        });
      }

      let name = storedNames.get(member.uuid);
      try {
        const player = await playerRequest;
        name = player.nickname;
      } catch (error: unknown) {
        if (!name) {
          throw new Error(
            `Could not resolve Minecraft username for UUID ${member.uuid}.`,
            { cause: error },
          );
        }

        console.warn(
          `Could not refresh Minecraft username for UUID ${member.uuid}; using the stored name.`,
          error,
        );
      }

      const history = member.expHistory.find(
        (entry) => entry.day === dateKey,
      );

      members.push({
        uuid: member.uuid,
        name,
        dailyGexp: history?.exp ?? 0,
      });
    }

    return members;
  }
}
