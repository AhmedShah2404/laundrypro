import Constants from 'expo-constants';
import { logEvent } from '@/lib/logger';
import { Platform } from 'react-native';

import { firebaseAssistantSuggest } from '@/services/mlFunctions';
import { hasFirebaseConfig } from '@/services/firebase';

type AppExtra = {
  googleWebClientId?: string;
  googleIosClientId?: string;
  googleAndroidClientId?: string;
  appleClientId?: string;
  awsRegion?: string;
  awsGraphqlEndpoint?: string;
  awsApiKey?: string;
  googleMapsApiKey?: string;
  aiEndpoint?: string;
  aiApiKey?: string;
  aiModel?: string;
};

function extra(): AppExtra {
  return (Constants.expoConfig?.extra as AppExtra | undefined) ?? {};
}

export function getAiRuntimeInfo(): {
  mode: 'cloud' | 'local';
  endpointHost: string;
  model: string;
} {
  const e = extra();
  const endpoint = e.aiEndpoint?.trim() ?? '';
  const model = e.aiModel?.trim() || 'gpt-4o-mini';
  if (!endpoint || !e.aiApiKey) {
    return { mode: 'local', endpointHost: 'none', model };
  }
  try {
    const u = new URL(endpoint);
    return { mode: 'cloud', endpointHost: u.host, model };
  } catch {
    return { mode: 'cloud', endpointHost: endpoint, model };
  }
}

export async function testAiConnection(): Promise<{ ok: boolean; message: string }> {
  const e = extra();
  const endpoint = e.aiEndpoint?.trim() ?? '';
  const apiKey = e.aiApiKey?.trim() ?? '';
  const model = e.aiModel?.trim() || 'gpt-4o-mini';

  if (!endpoint || !apiKey) {
    if (__DEV__) {
      return {
        ok: false,
        message: 'AI keys are missing. Add aiEndpoint + aiApiKey in app.json extra.',
      };
    }
    return {
      ok: false,
      message: 'AI keys are missing. Add aiEndpoint + aiApiKey in app.json extra.',
    };
  }

  const isOpenAI = endpoint.includes('api.openai.com');
  const isAnthropic = endpoint.includes('api.anthropic.com');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  let body: Record<string, unknown> = { prompt: 'health check' };

  if (isOpenAI) {
    headers.Authorization = `Bearer ${apiKey}`;
    body = {
      model,
      messages: [{ role: 'user', content: 'Reply with: OK' }],
      temperature: 0,
      max_tokens: 8,
    };
  } else if (isAnthropic) {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
    body = {
      model,
      max_tokens: 16,
      messages: [{ role: 'user', content: 'Reply with: OK' }],
    };
  } else {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      logEvent('warn', 'ai.health.httpError', { data: { status: resp.status } });
      return { ok: false, message: `HTTP ${resp.status}` };
    }
    return { ok: true, message: 'Connected successfully.' };
  } catch {
    logEvent('error', 'ai.health.networkError');
    return { ok: false, message: 'Connection failed or timed out.' };
  }
}

export function hasAwsConfig(): boolean {
  const e = extra();
  return !!(e.awsRegion && e.awsGraphqlEndpoint && e.awsApiKey);
}

export function hasMapsConfig(): boolean {
  const e = extra();
  return !!e.googleMapsApiKey;
}

export function hasAiConfig(): boolean {
  const e = extra();
  return !!(e.aiEndpoint && e.aiApiKey);
}

export function hasGoogleAuthConfig(): boolean {
  const e = extra();
  return !!(e.googleWebClientId || e.googleIosClientId || e.googleAndroidClientId);
}

export function hasAppleAuthConfig(): boolean {
  const e = extra();
  return !!e.appleClientId;
}

export async function queryAwsHealth(): Promise<{ ok: boolean; reason?: string }> {
  if (!hasAwsConfig()) {
    if (__DEV__) {
      return { ok: true, reason: 'Running in local mode (AWS not configured).' };
    }
    return { ok: false, reason: 'AWS is not configured (missing region/endpoint/apiKey).' };
  }
  try {
    // lightweight endpoint validation only (no schema assumption)
    const e = extra();
    const resp = await fetch(String(e.awsGraphqlEndpoint), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': String(e.awsApiKey),
      },
      body: JSON.stringify({ query: 'query Ping { __typename }' }),
    });
    if (!resp.ok) {
      logEvent('warn', 'aws.health.httpError', { data: { status: resp.status } });
      return { ok: false, reason: `AWS endpoint status ${resp.status}` };
    }
    return { ok: true };
  } catch {
    logEvent('error', 'aws.health.networkError');
    return { ok: false, reason: 'AWS endpoint unreachable' };
  }
}

export function createMapDeepLink(lat: number, lng: number): string {
  if (Platform.OS === 'ios') {
    return `http://maps.apple.com/?ll=${lat},${lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export async function askAi(
  prompt: string,
  opts?: {
    assistantContext?: {
      userName?: string;
      activeOrdersJSON?: string;
      recentOrdersJSON?: string;
      storeStatus?: string;
      catalogSummaryJSON?: string;
    };
  },
): Promise<string> {
  const e = extra();
  const cleaned = prompt.trim();
  if (!cleaned) return 'Please type a message first.';

  if (hasFirebaseConfig()) {
    const t0 = Date.now();
    const cloud = await firebaseAssistantSuggest(cleaned, opts?.assistantContext);
    if (cloud?.reply) {
      logEvent('info', 'ml.assistant.response', {
        data: {
          ms: Date.now() - t0,
          source: cloud.source,
          intents: cloud.intents?.length ? cloud.intents.join(',') : undefined,
        },
      });
      return cloud.reply;
    }
  }

  const localFallback = (): string => {
    const q = cleaned.toLowerCase();
    if (q.includes('price') || q.includes('cost')) {
      return 'You can view live prices in Shop and Cart. Admin can update all pricing from Admin > Phases, prices & delivery.';
    }
    if (q.includes('delivery') || q.includes('pickup') || q.includes('time')) {
      return 'Pickup and delivery timing depends on your area and order load. Set your location from the Home header for better ETA guidance.';
    }
    if (q.includes('order') || q.includes('track') || q.includes('status')) {
      return 'Track all order stages in the Orders tab, including driver location and ETA when available.';
    }
    if (q.includes('support') || q.includes('help') || q.includes('whatsapp')) {
      return 'For urgent support, use the WhatsApp button on the Home screen. For app help, I can guide you step by step.';
    }
    return 'I can help with services, pricing, order tracking, delivery, and account issues. Ask me a specific question and I will guide you clearly.';
  };

  if (!hasAiConfig()) {
    if (!__DEV__) {
      return 'AI is not configured. Ask an admin to add aiEndpoint + aiApiKey.';
    }
    return localFallback();
  }

  try {
    const endpoint = String(e.aiEndpoint);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    const isOpenAI = endpoint.includes('api.openai.com');
    const isAnthropic = endpoint.includes('api.anthropic.com');
    const model = e.aiModel || 'gpt-4o-mini';

    const body = isOpenAI
      ? {
          model,
          messages: [
            { role: 'system', content: 'You are LoomiLaundry in-app assistant. Be concise and practical.' },
            { role: 'user', content: cleaned },
          ],
          temperature: 0.3,
        }
      : isAnthropic
        ? {
            model,
            max_tokens: 300,
            temperature: 0.3,
            messages: [{ role: 'user', content: cleaned }],
          }
        : { prompt: cleaned };

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (isOpenAI) headers.Authorization = `Bearer ${String(e.aiApiKey)}`;
    else if (isAnthropic) {
      headers['x-api-key'] = String(e.aiApiKey);
      headers['anthropic-version'] = '2023-06-01';
    } else {
      headers.Authorization = `Bearer ${String(e.aiApiKey)}`;
    }

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) return `AI request failed: ${resp.status}`;
    const data = (await resp.json()) as {
      answer?: string;
      message?: string;
      choices?: Array<{ message?: { content?: string } }>;
      content?: Array<{ text?: string }>;
    };

    const openAiText = data.choices?.[0]?.message?.content;
    const anthropicText = data.content?.[0]?.text;
    return data.answer ?? data.message ?? openAiText ?? anthropicText ?? localFallback();
  } catch {
    return localFallback();
  }
}

