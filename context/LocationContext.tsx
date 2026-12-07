import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type SavedAddress = {
  id: string;
  /** Friendly tag — Home, Work, Mom, etc. */
  label: string;
  /** Full street address as the user wants to see it. */
  fullAddress: string;
  latitude: number;
  longitude: number;
  /** Optional unit / floor / gate code, etc. */
  details?: string;
  /** Iconic kind for the avatar shown next to the row. */
  kind?: 'home' | 'work' | 'other';
  /** True when this is the active pickup address. */
  isDefault?: boolean;
};

export type DeliveryLocation = {
  latitude: number;
  longitude: number;
  label: string;
};

const STORAGE_KEY_DELIVERY = 'laundrypro.deliveryLocation';
const STORAGE_KEY_BOOK = 'laundrypro.addressBook.v2';

const SEED_BOOK: SavedAddress[] = [
  {
    id: 'seed-home',
    label: 'Home',
    fullAddress: 'King Fahd Rd, Al Olaya, Riyadh 12211',
    latitude: 24.6877,
    longitude: 46.6857,
    details: 'Tower B · Floor 14 · Apt 142',
    kind: 'home',
    isDefault: true,
  },
  {
    id: 'seed-work',
    label: 'Work',
    fullAddress: 'Loomi HQ, Diplomatic Quarter, Riyadh',
    latitude: 24.6738,
    longitude: 46.6225,
    details: 'Reception desk on the ground floor',
    kind: 'work',
  },
];

type LocationContextValue = {
  /** Active pickup destination (legacy field used widely across the app). */
  location: DeliveryLocation | null;
  /** All saved addresses for quick reuse. */
  addressBook: SavedAddress[];
  requestAndSetLocation: () => Promise<boolean>;
  setManualLocation: (loc: DeliveryLocation) => Promise<void>;
  clearLocation: () => Promise<void>;
  addAddress: (address: Omit<SavedAddress, 'id'> & { id?: string }) => Promise<SavedAddress>;
  updateAddress: (id: string, patch: Partial<Omit<SavedAddress, 'id'>>) => Promise<void>;
  removeAddress: (id: string) => Promise<void>;
  setDefaultAddress: (id: string) => Promise<void>;
};

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

function newAddressId(): string {
  return `addr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function deliveryFromAddress(addr: SavedAddress): DeliveryLocation {
  const labelParts = [addr.label, addr.fullAddress].filter(Boolean);
  return {
    latitude: addr.latitude,
    longitude: addr.longitude,
    label: labelParts.join(' · '),
  };
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<DeliveryLocation | null>(null);
  const [addressBook, setAddressBook] = useState<SavedAddress[]>([]);

  // Hydrate persisted address book + active delivery on mount.
  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const rawBook = await AsyncStorage.getItem(STORAGE_KEY_BOOK);
        if (mounted) {
          if (rawBook) {
            const parsed = JSON.parse(rawBook) as SavedAddress[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              setAddressBook(parsed);
            } else {
              setAddressBook(SEED_BOOK);
            }
          } else {
            setAddressBook(SEED_BOOK);
            await AsyncStorage.setItem(STORAGE_KEY_BOOK, JSON.stringify(SEED_BOOK));
          }
        }

        const raw = await AsyncStorage.getItem(STORAGE_KEY_DELIVERY);
        if (raw && mounted) {
          const parsed = JSON.parse(raw) as DeliveryLocation;
          if (typeof parsed?.latitude === 'number' && typeof parsed?.longitude === 'number' && typeof parsed?.label === 'string') {
            setLocation(parsed);
            return;
          }
        }
        // Fall back to default address if we have a book but no active delivery.
        if (mounted) {
          const def = (rawBook ? (JSON.parse(rawBook) as SavedAddress[]) : SEED_BOOK).find((a) => a.isDefault);
          if (def) {
            const loc = deliveryFromAddress(def);
            setLocation(loc);
            await AsyncStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify(loc));
          }
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persistBook = useCallback(async (next: SavedAddress[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY_BOOK, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const requestAndSetLocation = useCallback(async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        const loc = {
          latitude: 26.2172,
          longitude: 50.1971,
          label: 'Al Khobar',
        };
        setLocation(loc);
        await AsyncStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify(loc));
        return true;
      }

      const pos =
        (await Location.getLastKnownPositionAsync()) ??
        (await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }));
      if (!pos) {
        const loc = {
          latitude: 26.2172,
          longitude: 50.1971,
          label: 'Al Khobar',
        };
        setLocation(loc);
        await AsyncStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify(loc));
        return true;
      }
      const latitude = pos.coords.latitude;
      const longitude = pos.coords.longitude;

      let label = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
      try {
        const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
        const g = geocode[0];
        if (g) {
          label = [g.city, g.district, g.street].filter(Boolean).join(', ') || label;
        }
      } catch {
        // keep coordinate label
      }

      const loc = { latitude, longitude, label };
      setLocation(loc);
      await AsyncStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify(loc));
      return true;
    } catch {
      return false;
    }
  }, []);

  const setManualLocation = useCallback(async (loc: DeliveryLocation) => {
    setLocation(loc);
    try {
      await AsyncStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify(loc));
    } catch {
      // ignore
    }
  }, []);

  const clearLocation = useCallback(async () => {
    setLocation(null);
    try {
      await AsyncStorage.removeItem(STORAGE_KEY_DELIVERY);
    } catch {
      // ignore
    }
  }, []);

  const addAddress = useCallback<LocationContextValue['addAddress']>(
    async (address) => {
      const id = address.id ?? newAddressId();
      const next: SavedAddress = {
        id,
        label: address.label?.trim() || 'Saved place',
        fullAddress: address.fullAddress?.trim() || '',
        latitude: address.latitude,
        longitude: address.longitude,
        details: address.details?.trim() || undefined,
        kind: address.kind,
        isDefault: address.isDefault ?? false,
      };
      setAddressBook((prev) => {
        const cleared = next.isDefault ? prev.map((a) => ({ ...a, isDefault: false })) : prev;
        const merged = [...cleared.filter((a) => a.id !== id), next];
        void persistBook(merged);
        return merged;
      });
      if (next.isDefault) {
        const loc = deliveryFromAddress(next);
        setLocation(loc);
        await AsyncStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify(loc));
      }
      return next;
    },
    [persistBook],
  );

  const updateAddress = useCallback<LocationContextValue['updateAddress']>(
    async (id, patch) => {
      setAddressBook((prev) => {
        const merged = prev.map((a) => (a.id === id ? { ...a, ...patch, id: a.id } : a));
        void persistBook(merged);
        const updated = merged.find((a) => a.id === id);
        if (updated?.isDefault) {
          const loc = deliveryFromAddress(updated);
          setLocation(loc);
          void AsyncStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify(loc));
        }
        return merged;
      });
    },
    [persistBook],
  );

  const removeAddress = useCallback<LocationContextValue['removeAddress']>(
    async (id) => {
      setAddressBook((prev) => {
        const wasDefault = prev.find((a) => a.id === id)?.isDefault;
        const next = prev.filter((a) => a.id !== id);
        if (wasDefault && next.length > 0) {
          next[0] = { ...next[0], isDefault: true };
          const loc = deliveryFromAddress(next[0]);
          setLocation(loc);
          void AsyncStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify(loc));
        }
        if (next.length === 0) {
          setLocation(null);
          void AsyncStorage.removeItem(STORAGE_KEY_DELIVERY);
        }
        void persistBook(next);
        return next;
      });
    },
    [persistBook],
  );

  const setDefaultAddress = useCallback<LocationContextValue['setDefaultAddress']>(
    async (id) => {
      setAddressBook((prev) => {
        const next = prev.map((a) => ({ ...a, isDefault: a.id === id }));
        const target = next.find((a) => a.id === id);
        if (target) {
          const loc = deliveryFromAddress(target);
          setLocation(loc);
          void AsyncStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify(loc));
        }
        void persistBook(next);
        return next;
      });
    },
    [persistBook],
  );

  const value = useMemo<LocationContextValue>(() => ({
    location,
    addressBook,
    requestAndSetLocation,
    setManualLocation,
    clearLocation,
    addAddress,
    updateAddress,
    removeAddress,
    setDefaultAddress,
  }), [
    location,
    addressBook,
    requestAndSetLocation,
    setManualLocation,
    clearLocation,
    addAddress,
    updateAddress,
    removeAddress,
    setDefaultAddress,
  ]);

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useDeliveryLocation(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useDeliveryLocation must be used within LocationProvider');
  return ctx;
}
