import type { DailyLeaderboardRepository } from "../repositories/profileRepository.js";

export interface DailyUserCleanupDependencies {
  repository: DailyLeaderboardRepository;
}

export async function runDailyUserCleanup(
  dependencies: DailyUserCleanupDependencies,
): Promise<number> {
  return dependencies.repository.deleteInactiveUsers();
}
