export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

type LogEvent = {
  level: LogLevel;
  name: string;
  message?: string;
  data?: Record<string, unknown>;
  ts: number;
};

function safeStringify(v: unknown): string {
  try {
    return JSON.stringify(v);
  } catch {
    return '"[unserializable]"';
  }
}

export function logEvent(
  level: LogLevel,
  name: string,
  params?: { message?: string; data?: Record<string, unknown> },
): void {
  // Production: keep warnings/errors; allow compact `ml.*` info for assistant/reco telemetry.
  const prodInfoMl = !__DEV__ && level === 'info' && name.startsWith('ml.');
  if (!__DEV__ && (level === 'debug' || (level === 'info' && !prodInfoMl))) {
    return;
  }

  const evt: LogEvent = {
    level,
    name,
    message: params?.message,
    data: params?.data,
    ts: Date.now(),
  };

  // Keep logging lightweight and always available; can later be replaced by Sentry/Datadog/etc.
  const line = `[${new Date(evt.ts).toISOString()}] ${evt.level.toUpperCase()} ${evt.name}` +
    (evt.message ? ` - ${evt.message}` : '') +
    (evt.data ? ` ${safeStringify(evt.data)}` : '');

  // eslint-disable-next-line no-console
  if (level === 'error') console.error(line);
  // eslint-disable-next-line no-console
  else if (level === 'warn') console.warn(line);
  // eslint-disable-next-line no-console
  else console.log(line);
}

