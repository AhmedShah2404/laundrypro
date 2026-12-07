import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';

import { getFirebaseDb } from '@/services/firebase';
import type { PilotModuleKey } from '@/types/pilotModules';
import { PILOT_MODULE_KEYS } from '@/types/pilotModules';

const DOC_PATH = ['config', 'global'] as const;

export type RemoteConfigSnapshot = {
  pilotModulesPartial: Partial<Record<PilotModuleKey, boolean>>;
  fetchedAt: number | null;
  sourceExists: boolean;
};

function coercePilotPartial(raw: unknown): Partial<Record<PilotModuleKey, boolean>> {
  if (!raw || typeof raw !== 'object') return {};
  const o = raw as Record<string, unknown>;
  const out: Partial<Record<PilotModuleKey, boolean>> = {};
  for (const key of PILOT_MODULE_KEYS) {
    const v = o[key];
    if (typeof v === 'boolean') {
      out[key] = v;
    }
  }
  return out;
}

/**
 * Public read `config/global` — merge booleans onto local pilotModules (Firebase Console or Admin).
 */
export function subscribeRemotePilotConfig(
  onData: (data: RemoteConfigSnapshot) => void,
  onErr?: () => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const ref = doc(db, DOC_PATH[0], DOC_PATH[1]);
  return onSnapshot(
    ref,
    (snap) => {
      const data = snap.data() as Record<string, unknown> | undefined;
      const pilot = coercePilotPartial(data?.pilotModules);
      onData({
        pilotModulesPartial: pilot,
        fetchedAt:
          typeof data?.updatedAt === 'number'
            ? data.updatedAt
            : data?.updatedAt && typeof (data.updatedAt as { seconds?: number }).seconds === 'number'
              ? Math.round(((data.updatedAt as { seconds: number }).seconds ?? 0) * 1000)
              : null,
        sourceExists: snap.exists(),
      });
    },
    () => {
      onErr?.();
    },
  );
}
