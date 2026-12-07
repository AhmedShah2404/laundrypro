import { doc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';

import { coerceDynamicRules, type DynamicPricingRules, DEFAULT_DYNAMIC_PRICING_RULES } from '@/lib/dynamicPricing';
import { getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';

const DOC = () => doc(getFirebaseDb(), 'pricing', 'dynamicRules');

export function subscribeDynamicPricingRules(
  onData: (rules: DynamicPricingRules) => void,
  onErr?: () => void,
): Unsubscribe {
  if (!hasFirebaseConfig()) {
    onData({ ...DEFAULT_DYNAMIC_PRICING_RULES });
    return () => {};
  }
  return onSnapshot(
    DOC(),
    (snap) => {
      const data = snap.data() as Record<string, unknown> | undefined;
      onData(coerceDynamicRules(data));
    },
    () => {
      onErr?.();
      onData({ ...DEFAULT_DYNAMIC_PRICING_RULES });
    },
  );
}

export async function saveDynamicPricingRulesRemote(rules: DynamicPricingRules): Promise<void> {
  if (!hasFirebaseConfig()) return;
  await setDoc(
    DOC(),
    {
      ...rules,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
