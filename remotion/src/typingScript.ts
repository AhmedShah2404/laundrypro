/** Keyframed copy for SearchTypingPill — typo + backspace + finish (~10s at 30fps). */
export type TypingKeyframe = { f: number; text: string };

function buildTypingScript(): TypingKeyframe[] {
  const rows: TypingKeyframe[] = [];
  let f = 12;
  const add = (text: string, gap: number) => {
    f += gap;
    rows.push({ f, text });
  };

  const header = 'How do I book ';
  for (let i = 1; i <= header.length; i++) {
    add(header.slice(0, i), i === 1 ? 3 : 2 + (i % 3));
  }

  const wrong = 'laundy';
  for (let i = 1; i <= wrong.length; i++) {
    add(header + wrong.slice(0, i), 3);
  }
  for (let i = wrong.length - 1; i >= 1; i--) {
    add(header + wrong.slice(0, i), 2);
  }

  const good = 'laundry';
  for (let i = 1; i <= good.length; i++) {
    add(header + good.slice(0, i), 2 + (i % 2));
  }

  const rest = ' pickup with Loomi?';
  const prefix = header + good;
  for (let i = 1; i <= rest.length; i++) {
    add(prefix + rest.slice(0, i), 2 + (i % 3));
  }

  return rows;
}

export const TYPING_SCRIPT = buildTypingScript();

export const SEARCH_TYPING_DURATION_FRAMES =
  (TYPING_SCRIPT[TYPING_SCRIPT.length - 1]?.f ?? 120) + 55;

export function textAtTypingFrame(frame: number): string {
  let out = '';
  for (const row of TYPING_SCRIPT) {
    if (frame >= row.f) out = row.text;
  }
  return out;
}
