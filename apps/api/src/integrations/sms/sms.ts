export interface SmsProvider {
  readonly name: string;
  /** `idempotencyKey`: the same key never sends twice, so a retried job is safe. */
  send(to: string, text: string, idempotencyKey?: string): Promise<{ id: string }>;
}
export const SMS = Symbol('SMS');
