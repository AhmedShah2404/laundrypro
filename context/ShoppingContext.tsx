import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from 'react';

import { useConfig, isStoreAcceptingOrders } from '@/context/ConfigContext';
import { getFirebaseAuth, hasFirebaseConfig } from '@/services/firebase';
import {
  addOrderMessage as dbAddOrderMessage,
  createOrder as dbCreateOrder,
  detectUserMode,
  subscribeOrders,
  updateOrderDriverMeta as dbUpdateOrderDriverMeta,
  updateOrderStatus as dbUpdateOrderStatus,
} from '@/services/db';
import { useDeliveryLocation } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import {
  userMessageFromFirestoreError,
  isRetriableFirestoreError,
} from '@/lib/firestoreErrors';
import {
  enqueueOrderOutbox,
  loadOutbox,
  removeOutboxId,
  outboxLength,
} from '@/lib/orderOutbox';
import { logEvent } from '@/lib/logger';
import { buildGarmentProgressFromLines, type GarmentLineProgress } from '@/lib/orderGarmentStages';
import { clampChatMessage, clampInstructions, clampPickupWindow } from '@/lib/validation';
import i18n from '@/services/i18n';

import * as Network from 'expo-network';

export type CartLine = {
  id: string;
  /** e.g. wf:tshirt — unique per garment + service */
  serviceId: string;
  garmentKey: string;
  titleKey?: string;
  titleText?: string;
  subtitleKey?: string;
  subtitleText?: string;
  unitPrice: number;
  quantity: number;
};

export type OrderStatus =
  | 'awaiting_payment'
  | 'received'
  | 'processing'
  | 'ready'
  | 'delivered'
  | 'cancelled';

export type OrderChatMessage = {
  id: string;
  sender: 'driver' | 'customer' | 'shop';
  text: string;
  createdAt: number;
};

/** Ready for AWS AppSync / live driver GPS on active orders */
export type LaundryOrder = {
  id: string;
  createdAt: number;
  lines: CartLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  deliveryLocation?: { latitude: number; longitude: number; label?: string } | null;
  customerPhone?: string | null;
  customerInstructions?: string | null;
  /** When the customer wants us to pick up — friendly label like "Today · 6:00 PM". */
  pickupWindow?: string | null;
  /** asap = fastest estimation; scheduled = explicit slot chosen at checkout. */
  scheduleType?: 'asap' | 'scheduled' | null;
  /** Explicit slot when scheduleType === 'scheduled' (yyyy-mm-dd + HH:mm). */
  scheduledSlot?: { date: string; startTime: string; endTime: string } | null;
  /** Set after customer submits a rating via backend. */
  ratingSubmittedAt?: number | null;
  /** Promo code applied at checkout, if any. */
  promoCode?: string | null;
  /** Tip for driver in SAR — same payout meaning as tipAmount when both set. */
  driverTip?: number | null;
  /** Tip amount (SAR) for payout tracking — mirrors driverTip at checkout time. */
  tipAmount?: number | null;
  /** Payment method label: card / apple / cash. */
  paymentMethod?: string | null;
  driverLocation?: { latitude: number; longitude: number } | null;
  driverUid?: string | null;
  etaMinutes?: number | null;
  chat: OrderChatMessage[];
  /** Garment-level processing stages for “where’s my jacket?” UX (pilot). */
  garmentProgress?: GarmentLineProgress[] | null;
  /** Invoice / PO flow for SMB accounts — pilot. */
  corporateBilling?: boolean | null;
  /** Set server-side for card checkout */
  stripePaymentIntentId?: string | null;
  paidAt?: number | null;
  /** Client-only: order is in the offline outbox until Firestore accepts the write. */
  queuedLocal?: boolean | null;
};

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

type ShoppingContextValue = {
  cart: CartLine[];
  orders: LaundryOrder[];
  cartSubtotal: number;
  basketCount: number;
  /** False when store is closed or under maintenance */
  orderingEnabled: boolean;
  addToCart: (params: {
    serviceId: string;
    garmentKey: string;
    titleKey?: string;
    titleText?: string;
    subtitleKey?: string;
    subtitleText?: string;
    unitPrice: number;
    quantity?: number;
  }) => void;
  incrementLine: (lineId: string) => void;
  decrementLine: (lineId: string) => void;
  removeLine: (lineId: string) => void;
  clearCart: () => void;
  placeOrder: (meta?: {
    customerPhone?: string;
    customerInstructions?: string;
    pickupWindow?: string;
    promoCode?: string | null;
    driverTip?: number;
    tipAmount?: number;
    paymentMethod?: string;
    corporateBilling?: boolean;
    scheduleType?: 'asap' | 'scheduled';
    scheduledSlot?: { date: string; startTime: string; endTime: string };
  }) => Promise<LaundryOrder | null>;
  /** Returns false if the server rejected the update (state is reverted). */
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<boolean>;
  updateOrderDriverMeta: (
    orderId: string,
    payload: { latitude: number; longitude: number; etaMinutes?: number | null },
  ) => Promise<boolean>;
  addOrderMessage: (
    orderId: string,
    sender: 'driver' | 'customer' | 'shop',
    text: string,
  ) => Promise<boolean>;
  /** Merge a server-authoritative order into the local list (e.g. after card checkout confirm). */
  applyServerOrder: (order: LaundryOrder) => void;
  /** Tear down and re-subscribe to Firestore orders (e.g. pull-to-refresh). */
  refreshOrdersSubscription: () => void;
  /** Orders waiting to sync when the device was offline or Firestore was unreachable. */
  outboxPendingCount: number;
  /** Retry uploading queued orders now (offline / flaky network). */
  retryOutboxSync: (opts?: { silent?: boolean }) => Promise<void>;
};

type CartState = {
  cart: CartLine[];
  cartSubtotal: number;
  basketCount: number;
};

type OrdersState = {
  orders: LaundryOrder[];
};

type ShoppingMeta = {
  /** False when store is closed or under maintenance */
  orderingEnabled: boolean;
};

type ShoppingActions = Omit<ShoppingContextValue, keyof CartState | keyof OrdersState | keyof ShoppingMeta>;

const CartStateContext = createContext<CartState | undefined>(undefined);
const OrdersStateContext = createContext<OrdersState | undefined>(undefined);
const ShoppingMetaContext = createContext<ShoppingMeta | undefined>(undefined);
const ShoppingActionsContext = createContext<ShoppingActions | undefined>(undefined);

export function ShoppingProvider({ children }: { children: ReactNode }) {
  const { config } = useConfig();
  const { delivery } = config;
  const orderingEnabled = isStoreAcceptingOrders(config);
  const { location: deliveryLocation } = useDeliveryLocation();
  const { showToast } = useToast();

  const [cart, setCart] = useState<CartLine[]>([]);
  const [orders, setOrders] = useState<LaundryOrder[]>([]);
  const [ordersMode, setOrdersMode] = useState<'customer' | 'driver'>('customer');
  const [ordersUid, setOrdersUid] = useState<string | null>(null);
  const [ordersStreamNonce, setOrdersStreamNonce] = useState(0);
  const [outboxPendingCount, setOutboxPendingCount] = useState(0);

  const refreshOutboxCount = useCallback(async () => {
    try {
      const n = await outboxLength();
      setOutboxPendingCount(n);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!hasFirebaseConfig()) return;
    const auth = getFirebaseAuth();
    const unsub = auth.onAuthStateChanged((fbUser) => {
      if (!fbUser) {
        setOrdersUid(null);
        setOrders([]);
        return;
      }
      setOrdersUid(fbUser.uid);
      void (async () => {
        const mode = await detectUserMode(fbUser.uid);
        setOrdersMode(mode);
      })();
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!hasFirebaseConfig() || !ordersUid) return;
    const unsub = subscribeOrders({
      uid: ordersUid,
      mode: ordersMode,
      onChange: setOrders,
      onSyncError: (msg) =>
        showToast({ kind: 'error', title: i18n.t('shopping.ordersStreamTitle'), message: msg }),
    });
    return () => unsub();
  }, [ordersUid, ordersMode, showToast, ordersStreamNonce]);

  const refreshOrdersSubscription = useCallback(() => {
    setOrdersStreamNonce((n) => n + 1);
  }, []);

  const flushOutboxOrders = useCallback(async () => {
    if (!hasFirebaseConfig()) return;
    const uid = getFirebaseAuth().currentUser?.uid;
    if (!uid) return;
    const pending = await loadOutbox();
    for (const row of [...pending]) {
      if (row.customerUid !== uid) {
        await removeOutboxId(row.id);
        continue;
      }
      try {
        const { queuedLocal: _q, ...rest } = row.order;
        void _q;
        await dbCreateOrder({ order: rest, customerUid: uid });
        await removeOutboxId(row.id);
        refreshOrdersSubscription();
      } catch (e) {
        if (isRetriableFirestoreError(e)) {
          break;
        }
        await removeOutboxId(row.id);
        logEvent('error', 'outbox.drop', { message: userMessageFromFirestoreError(e) });
      }
    }
    await refreshOutboxCount();
  }, [refreshOutboxCount, refreshOrdersSubscription]);

  const retryOutboxSync = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent === true;
    const before = await outboxLength();
    if (before === 0) {
      await refreshOutboxCount();
      return;
    }
    await flushOutboxOrders();
    const after = await outboxLength();
    if (silent) return;
    if (after === 0) {
      showToast({
        kind: 'success',
        title: i18n.t('shopping.outboxAllSyncedTitle'),
        message: i18n.t('shopping.outboxAllSyncedBody'),
      });
    } else if (after < before) {
      showToast({
        kind: 'success',
        title: i18n.t('shopping.outboxPartialTitle'),
        message: i18n.t('shopping.outboxPartialBody', { uploaded: before - after, remaining: after }),
      });
    } else {
      showToast({
        kind: 'info',
        title: i18n.t('shopping.outboxSyncPendingTitle'),
        message: i18n.t('shopping.outboxSyncPendingBody'),
      });
    }
  }, [flushOutboxOrders, refreshOutboxCount, showToast]);

  useEffect(() => {
    void refreshOutboxCount();
  }, [refreshOutboxCount]);

  useEffect(() => {
    if (!hasFirebaseConfig()) return;
    const sub = Network.addNetworkStateListener((s) => {
      if (!s.isConnected || s.isInternetReachable === false) return;
      void flushOutboxOrders();
    });
    return () => sub.remove();
  }, [flushOutboxOrders]);

  useEffect(() => {
    if (!ordersUid) return;
    void flushOutboxOrders();
  }, [ordersUid, flushOutboxOrders]);

  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
    [cart],
  );

  const basketCount = useMemo(
    () => cart.reduce((sum, line) => sum + line.quantity, 0),
    [cart],
  );

  const addToCart = useCallback(
    ({
      serviceId,
      garmentKey,
      titleKey,
      titleText,
      subtitleKey,
      subtitleText,
      unitPrice,
      quantity = 1,
    }: {
      serviceId: string;
      garmentKey: string;
      titleKey?: string;
      titleText?: string;
      subtitleKey?: string;
      subtitleText?: string;
      unitPrice: number;
      quantity?: number;
    }) => {
      if (!orderingEnabled) return;
      setCart((prev) => {
        const existing = prev.find((l) => l.serviceId === serviceId);
        if (existing) {
          return prev.map((l) =>
            l.serviceId === serviceId
              ? { ...l, quantity: l.quantity + quantity }
              : l,
          );
        }
        return [
          ...prev,
          {
            id: newId(),
            serviceId,
            garmentKey,
            titleKey,
            titleText,
            subtitleKey,
            subtitleText,
            unitPrice,
            quantity,
          },
        ];
      });
    },
    [orderingEnabled],
  );

  const incrementLine = useCallback((lineId: string) => {
    setCart((prev) =>
      prev.map((l) =>
        l.id === lineId ? { ...l, quantity: l.quantity + 1 } : l,
      ),
    );
  }, []);

  const decrementLine = useCallback((lineId: string) => {
    setCart((prev) => {
      const next = prev
        .map((l) =>
          l.id === lineId ? { ...l, quantity: l.quantity - 1 } : l,
        )
        .filter((l) => l.quantity > 0);
      return next;
    });
  }, []);

  const removeLine = useCallback((lineId: string) => {
    setCart((prev) => prev.filter((l) => l.id !== lineId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const placeOrder = useCallback(async (meta?: {
    customerPhone?: string;
    customerInstructions?: string;
    pickupWindow?: string;
    promoCode?: string | null;
    driverTip?: number;
    tipAmount?: number;
    paymentMethod?: string;
    corporateBilling?: boolean;
    scheduleType?: 'asap' | 'scheduled';
    scheduledSlot?: { date: string; startTime: string; endTime: string };
  }): Promise<LaundryOrder | null> => {
    if (!orderingEnabled || cart.length === 0) return null;

    const subtotal = cart.reduce(
      (sum, line) => sum + line.unitPrice * line.quantity,
      0,
    );
    const qualifiesFree = subtotal >= delivery.freeDeliveryThreshold;
    const deliveryFee = qualifiesFree ? 0 : delivery.deliveryFee;
    const tipRaw = meta?.tipAmount ?? meta?.driverTip ?? 0;
    const tip = Math.max(0, Math.round(Number(tipRaw) * 100) / 100);
    const total = Math.max(0, subtotal + deliveryFee + tip);

    const lines = cart.map((l) => ({ ...l }));

    const instrRaw = meta?.customerInstructions?.trim();
    const windowRaw = meta?.pickupWindow?.trim();

    const order: LaundryOrder = {
      id: newId(),
      createdAt: Date.now(),
      lines,
      subtotal,
      deliveryFee,
      total,
      status: 'received',
      deliveryLocation: deliveryLocation
        ? { latitude: deliveryLocation.latitude, longitude: deliveryLocation.longitude, label: deliveryLocation.label }
        : null,
      customerPhone: meta?.customerPhone?.trim() ? meta.customerPhone.trim() : null,
      customerInstructions: instrRaw ? clampInstructions(instrRaw) : null,
      pickupWindow: windowRaw ? clampPickupWindow(windowRaw) : null,
      promoCode: meta?.promoCode ? meta.promoCode.trim().toUpperCase().slice(0, 32) : null,
      driverTip: tip > 0 ? tip : null,
      tipAmount: tip > 0 ? tip : null,
      scheduleType: meta?.scheduleType ?? null,
      scheduledSlot: meta?.scheduleType === 'scheduled' && meta.scheduledSlot ? meta.scheduledSlot : null,
      paymentMethod: meta?.paymentMethod?.trim() ? meta.paymentMethod.trim().slice(0, 40) : null,
      chat: [],
      garmentProgress:
        config.pilotModules.garmentTracking ? buildGarmentProgressFromLines(lines) : null,
      corporateBilling:
        config.pilotModules.corpBilling && meta?.corporateBilling ? true : null,
    };

    if (hasFirebaseConfig()) {
      const uid = getFirebaseAuth().currentUser?.uid;
      if (uid) {
        /** Strip client-only sentinel before persistence */
        const forRemote = ({ queuedLocal: _drop, ...o }: LaundryOrder): LaundryOrder => {
          void _drop;
          return o as LaundryOrder;
        };

        let offlineFirst = false;
        try {
          const ns = await Network.getNetworkStateAsync();
          offlineFirst =
            ns.isConnected === false ||
            ns.isInternetReachable === false;
        } catch {
          offlineFirst = false;
        }

        if (offlineFirst) {
          const queued: LaundryOrder = { ...order, queuedLocal: true };
          await enqueueOrderOutbox({
            id: queued.id,
            order: queued,
            customerUid: uid,
            enqueuedAt: Date.now(),
          });
          setCart([]);
          await refreshOutboxCount();
          showToast({
            kind: 'info',
            title: i18n.t('shopping.savedForSyncTitle'),
            message: i18n.t('shopping.savedForSyncBody'),
          });
          logEvent('info', 'ml.placeOrder.offlineQueued', { data: { reason: 'offline' } });
          return queued;
        }

        try {
          await dbCreateOrder({ order: forRemote(order), customerUid: uid });
          logEvent('info', 'ml.placeOrder.synced', {
            data: {
              pilotLabsOn: Object.values(config.pilotModules).filter(Boolean).length,
              lines: order.lines.length,
            },
          });
          setCart([]);
          setOrders((prev) => [order, ...prev]);
          return order;
        } catch (e) {
          if (isRetriableFirestoreError(e)) {
            const queued: LaundryOrder = { ...order, queuedLocal: true };
            await enqueueOrderOutbox({
              id: queued.id,
              order: queued,
              customerUid: uid,
              enqueuedAt: Date.now(),
            });
            setCart([]);
            await refreshOutboxCount();
            showToast({
              kind: 'info',
              title: i18n.t('shopping.orderQueuedTitle'),
              message: i18n.t('shopping.orderQueuedBody'),
            });
            logEvent('info', 'ml.placeOrder.retriableQueued', { message: userMessageFromFirestoreError(e) });
            return queued;
          }
          logEvent('error', 'placeOrder.firestore', { message: userMessageFromFirestoreError(e) });
          showToast({
            kind: 'error',
            title: i18n.t('shopping.orderNotSavedTitle'),
            message: userMessageFromFirestoreError(e),
          });
          return null;
        }
      }
    }
    setCart([]);
    setOrders((prev) => [order, ...prev]);
    return order;
  }, [
    orderingEnabled,
    cart,
    delivery.deliveryFee,
    delivery.freeDeliveryThreshold,
    deliveryLocation?.latitude,
    deliveryLocation?.longitude,
    deliveryLocation?.label,
    showToast,
    config.pilotModules.corpBilling,
    config.pilotModules,
    refreshOutboxCount,
  ]);

  const updateOrderStatus = useCallback(async (orderId: string, status: OrderStatus): Promise<boolean> => {
    let previous: OrderStatus | undefined;
    setOrders((prev) => {
      previous = prev.find((o) => o.id === orderId)?.status;
      return prev.map((o) => (o.id === orderId ? { ...o, status } : o));
    });
    if (!hasFirebaseConfig()) return true;
    try {
      await dbUpdateOrderStatus(orderId, status);
      return true;
    } catch (e) {
      if (previous !== undefined) {
        const revert = previous;
        setOrders((p) => p.map((o) => (o.id === orderId ? { ...o, status: revert } : o)));
      }
      logEvent('error', 'updateOrderStatus', { message: userMessageFromFirestoreError(e) });
      showToast({
        kind: 'error',
        title: i18n.t('shopping.couldNotUpdateOrderTitle'),
        message: userMessageFromFirestoreError(e),
      });
      return false;
    }
  }, [showToast]);

  const updateOrderDriverMeta = useCallback(async (
    orderId: string,
    payload: { latitude: number; longitude: number; etaMinutes?: number | null },
  ): Promise<boolean> => {
    let snap: Pick<LaundryOrder, 'driverLocation' | 'etaMinutes'> | null = null;
    setOrders((prev) => {
      const cur = prev.find((o) => o.id === orderId);
      if (cur) {
        snap = { driverLocation: cur.driverLocation ?? null, etaMinutes: cur.etaMinutes ?? null };
      }
      return prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              driverLocation: {
                latitude: payload.latitude,
                longitude: payload.longitude,
              },
              etaMinutes: payload.etaMinutes ?? o.etaMinutes ?? null,
            }
          : o,
      );
    });
    if (!hasFirebaseConfig()) return true;
    const driverUid = getFirebaseAuth().currentUser?.uid;
    try {
      await dbUpdateOrderDriverMeta(orderId, { ...payload, driverUid: driverUid ?? undefined });
      return true;
    } catch (e) {
      if (snap) {
        const { driverLocation: dl, etaMinutes: em } = snap;
        setOrders((p) =>
          p.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  driverLocation: dl,
                  etaMinutes: em,
                }
              : o,
          ),
        );
      }
      logEvent('error', 'updateOrderDriverMeta', { message: userMessageFromFirestoreError(e) });
      showToast({
        kind: 'error',
        title: i18n.t('shopping.locationNotSavedTitle'),
        message: userMessageFromFirestoreError(e),
      });
      return false;
    }
  }, [showToast]);

  const addOrderMessage = useCallback(async (
    orderId: string,
    sender: 'driver' | 'customer' | 'shop',
    text: string,
  ): Promise<boolean> => {
    const clean = clampChatMessage(text);
    if (!clean) return false;
    const id = newId();
    const createdAt = Date.now();
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              chat: [
                ...o.chat,
                {
                  id,
                  sender,
                  text: clean,
                  createdAt,
                },
              ],
            }
          : o,
      ),
    );
    if (!hasFirebaseConfig()) return true;
    try {
      await dbAddOrderMessage(orderId, { sender, text: clean, id, createdAt });
      return true;
    } catch (e) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, chat: o.chat.filter((m) => m.id !== id) }
            : o,
        ),
      );
      logEvent('error', 'addOrderMessage', { message: userMessageFromFirestoreError(e) });
      showToast({
        kind: 'error',
        title: i18n.t('shopping.messageNotSentTitle'),
        message: userMessageFromFirestoreError(e),
      });
      return false;
    }
  }, [showToast]);

  const applyServerOrder = useCallback((order: LaundryOrder) => {
    setOrders((prev) => {
      const rest = prev.filter((o) => o.id !== order.id);
      return [order, ...rest];
    });
  }, []);

  const cartState = useMemo<CartState>(
    () => ({ cart, cartSubtotal, basketCount }),
    [cart, cartSubtotal, basketCount],
  );
  const ordersState = useMemo<OrdersState>(() => ({ orders }), [orders]);
  const meta = useMemo<ShoppingMeta>(() => ({ orderingEnabled }), [orderingEnabled]);
  const actions = useMemo<ShoppingActions>(() => ({
    addToCart,
    incrementLine,
    decrementLine,
    removeLine,
    clearCart,
    placeOrder,
    updateOrderStatus,
    updateOrderDriverMeta,
    addOrderMessage,
    applyServerOrder,
    refreshOrdersSubscription,
    outboxPendingCount,
    retryOutboxSync,
  }), [
    addToCart,
    incrementLine,
    decrementLine,
    removeLine,
    clearCart,
    placeOrder,
    updateOrderStatus,
    updateOrderDriverMeta,
    addOrderMessage,
    applyServerOrder,
    refreshOrdersSubscription,
    outboxPendingCount,
    retryOutboxSync,
  ]);

  return (
    <ShoppingMetaContext.Provider value={meta}>
      <CartStateContext.Provider value={cartState}>
        <OrdersStateContext.Provider value={ordersState}>
          <ShoppingActionsContext.Provider value={actions}>
            {children}
          </ShoppingActionsContext.Provider>
        </OrdersStateContext.Provider>
      </CartStateContext.Provider>
    </ShoppingMetaContext.Provider>
  );
}

export function useCartState(): CartState {
  const ctx = useContext(CartStateContext);
  if (!ctx) throw new Error('useCartState must be used within a ShoppingProvider');
  return ctx;
}

export function useOrdersState(): OrdersState {
  const ctx = useContext(OrdersStateContext);
  if (!ctx) throw new Error('useOrdersState must be used within a ShoppingProvider');
  return ctx;
}

export function useShoppingMeta(): ShoppingMeta {
  const ctx = useContext(ShoppingMetaContext);
  if (!ctx) throw new Error('useShoppingMeta must be used within a ShoppingProvider');
  return ctx;
}

export function useShoppingActions(): ShoppingActions {
  const ctx = useContext(ShoppingActionsContext);
  if (!ctx) throw new Error('useShoppingActions must be used within a ShoppingProvider');
  return ctx;
}

/** Back-compat convenience hook (subscribes to everything). Prefer split hooks above. */
export function useShopping(): ShoppingContextValue {
  const { cart, cartSubtotal, basketCount } = useCartState();
  const { orders } = useOrdersState();
  const { orderingEnabled } = useShoppingMeta();
  const actions = useShoppingActions();
  return useMemo(
    () => ({
      cart,
      orders,
      cartSubtotal,
      basketCount,
      orderingEnabled,
      ...actions,
    }),
    [cart, orders, cartSubtotal, basketCount, orderingEnabled, actions],
  );
}

