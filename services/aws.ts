import Constants from 'expo-constants';
import { logEvent } from '@/lib/logger';

type Extra = {
  awsGraphqlEndpoint?: string;
  awsApiKey?: string;
};

function awsExtra(): Extra {
  return (Constants.expoConfig?.extra as Extra | undefined) ?? {};
}

export async function awsGraphql<T = unknown>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<{ ok: boolean; data?: T; error?: string }> {
  const e = awsExtra();
  if (!e.awsGraphqlEndpoint || !e.awsApiKey) {
    if (__DEV__) {
      logEvent('info', 'awsGraphql.localMode', {
        message: 'AWS not configured; returning local stub response.',
      });
      return { ok: true, data: {} as T };
    }
    return { ok: false, error: 'AWS is not configured (missing endpoint or API key).' };
  }

  try {
    const resp = await fetch(e.awsGraphqlEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': e.awsApiKey,
      },
      body: JSON.stringify({ query, variables: variables ?? {} }),
    });
    if (!resp.ok) {
      logEvent('warn', 'awsGraphql.httpError', { data: { status: resp.status } });
      return { ok: false, error: `HTTP ${resp.status}` };
    }
    const parsed = (await resp.json()) as { data?: T; errors?: { message?: string }[] };
    if (parsed.errors?.length) {
      logEvent('warn', 'awsGraphql.graphqlError', { data: { message: parsed.errors[0]?.message } });
      return { ok: false, error: parsed.errors[0]?.message ?? 'GraphQL error' };
    }
    return { ok: true, data: parsed.data };
  } catch {
    logEvent('error', 'awsGraphql.networkError');
    return { ok: false, error: 'Network error reaching AWS endpoint.' };
  }
}

