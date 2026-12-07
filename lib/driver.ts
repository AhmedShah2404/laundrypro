import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';

import { getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';

export type DriverProfile = {
  uid: string;
  name: string;
  email?: string;
  phone?: string;
  vehicle?: string;
  rating?: number;
  trips?: number;
};

/** Pulls real driver profile from `/drivers/{uid}`. Returns null until loaded or if not assigned. */
export function useDriverProfile(driverUid?: string | null): DriverProfile | null {
  const [profile, setProfile] = useState<DriverProfile | null>(null);

  useEffect(() => {
    if (!driverUid || !hasFirebaseConfig()) {
      setProfile(null);
      return;
    }
    const ref = doc(getFirebaseDb(), 'drivers', driverUid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setProfile(null);
          return;
        }
        const data = snap.data() as Partial<DriverProfile> & { name?: string };
        setProfile({
          uid: driverUid,
          name: data.name?.trim() || 'Loomi driver',
          email: data.email,
          phone: data.phone,
          vehicle: data.vehicle,
          rating: typeof data.rating === 'number' ? data.rating : undefined,
          trips: typeof data.trips === 'number' ? data.trips : undefined,
        });
      },
      () => setProfile(null),
    );
    return () => unsub();
  }, [driverUid]);

  return profile;
}

/** Build clean initials from a name. */
export function getInitials(name?: string | null): string {
  if (!name) return 'LD';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Mask the middle digits of a phone number for privacy, like Uber/Careem/Talabat.
 *   +966512345678 -> +966 5•• ••• 5678
 *   0512345678    -> 0•• ••• 5678
 */
export function maskPhone(raw?: string | null): string {
  if (!raw) return '';
  const digits = raw.replace(/[^\d+]/g, '');
  if (digits.length < 6) return digits;
  const last4 = digits.slice(-4);
  const head = digits.startsWith('+') ? digits.slice(0, 4) : digits.slice(0, 1);
  return `${head}\u2009•• •• ${last4}`;
}
