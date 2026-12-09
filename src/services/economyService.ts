/**
 * Persistence contract for credits. To be implemented with Prisma once model is defined
 */
export interface CreditsRepository {
  getBalance(playerUuid: string): Promise<number>;
  addCredits(playerUuid: string, amount: number): Promise<number>;
}

export class EconomyService {
  constructor(private readonly creditsRepository: CreditsRepository) {}

  getBalance(playerUuid: string): Promise<number> {
    this.validateUuid(playerUuid);
    return this.creditsRepository.getBalance(playerUuid);
  }

  /**
   * Adds credits and returns the resulting balance.
   */
  addCredits(playerUuid: string, amount: number): Promise<number> {
    this.validateUuid(playerUuid);

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new RangeError("Credit amount must be a positive safe integer.");
    }

    return this.creditsRepository.addCredits(playerUuid, amount);
  }

  private validateUuid(playerUuid: string): void {
    if (!playerUuid.trim()) {
      throw new Error("Player UUID is required.");
    }
  }
}
