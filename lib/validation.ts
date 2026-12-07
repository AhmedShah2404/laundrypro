/** In-app chat: keep payloads small and safe for Firestore documents. */
export const CHAT_MESSAGE_MAX_LENGTH = 2000;
export const ORDER_INSTRUCTIONS_MAX_LENGTH = 500;
export const PICKUP_WINDOW_MAX_LENGTH = 120;

export function clampChatMessage(text: string): string {
  const t = text.trim().replace(/\u0000/g, '');
  if (t.length <= CHAT_MESSAGE_MAX_LENGTH) return t;
  return t.slice(0, CHAT_MESSAGE_MAX_LENGTH);
}

export function clampInstructions(text: string): string {
  const t = text.trim().replace(/\u0000/g, '');
  if (t.length <= ORDER_INSTRUCTIONS_MAX_LENGTH) return t;
  return t.slice(0, ORDER_INSTRUCTIONS_MAX_LENGTH);
}

export function clampPickupWindow(text: string): string {
  const t = text.trim().replace(/\u0000/g, '');
  if (t.length <= PICKUP_WINDOW_MAX_LENGTH) return t;
  return t.slice(0, PICKUP_WINDOW_MAX_LENGTH);
}

/** Basic sanity check — not a full libphonenumber parse. */
export function isReasonablePhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}
