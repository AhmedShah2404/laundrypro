import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Heart, Plus, Trash } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useShoppingActions, useCartState } from '@/context/ShoppingContext';
import { useToast } from '@/context/ToastContext';
import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';
import {
  loadSavedBundles,
  removeSavedBundle,
  renameSavedBundle,
  upsertSavedBundle,
  type SavedBundle,
} from '@/lib/savedBundles';
import type { CartLine } from '@/context/ShoppingContext';
import { useFocusEffect } from 'expo-router';

function cloneLines(lines: SavedBundle['lines']): CartLine[] {
  return lines.map((l) => ({
    ...l,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}-${l.serviceId}`,
  }));
}

export default function WishlistScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { config } = useConfig();
  const { clearCart, addToCart } = useShoppingActions();
  const { cart } = useCartState();
  const { showToast } = useToast();
  const pilot = config.pilotModules.wishlistBundles;

  const [bundles, setBundles] = useState<SavedBundle[]>([]);
  const [draftName, setDraftName] = useState('My usual');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  useFocusEffect(
    useCallback(() => {
      void (async () => setBundles(await loadSavedBundles()))();
    }, []),
  );

  const snapshotFromCart = async () => {
    if (cart.length === 0) {
      showToast({ kind: 'info', title: 'Cart is empty', message: 'Add items from the catalog first.' });
      return;
    }
    void hapticSuccess();
    const name =
      draftName.trim() ||
      `Cart · ${new Date().toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    const b: SavedBundle = {
      id: `${Date.now()}`,
      name,
      createdAt: Date.now(),
      lines: cart.map((l) => ({ ...l })),
    };
    const next = await upsertSavedBundle(b);
    setBundles(next);
    showToast({ kind: 'success', title: 'Bundle saved', message: 'Tap below to reorder anytime.' });
  };

  const commitRename = async (id: string) => {
    setEditingId(null);
    void hapticLight();
    setBundles(await renameSavedBundle(id, editingName));
  };

  const applyBundle = async (b: SavedBundle) => {
    clearCart();
    cloneLines(b.lines).forEach((line) =>
      addToCart({
        serviceId: line.serviceId,
        garmentKey: line.garmentKey,
        titleKey: line.titleKey,
        titleText: line.titleText,
        subtitleKey: line.subtitleKey,
        subtitleText: line.subtitleText,
        unitPrice: line.unitPrice,
        quantity: line.quantity,
      }),
    );
    void hapticSuccess();
  };

  if (!pilot) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FAFAFB', paddingTop: insets.top + 20, paddingHorizontal: 22 }}>
        <Text style={{ fontSize: 18, fontWeight: '900', color: '#1D1D1F' }}>Saved bundles</Text>
        <Text style={{ marginTop: 8, fontSize: 13, color: '#6B7280' }}>
          Enable “Wishlist / saved bundles” in Admin › Pilot roadmap to use this shortcut.
        </Text>
        <PressableScale onPress={() => dismissOrFallback(FALLBACK_PROFILE)}>
          <Text style={{ marginTop: 16, color: colors.primary, fontWeight: '800' }}>Back</Text>
        </PressableScale>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        style={{
          paddingTop: insets.top + 14,
          paddingHorizontal: 22,
          paddingBottom: 24,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800' }}>WISHLIST</Text>
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 6 }}>Saved bundles</Text>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 22, gap: 12, paddingBottom: 140 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: '#fff',
            borderRadius: 18,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.06)',
            paddingHorizontal: 14,
          }}
        >
          <TextInput
            value={draftName}
            onChangeText={setDraftName}
            placeholder="Bundle name"
            placeholderTextColor="#9CA3AF"
            style={{ flex: 1, height: 48, fontWeight: '700', color: '#1D1D1F' }}
          />
          <PressableScale
            onPress={snapshotFromCart}
            scaleTo={0.95}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: colors.primary,
              paddingHorizontal: 14,
              height: 40,
              borderRadius: 14,
            }}
          >
            <Plus size={18} weight="bold" color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>Save cart</Text>
          </PressableScale>
        </View>

        {bundles.length === 0 ? (
          <View style={{ alignItems: 'center', paddingTop: 40 }}>
            <Heart size={48} weight="duotone" color={colors.primary} />
            <Text style={{ marginTop: 12, color: '#6B7280', textAlign: 'center', paddingHorizontal: 12 }}>
              Save “my usual” mixes for one-tap reorders — plug your cart saver here once catalog sync completes.
            </Text>
          </View>
        ) : (
          bundles.map((b) => (
            <View
              key={b.id}
              style={{
                borderRadius: 22,
                padding: 16,
                backgroundColor: '#fff',
                borderWidth: 1,
                borderColor: 'rgba(0,0,0,0.05)',
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                {editingId === b.id ? (
                  <TextInput
                    value={editingName}
                    onChangeText={setEditingName}
                    autoFocus
                    onBlur={() => void commitRename(b.id)}
                    onSubmitEditing={() => void commitRename(b.id)}
                    style={{
                      flex: 1,
                      fontWeight: '900',
                      fontSize: 16,
                      color: '#1D1D1F',
                      borderBottomWidth: 1,
                      borderBottomColor: 'rgba(36,4,84,0.2)',
                      paddingVertical: 4,
                    }}
                  />
                ) : (
                  <PressableScale
                    onPress={() => {
                      setEditingId(b.id);
                      setEditingName(b.name);
                      void hapticLight();
                    }}
                    style={{ flex: 1 }}
                  >
                    <Text style={{ fontWeight: '900', fontSize: 16, color: '#1D1D1F' }}>{b.name}</Text>
                  </PressableScale>
                )}
                <PressableScale
                  onPress={() => {
                    Alert.alert('Remove bundle?', b.name, [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Remove',
                        style: 'destructive',
                        onPress: async () => setBundles(await removeSavedBundle(b.id)),
                      },
                    ]);
                  }}
                  scaleTo={0.92}
                  style={{ padding: 8 }}
                >
                  <Trash size={18} weight="fill" color="#EF4444" />
                </PressableScale>
              </View>
              <Text style={{ marginTop: 6, color: '#9CA3AF', fontWeight: '700', fontSize: 12 }}>
                {b.lines.length} line{b.lines.length === 1 ? '' : 's'}
              </Text>
              <PressableScale
                onPress={() => applyBundle(b)}
                scaleTo={0.98}
                style={{
                  marginTop: 14,
                  backgroundColor: '#F5F1FC',
                  borderRadius: 16,
                  paddingVertical: 12,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: colors.primary, fontWeight: '900' }}>Replace cart & order</Text>
              </PressableScale>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}
