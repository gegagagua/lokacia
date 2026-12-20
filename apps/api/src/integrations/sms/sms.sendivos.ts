import type { SmsProvider } from './sms';

/** Sendivos REST API (`POST /api/v1/messages`, Bearer key with the `messages:send` scope). */
export class SendivosSms implements SmsProvider {
  readonly name = 'sendivos';
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly sender: string,
  ) {
    if (!apiKey) throw new Error('SMS_API_KEY is required when SMS_PROVIDER=sendivos');
  }

  async send(to: string, text: string, idempotencyKey?: string) {
    const res = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/v1/messages`, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ channel: 'sms', to, body: text, ...(this.sender ? { sender: this.sender } : {}), ...(idempotencyKey ? { idempotency_key: idempotencyKey } : {}) }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => null)) as { data?: { id?: string | number; uuid?: string }; message?: string } | null;
    if (!res.ok) throw new Error(`Sendivos ${res.status}: ${(json?.message ?? 'request refused').slice(0, 200)}`);
    return { id: String(json?.data?.uuid ?? json?.data?.id ?? '') };
  }
}
