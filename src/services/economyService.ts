export interface CreditsRepository {
  getBalance(playerUuid: string): Promise<number>;
  addCredits(playerUuid: string, amount: number): Promise<number>;
  searchMinecraftNames(query: string): Promise<string[]>;
  changeCreditsByMinecraftName(
    username: string,
    operation: CreditOperation,
    amount: number,
    adminId: string,
  ): Promise<CreditChangeResult>;
  getCreditsByMinecraftName(username: string): Promise<number>;
}

export type CreditOperation = "add" | "subtract" | "set";
export type CreditAction = CreditOperation | "get";

export interface CreditChangeResult {
  previousBalance: number;
  finalBalance: number;
}

export class EconomyService {
  constructor(private readonly creditsRepository: CreditsRepository) {}

  getBalance(playerUuid: string): Promise<number> {
    this.validateUuid(playerUuid);
    return this.creditsRepository.getBalance(playerUuid);
  }

  addCredits(playerUuid: string, amount: number): Promise<number> {
    this.validateUuid(playerUuid);

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new RangeError("Credit amount must be a positive safe integer.");
    }

    return this.creditsRepository.addCredits(playerUuid, amount);
  }

  searchMinecraftNames(query: string): Promise<string[]> {
    return this.creditsRepository.searchMinecraftNames(query);
  }

  changeCredits(
    username: string,
    operation: CreditOperation,
    amount: number,
    adminId: string,
  ): Promise<CreditChangeResult> {
    if (!username.trim()) {
      throw new Error("Minecraft username is required.");
    }

    if (!Number.isSafeInteger(amount)) {
      throw new RangeError("Credit amount must be a safe integer.");
    }

    const minimum = operation === "set" ? 0 : 1;
    if (amount < minimum) {
      throw new RangeError(
        operation === "set"
          ? "Credit amount cannot be negative."
          : "Credit amount must be a positive safe integer.",
      );
    }

    return this.creditsRepository.changeCreditsByMinecraftName(
      username,
      operation,
      amount,
      adminId,
    );
  }

  getCredits(username: string): Promise<number> {
    if (!username.trim()) {
      throw new Error("Minecraft username is required.");
    }

    return this.creditsRepository.getCreditsByMinecraftName(username);
  }

  private validateUuid(playerUuid: string): void {
    if (!playerUuid.trim()) {
      throw new Error("Player UUID is required.");
    }
  }
}
