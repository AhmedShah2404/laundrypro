import type { CheckoutTimeSlot, StorePickupHours } from '@/types/appConfig';

export const DEFAULT_STORE_PICKUP_HOURS: StorePickupHours = {
  open: '09:00',
  close: '21:00',
};

export const DEFAULT_CHECKOUT_TIME_SLOTS: CheckoutTimeSlot[] = [
  { id: 'm1', startTime: '10:00', endTime: '12:00', enabled: true },
  { id: 'm2', startTime: '12:00', endTime: '14:00', enabled: true },
  { id: 'm3', startTime: '14:00', endTime: '16:00', enabled: true },
  { id: 'm4', startTime: '16:00', endTime: '18:00', enabled: true },
  { id: 'm5', startTime: '18:00', endTime: '20:00', enabled: true },
];
