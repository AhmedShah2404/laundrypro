import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Location from 'expo-location';
import {
  ArrowLeft,
  Briefcase,
  CaretRight,
  Check,
  Crosshair,
  House,
  MapPin,
  MapPinLine,
  PencilSimple,
  Plus,
  Trash,
  X,
} from 'phosphor-react-native';

import { MapView, Marker } from '@/components/maps/ExpoMap';
import { useIsRTL } from '@/hooks/useIsRTL';
import { useDeliveryLocation } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { PressableScale } from '@/components/ui/PressableScale';
import {
  deleteSavedAddress,
  listSavedAddresses,
  upsertSavedAddress,
  type SavedAddress,
  type SavedAddressKind,
} from '@/services/addressBook';

const DEFAULT_CENTER = { latitude: 26.2172, longitude: 50.1971 }; // Al Khobar

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function kindIconNode(kind: SavedAddressKind, color: string, size = 18) {
  if (kind === 'home') return <House size={size} weight="fill" color={color} />;
  if (kind === 'work') return <Briefcase size={size} weight="fill" color={color} />;
  return <MapPin size={size} weight="fill" color={color} />;
}

export default function LocationPickerScreen() {
  const params = useLocalSearchParams<{ mode?: string; pick?: string }>();
  const mode = String(params.mode ?? '');
  const picking = String(params.pick ?? '') === '1';

  if (mode === 'addresses') {
    return <AddressBookView picking={picking} />;
  }
  return <MapPickerView />;
}

/* ============================================================
   Map picker (default)
   ============================================================ */

function MapPickerView() {
  const { t } = useTranslation();
  const isRTL = useIsRTL();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { location, requestAndSetLocation, setManualLocation } = useDeliveryLocation();
  const { showToast } = useToast();

  const initial = location ?? { ...DEFAULT_CENTER, label: 'Al Khobar' };
  const [pin, setPin] = useState({ latitude: initial.latitude, longitude: initial.longitude });
  const [resolvedLabel, setResolvedLabel] = useState<string>(location?.label ?? 'Drop the pin to find your address');
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAddrs, setSavedAddrs] = useState<SavedAddress[]>([]);

  const region = useMemo(
    () => ({
      latitude: pin.latitude,
      longitude: pin.longitude,
      latitudeDelta: 0.012,
      longitudeDelta: 0.012,
    }),
    [pin.latitude, pin.longitude],
  );

  const pulse = useSharedValue(1);
  const pinPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  useEffect(() => {
    void listSavedAddresses().then(setSavedAddrs);
  }, []);

  // Pulse the pin softly while resolving
  useEffect(() => {
    if (!resolving) {
      cancelAnimation(pulse);
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 600, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(pulse);
  }, [resolving, pulse]);

  // Reverse geocode (debounced) when pin moves
  useEffect(() => {
    let cancelled = false;
    setResolving(true);
    const handle = setTimeout(async () => {
      try {
        const rows = await Location.reverseGeocodeAsync({ latitude: pin.latitude, longitude: pin.longitude });
        if (cancelled) return;
        const g = rows?.[0];
        const label = g
          ? [g.name, g.street, g.district, g.city].filter(Boolean).join(', ')
          : `${pin.latitude.toFixed(4)}, ${pin.longitude.toFixed(4)}`;
        setResolvedLabel(label || `${pin.latitude.toFixed(4)}, ${pin.longitude.toFixed(4)}`);
      } catch {
        if (!cancelled) setResolvedLabel(`${pin.latitude.toFixed(4)}, ${pin.longitude.toFixed(4)}`);
      } finally {
        if (!cancelled) setResolving(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [pin.latitude, pin.longitude]);

  const onUseGps = async () => {
    void hapticLight();
    const ok = await requestAndSetLocation();
    if (ok) {
      void hapticSuccess();
      dismissOrFallback(FALLBACK_HOME);
    } else {
      showToast({ kind: 'error', title: 'Location unavailable', message: 'Enable Location Services and try again.' });
    }
  };

  const onSavePin = async () => {
    void hapticLight();
    setSaving(true);
    try {
      await setManualLocation({ latitude: pin.latitude, longitude: pin.longitude, label: resolvedLabel });
      void hapticSuccess();
      dismissOrFallback(FALLBACK_HOME);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <MapView
        style={{ flex: 1 }}
        initialRegion={region}
        showsUserLocation
        onPress={(e) => setPin(e.nativeEvent.coordinate)}
      >
        <Marker
          coordinate={pin}
          draggable
          onDragEnd={(e) => setPin(e.nativeEvent.coordinate)}
          anchor={{ x: 0.5, y: 1 }}
        >
          <View style={{ alignItems: 'center' }}>
            <Animated.View
              style={[
                {
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: colors.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 4,
                  borderColor: '#fff',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.25,
                  shadowRadius: 10,
                },
                pinPulseStyle,
              ]}
            >
              <MapPin size={22} weight="fill" color="#fff" />
            </Animated.View>
            <View
              style={{
                width: 2,
                height: 12,
                backgroundColor: colors.primary,
                marginTop: -2,
              }}
            />
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: colors.primary,
                opacity: 0.45,
              }}
            />
          </View>
        </Marker>
      </MapView>

      {/* Top floating header */}
      <View
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          top: insets.top + 10,
        }}
      >
        <BlurView
          intensity={70}
          tint="light"
          style={{
            borderRadius: 22,
            overflow: 'hidden',
            backgroundColor: 'rgba(255,255,255,0.78)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.5)',
          }}
        >
          <View
            style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              alignItems: 'center',
              gap: 12,
              padding: 10,
            }}
          >
            <PressableScale
              onPress={() => dismissOrFallback(FALLBACK_HOME)}
              scaleTo={0.92}
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                backgroundColor: '#fff',
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#240454',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08,
                shadowRadius: 6,
              }}
            >
              <ArrowLeft size={18} weight="bold" color="#1D1D1F" mirrored={isRTL} />
            </PressableScale>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                DELIVER TO
              </Text>
              <Text
                style={{ fontSize: 14, color: '#1D1D1F', fontWeight: '800', marginTop: 1 }}
                numberOfLines={1}
              >
                {resolvedLabel}
              </Text>
            </View>
            <PressableScale
              onPress={() => router.push('/location?mode=addresses&pick=1')}
              scaleTo={0.94}
              style={{
                paddingHorizontal: 12,
                height: 40,
                borderRadius: 14,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>Saved</Text>
            </PressableScale>
          </View>
        </BlurView>
      </View>

      {/* Recenter FAB */}
      <PressableScale
        onPress={() => {
          void hapticLight();
          void requestAndSetLocation().then((ok) => {
            if (ok) {
              // The location context updated; pull the latest into the pin.
              if (location) setPin({ latitude: location.latitude, longitude: location.longitude });
            }
          });
        }}
        scaleTo={0.92}
        style={{
          position: 'absolute',
          right: 18,
          bottom: 280,
          width: 50,
          height: 50,
          borderRadius: 16,
          backgroundColor: '#fff',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.18,
          shadowRadius: 12,
          elevation: 6,
        }}
      >
        <Crosshair size={22} weight="bold" color="#1D1D1F" />
      </PressableScale>

      {/* Bottom sheet */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: '#fff',
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          paddingBottom: insets.bottom + 14,
          paddingTop: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -8 },
          shadowOpacity: 0.06,
          shadowRadius: 20,
        }}
      >
        <View
          style={{
            alignSelf: 'center',
            width: 44,
            height: 5,
            borderRadius: 3,
            backgroundColor: '#E5E7EB',
            marginBottom: 10,
          }}
        />
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          {/* Resolved address row */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 14,
              borderRadius: 20,
              backgroundColor: '#F8F7FB',
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MapPinLine size={20} weight="fill" color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.3 }}>
                {resolving ? 'FINDING ADDRESS…' : 'PIN LOCATION'}
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F', marginTop: 1 }} numberOfLines={2}>
                {resolvedLabel}
              </Text>
            </View>
          </View>

          {/* Saved chips */}
          {savedAddrs.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {savedAddrs.slice(0, 6).map((a) => (
                <PressableScale
                  key={a.id}
                  scaleTo={0.96}
                  onPress={() => {
                    setPin({ latitude: a.latitude, longitude: a.longitude });
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 16,
                    backgroundColor: '#F5F1FC',
                  }}
                >
                  {kindIconNode(a.kind, colors.primary, 16)}
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{a.label}</Text>
                </PressableScale>
              ))}
              <PressableScale
                scaleTo={0.96}
                onPress={() => router.push('/location?mode=addresses')}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: '#E5E7EB',
                }}
              >
                <Plus size={14} weight="bold" color="#1D1D1F" />
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D1D1F' }}>Manage</Text>
              </PressableScale>
            </ScrollView>
          ) : null}

          <PressableScale
            onPress={onSavePin}
            scaleTo={0.98}
            haptic="success"
            disabled={saving || resolving}
            style={{ borderRadius: 22, overflow: 'hidden', opacity: saving ? 0.7 : 1 }}
          >
            <LinearGradient
              colors={[colors.gradientFrom, colors.gradientTo]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ paddingVertical: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}
            >
              <Check size={18} weight="bold" color="#fff" />
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>
                {saving ? 'Saving…' : 'Confirm location'}
              </Text>
            </LinearGradient>
          </PressableScale>

          <PressableScale
            onPress={onUseGps}
            scaleTo={0.98}
            style={{
              borderRadius: 18,
              backgroundColor: '#F5F1FC',
              paddingVertical: 12,
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 8,
            }}
          >
            <Crosshair size={16} weight="bold" color={colors.primary} />
            <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>Use my current location</Text>
          </PressableScale>
        </View>
      </View>
    </View>
  );
}

/* ============================================================
   Address book (mode=addresses)
   ============================================================ */

function AddressBookView({ picking }: { picking: boolean }) {
  const { t } = useTranslation();
  const isRTL = useIsRTL();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { location, setManualLocation } = useDeliveryLocation();
  const { showToast } = useToast();

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingFor, setEditingFor] = useState<{
    address: SavedAddress | null;
    kind: SavedAddressKind;
    label: string;
    notes: string;
  } | null>(null);

  const reload = async () => {
    setLoading(true);
    try {
      const rows = await listSavedAddresses();
      setAddresses(rows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const onAdd = () => {
    void hapticLight();
    if (!location) {
      showToast({
        kind: 'error',
        title: 'Set a pin first',
        message: 'Drop your pin on the map, then save it as Home or Work.',
      });
      router.push('/location');
      return;
    }
    setEditingFor({ address: null, kind: 'home', label: 'Home', notes: '' });
  };

  const onEdit = (a: SavedAddress) => {
    void hapticLight();
    setEditingFor({ address: a, kind: a.kind, label: a.label, notes: a.notes ?? '' });
  };

  const onDelete = (a: SavedAddress) => {
    Alert.alert('Delete address', `Remove "${a.label}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteSavedAddress(a.id);
          await reload();
          void hapticSuccess();
        },
      },
    ]);
  };

  const onSelect = async (a: SavedAddress) => {
    if (!picking) return;
    void hapticSuccess();
    await setManualLocation({ latitude: a.latitude, longitude: a.longitude, label: a.label });
    showToast({ kind: 'success', title: 'Location updated', message: a.label });
    dismissOrFallback(FALLBACK_HOME);
  };

  const onSaveEdit = async () => {
    if (!editingFor) return;
    const { address, kind, label, notes } = editingFor;
    const target = address;
    const lat = target?.latitude ?? location?.latitude;
    const lng = target?.longitude ?? location?.longitude;
    if (lat == null || lng == null || !label.trim()) {
      showToast({ kind: 'error', title: 'Missing info', message: 'Set a pin and label first.' });
      return;
    }
    await upsertSavedAddress({
      id: target?.id ?? newId(),
      kind,
      label: label.trim(),
      latitude: lat,
      longitude: lng,
      notes: notes.trim() || undefined,
      createdAt: target?.createdAt ?? Date.now(),
    });
    void hapticSuccess();
    setEditingFor(null);
    await reload();
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 18,
          paddingBottom: 14,
          backgroundColor: '#fff',
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
          shadowColor: '#240454',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.04,
          shadowRadius: 14,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale
            onPress={() => dismissOrFallback(FALLBACK_HOME)}
            scaleTo={0.92}
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: '#F5F1FC',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ArrowLeft size={18} weight="bold" color="#1D1D1F" mirrored={isRTL} />
          </PressableScale>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.4 }}>
              Saved addresses
            </Text>
            <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>
              {picking ? 'Tap one to use for this order' : 'Save Home & Work for quicker checkout'}
            </Text>
          </View>
          <PressableScale
            onPress={onAdd}
            scaleTo={0.92}
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Plus size={18} weight="bold" color="#fff" />
          </PressableScale>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 18, paddingBottom: insets.bottom + 24 }}
      >
        {loading ? (
          <SkeletonRow />
        ) : addresses.length === 0 ? (
          <EmptyState onAdd={onAdd} />
        ) : (
          <View style={{ gap: 10 }}>
            {addresses.map((a) => (
              <AddressCard
                key={a.id}
                a={a}
                picking={picking}
                onSelect={() => onSelect(a)}
                onEdit={() => onEdit(a)}
                onDelete={() => onDelete(a)}
              />
            ))}
          </View>
        )}

        <PressableScale
          onPress={() => router.push('/location')}
          scaleTo={0.99}
          style={{
            marginTop: 18,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 14,
            borderRadius: 20,
            backgroundColor: '#fff',
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.06)',
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: '#F5F1FC',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MapPin size={20} weight="fill" color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>Pick on map</Text>
            <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>
              Drop a pin anywhere in Saudi Arabia
            </Text>
          </View>
          <CaretRight size={16} weight="bold" color="#9CA3AF" />
        </PressableScale>
      </ScrollView>

      {/* Edit / Add modal */}
      {editingFor ? (
        <EditSheet
          state={editingFor}
          onChange={(p) => setEditingFor((s) => (s ? { ...s, ...p } : s))}
          onClose={() => setEditingFor(null)}
          onSave={onSaveEdit}
          colors={colors}
        />
      ) : null}
    </View>
  );
}

function AddressCard({
  a,
  picking,
  onSelect,
  onEdit,
  onDelete,
}: {
  a: SavedAddress;
  picking: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: '#fff',
        borderRadius: 22,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
      }}
    >
      <Pressable onPress={onSelect} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, flex: 1 }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 16,
            backgroundColor: '#F5F1FC',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {kindIconNode(a.kind, colors.primary, 20)}
        </View>
        <View style={{ flex: 1, paddingTop: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{a.label}</Text>
            <View
              style={{
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 8,
                backgroundColor: '#F3F4F6',
              }}
            >
              <Text style={{ fontSize: 9, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                {a.kind.toUpperCase()}
              </Text>
            </View>
          </View>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4, lineHeight: 16 }} numberOfLines={2}>
            {a.notes?.trim()
              ? a.notes
              : `${a.latitude.toFixed(4)}, ${a.longitude.toFixed(4)}`}
          </Text>
          {picking ? (
            <Text style={{ fontSize: 10, color: colors.primary, fontWeight: '700', marginTop: 6 }}>
              Tap to use →
            </Text>
          ) : null}
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <PressableScale
          onPress={onEdit}
          scaleTo={0.9}
          style={{
            width: 32,
            height: 32,
            borderRadius: 11,
            backgroundColor: '#F3F4F6',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <PencilSimple size={14} weight="bold" color="#1D1D1F" />
        </PressableScale>
        <PressableScale
          onPress={onDelete}
          scaleTo={0.9}
          haptic="medium"
          style={{
            width: 32,
            height: 32,
            borderRadius: 11,
            backgroundColor: '#FEE2E2',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Trash size={14} weight="bold" color="#EF4444" />
        </PressableScale>
      </View>
    </View>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: '#fff',
        borderRadius: 28,
        padding: 28,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
      }}
    >
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: 28,
          backgroundColor: '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 16,
        }}
      >
        <MapPinLine size={42} weight="fill" color={colors.primary} />
      </View>
      <Text style={{ fontSize: 17, fontWeight: '800', color: '#1D1D1F' }}>No addresses yet</Text>
      <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 6, textAlign: 'center', lineHeight: 18 }}>
        Save Home & Work to skip the map next time you order.
      </Text>
      <PressableScale
        onPress={onAdd}
        scaleTo={0.97}
        style={{
          marginTop: 18,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 18,
          paddingVertical: 12,
          borderRadius: 16,
          backgroundColor: colors.primary,
        }}
      >
        <Plus size={16} weight="bold" color="#fff" />
        <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Add address</Text>
      </PressableScale>
    </View>
  );
}

function SkeletonRow() {
  return (
    <View style={{ gap: 10 }}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={{
            height: 88,
            borderRadius: 22,
            backgroundColor: '#fff',
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
          }}
        />
      ))}
    </View>
  );
}

function EditSheet({
  state,
  onChange,
  onClose,
  onSave,
  colors,
}: {
  state: { address: SavedAddress | null; kind: SavedAddressKind; label: string; notes: string };
  onChange: (p: Partial<{ kind: SavedAddressKind; label: string; notes: string }>) => void;
  onClose: () => void;
  onSave: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.35)',
      }}
    >
      <Pressable onPress={onClose} style={{ flex: 1 }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View
          style={{
            backgroundColor: '#fff',
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            paddingHorizontal: 22,
            paddingTop: 14,
            paddingBottom: insets.bottom + 18,
            gap: 14,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: 44,
              height: 5,
              borderRadius: 3,
              backgroundColor: '#E5E7EB',
              marginBottom: 4,
            }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#1D1D1F' }}>
              {state.address ? 'Edit address' : 'New address'}
            </Text>
            <PressableScale
              onPress={onClose}
              scaleTo={0.9}
              style={{
                width: 32,
                height: 32,
                borderRadius: 11,
                backgroundColor: '#F3F4F6',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={14} weight="bold" color="#1D1D1F" />
            </PressableScale>
          </View>

          {/* Kind segmented */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['home', 'work', 'other'] as SavedAddressKind[]).map((k) => {
              const active = state.kind === k;
              return (
                <PressableScale
                  key={k}
                  onPress={() => {
                    onChange({ kind: k });
                    if (!state.label.trim() || ['Home', 'Work', 'Other'].includes(state.label.trim())) {
                      onChange({ label: k === 'home' ? 'Home' : k === 'work' ? 'Work' : 'Other' });
                    }
                  }}
                  scaleTo={0.96}
                  style={{
                    flex: 1,
                    paddingVertical: 12,
                    borderRadius: 16,
                    backgroundColor: active ? colors.primary : '#F5F1FC',
                    alignItems: 'center',
                    flexDirection: 'row',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  {kindIconNode(k, active ? '#fff' : colors.primary, 14)}
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '800',
                      color: active ? '#fff' : colors.primary,
                      textTransform: 'capitalize',
                    }}
                  >
                    {k}
                  </Text>
                </PressableScale>
              );
            })}
          </View>

          <Field label="Label" value={state.label} onChangeText={(v) => onChange({ label: v })} placeholder="Home, Office, Mom's place…" />
          <Field
            label="Instructions (optional)"
            value={state.notes}
            onChangeText={(v) => onChange({ notes: v })}
            placeholder="Gate code, building name, floor…"
            multiline
          />

          <PressableScale
            onPress={onSave}
            scaleTo={0.98}
            haptic="success"
            style={{ borderRadius: 18, overflow: 'hidden', marginTop: 4 }}
          >
            <LinearGradient
              colors={[colors.gradientFrom, colors.gradientTo]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ paddingVertical: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}
            >
              <Check size={16} weight="bold" color="#fff" />
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>Save address</Text>
            </LinearGradient>
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  multiline?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.3 }}>
        {label.toUpperCase()}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        multiline={multiline}
        style={{
          minHeight: multiline ? 70 : 50,
          borderRadius: 16,
          backgroundColor: '#F8F7FB',
          paddingHorizontal: 14,
          paddingVertical: multiline ? 12 : 0,
          fontSize: 14,
          color: '#1D1D1F',
          fontWeight: '600',
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}
