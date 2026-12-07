/**
 * Expo Push API (HTTPS) — same shape as documented at
 * https://docs.expo.dev/push-notifications/sending-notifications/
 */
export type ExpoPushMessage = {
  to: string;
  title?: string;
  body?: string;
  sound?: string | null;
  data?: Record<string, string>;
  channelId?: string;
  categoryId?: string;
  priority?: 'default' | 'normal' | 'high';
};

/** Expo accepts at most 100 messages per request. */
export async function sendExpoPush(messages: ExpoPushMessage[]): Promise<void> {
  if (messages.length === 0) return;
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
    },
    body: JSON.stringify(messages),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Expo push failed: HTTP ${res.status} ${text}`);
  }
}

export async function sendExpoPushBatched(messages: ExpoPushMessage[]): Promise<void> {
  const max = 100;
  for (let i = 0; i < messages.length; i += max) {
    await sendExpoPush(messages.slice(i, i + max));
  }
}
