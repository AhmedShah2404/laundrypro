import { httpsCallable } from 'firebase/functions';

import { getFirebaseFunctions, hasFirebaseConfig } from '@/services/firebase';

export type RouteStop = {
  orderId: string;
  sequence: number;
  etaMinutes: number;
  lat: number;
  lng: number;
  customerName: string;
  addressLabel: string;
};

export async function optimiseDriverRouteCall(latitude: number, longitude: number): Promise<{
  stops: RouteStop[];
  calculatedAt: number;
} | null> {
  if (!hasFirebaseConfig()) return null;
  try {
    const fn = httpsCallable<{ latitude?: number; longitude?: number }, { stops: RouteStop[]; calculatedAt: number }>(
      getFirebaseFunctions(),
      'optimiseDriverRoute',
    );
    const res = await fn({ latitude, longitude });
    return {
      stops: Array.isArray(res.data?.stops) ? res.data.stops : [],
      calculatedAt: typeof res.data?.calculatedAt === 'number' ? res.data.calculatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}
