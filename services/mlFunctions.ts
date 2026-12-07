import { httpsCallable } from 'firebase/functions';

import { getFirebaseFunctions, hasFirebaseConfig } from '@/services/firebase';

export async function firebaseAssistantSuggest(
  message: string,
  context?: {
    userName?: string;
    activeOrdersJSON?: string;
    recentOrdersJSON?: string;
    storeStatus?: string;
    catalogSummaryJSON?: string;
  },
): Promise<{
  reply: string;
  source: string;
  intents?: string[];
  assistantAction?: string | null;
  assistantOrderId?: string | null;
} | null> {
  if (!hasFirebaseConfig()) return null;
  const trimmed = message.trim();
  if (!trimmed) return null;
  try {
    const fn = httpsCallable<
      {
        message: string;
        context?: typeof context;
      },
      {
        reply: string;
        source: string;
        intents?: string[];
        assistantAction?: string | null;
        assistantOrderId?: string | null;
      }
    >(getFirebaseFunctions(), 'assistantSuggest');
    const res = await fn({ message: trimmed.slice(0, 4000), context });
    const reply = typeof res.data?.reply === 'string' ? res.data.reply.trim() : '';
    if (!reply) return null;
    const intentsRaw = Array.isArray(res.data?.intents) ? res.data!.intents! : [];
    const intents = intentsRaw.filter((x): x is string => typeof x === 'string').slice(0, 12);
    return {
      reply,
      source: typeof res.data.source === 'string' ? res.data.source : 'gemini',
      intents: intents.length ? intents : undefined,
      assistantAction:
        res.data?.assistantAction == null ? null : String(res.data.assistantAction).trim() || null,
      assistantOrderId:
        res.data?.assistantOrderId == null ? null : String(res.data.assistantOrderId).trim() || null,
    };
  } catch (e: unknown) {
    const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: string }).code) : '';
    if (code === 'functions/unauthenticated') return null;
    if (__DEV__) console.warn('firebaseAssistantSuggest', code, e);
    return null;
  }
}

export type RecoNextItem = { label: string; rationale: string };

export async function firebaseRecommendNextItems(
  lines: { title: string; count: number }[],
): Promise<{ items: RecoNextItem[]; source: string } | null> {
  if (!hasFirebaseConfig()) return null;
  try {
    const fn = httpsCallable<
      { lines: { title: string; count: number }[] },
      { items: RecoNextItem[]; source: string }
    >(getFirebaseFunctions(), 'recommendNextItems');
    const res = await fn({ lines: lines.slice(0, 25) });
    const itemsRaw = Array.isArray(res.data?.items) ? res.data.items : [];
    const items = itemsRaw
      .slice(0, 8)
      .map((row) =>
        typeof row === 'object' &&
        row &&
        typeof (row as { label?: string }).label === 'string' &&
        typeof (row as { rationale?: string }).rationale === 'string'
          ? {
              label: (row as { label: string }).label.trim().slice(0, 120),
              rationale: (row as { rationale: string }).rationale.trim().slice(0, 220),
            }
          : null,
      )
      .filter((x): x is RecoNextItem => x != null && x.label.length > 0 && x.rationale.length > 0)
      .slice(0, 4);
    if (items.length === 0) return null;
    return {
      items,
      source: typeof res.data.source === 'string' ? res.data.source : 'heuristic',
    };
  } catch (e: unknown) {
    const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: string }).code) : '';
    if (code === 'functions/unauthenticated') return null;
    if (__DEV__) console.warn('firebaseRecommendNextItems', code, e);
    return null;
  }
}

export async function firebaseStainAnalyze(params: {
  stainType: string;
  stainLabel?: string;
  fabricHint?: string;
  imageBase64?: string;
  imageMime?: string;
}): Promise<{
  suggestion: string;
  source: 'gemini' | 'rules';
  stainType?: string;
  confidence?: number;
  recommendedService?: string;
  driverTip?: string;
} | null> {
  if (!hasFirebaseConfig()) return null;
  try {
    const fn = httpsCallable<
      {
        stainType: string;
        stainLabel?: string;
        fabricHint?: string;
        imageBase64?: string;
        imageMime?: string;
      },
      {
        suggestion: string;
        source: 'gemini' | 'rules';
        stainType?: string;
        confidence?: number;
        recommendedService?: string;
        driverTip?: string;
      }
    >(getFirebaseFunctions(), 'stainAnalyze');
    const res = await fn({
      stainType: params.stainType,
      stainLabel: params.stainLabel,
      fabricHint: params.fabricHint,
      imageBase64: params.imageBase64,
      imageMime: params.imageMime,
    });
    const suggestion = typeof res.data?.suggestion === 'string' ? res.data.suggestion.trim() : '';
    if (!suggestion) return null;
    const source = res.data.source === 'rules' ? 'rules' : 'gemini';
    return {
      suggestion,
      source,
      stainType: typeof res.data.stainType === 'string' ? res.data.stainType : undefined,
      confidence: typeof res.data.confidence === 'number' ? res.data.confidence : undefined,
      recommendedService:
        typeof res.data.recommendedService === 'string' ? res.data.recommendedService : undefined,
      driverTip: typeof res.data.driverTip === 'string' ? res.data.driverTip : undefined,
    };
  } catch (e: unknown) {
    const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: string }).code) : '';
    if (code === 'functions/unauthenticated') return null;
    if (__DEV__) console.warn('firebaseStainAnalyze', code, e);
    return null;
  }
}
