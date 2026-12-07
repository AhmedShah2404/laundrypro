import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppleLogo,
  ArrowLeft,
  CheckCircle,
  CreditCard,
  Money,
  PencilSimple,
  Plus,
  Trash,
  Wallet,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

type Brand = 'visa' | 'mastercard' | 'mada' | 'amex';

type SavedCard = {
  id: string;
  /** Friendly nickname like "Personal Visa". */
  nickname: string;
  brand: Brand;
  /** Last 4 digits only — full card never stored. */
  last4: string;
  /** MM/YY exp. */
  exp: string;
  isDefault?: boolean;
};

const STORAGE_KEY = 'laundrypro.paymentMethods.v1';

const BRAND_META: Record<Brand, { label: string; bg: readonly [string, string]; chip: string }> = {
  visa: { label: 'Visa', bg: ['#1A1F71', '#3658D6'], chip: '#FFD600' },
  mastercard: { label: 'Mastercard', bg: ['#1F2937', '#D97706'], chip: '#FFC53D' },
  mada: { label: 'mada', bg: ['#0EA5E9', '#22C55E'], chip: '#FFFFFF' },
  amex: { label: 'Amex', bg: ['#0EA5E9', '#0284C7'], chip: '#F1F5F9' },
};

function newCardId(): string {
  return `card_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

function detectBrand(num: string): Brand {
  const s = num.replace(/\s/g, '');
  if (/^4/.test(s)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(s)) return 'mastercard';
  if (/^3[47]/.test(s)) return 'amex';
  return 'mada';
}

export default function PaymentMethodsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  const [cards, setCards] = useState<SavedCard[]>([]);
  const [editing, setEditing] = useState<{ mode: 'add' | 'edit'; draft: Partial<SavedCard> & { rawNumber?: string } } | null>(
    null,
  );

  useEffect(() => {
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setCards(JSON.parse(raw));
      } catch {
        // ignore
      }
    })();
  }, []);

  const persist = async (next: SavedCard[]) => {
    setCards(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const sorted = useMemo(
    () => [...cards].sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
    [cards],
  );

  const onSave = async () => {
    if (!editing) return;
    const draft = editing.draft;
    const rawNum = (draft.rawNumber ?? '').replace(/\s/g, '');
    if (editing.mode === 'add' && rawNum.length < 12) {
      showToast({ kind: 'error', title: 'Invalid card', message: 'Enter a valid card number.' });
      return;
    }
    if (!draft.exp || !/^\d{2}\/\d{2}$/.test(draft.exp)) {
      showToast({ kind: 'error', title: 'Invalid expiry', message: 'Use MM/YY format.' });
      return;
    }
    void hapticSuccess();
    if (editing.mode === 'add') {
      const brand = detectBrand(rawNum);
      const card: SavedCard = {
        id: newCardId(),
        nickname: draft.nickname?.trim() || `${BRAND_META[brand].label} card`,
        brand,
        last4: rawNum.slice(-4),
        exp: draft.exp,
        isDefault: cards.length === 0 || !!draft.isDefault,
      };
      const cleared = card.isDefault ? cards.map((c) => ({ ...c, isDefault: false })) : cards;
      await persist([card, ...cleared.filter((c) => c.id !== card.id)]);
      showToast({ kind: 'success', title: 'Card added', message: `•••• ${card.last4} is ready.` });
    } else if (draft.id) {
      const next = cards.map((c) =>
        c.id === draft.id
          ? { ...c, nickname: draft.nickname?.trim() || c.nickname, exp: draft.exp! }
          : c,
      );
      await persist(next);
      showToast({ kind: 'success', title: 'Card updated' });
    }
    setEditing(null);
  };

  const onSetDefault = async (id: string) => {
    void hapticSuccess();
    await persist(cards.map((c) => ({ ...c, isDefault: c.id === id })));
    showToast({ kind: 'success', title: 'Default updated' });
  };

  const onRemove = (id: string) => {
    Alert.alert('Remove card?', 'You can re-add it any time.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          void hapticLight();
          let next = cards.filter((c) => c.id !== id);
          if (next.length > 0 && !next.some((c) => c.isDefault)) {
            next = next.map((c, i) => (i === 0 ? { ...c, isDefault: true } : c));
          }
          await persist(next);
          showToast({ kind: 'info', title: 'Card removed' });
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 32,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale onPress={() => dismissOrFallback(FALLBACK_PROFILE)} scaleTo={0.92} style={iconBtn}>
            <ArrowLeft size={18} weight="bold" color="#fff" />
          </PressableScale>
          <View style={{ flex: 1 }}>
            <Text style={kicker}>WALLET</Text>
            <Text style={titleStyle}>Payment methods</Text>
          </View>
          <PressableScale
            onPress={() => {
              void hapticLight();
              setEditing({ mode: 'add', draft: {} });
            }}
            scaleTo={0.92}
            style={iconBtn}
            haptic="medium"
          >
            <Plus size={18} weight="bold" color="#fff" />
          </PressableScale>
        </View>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 32 }}
      >
        <View style={{ marginTop: -22, gap: 12 }}>
          <ExpressMethod
            icon={<AppleLogo size={20} weight="fill" color="#fff" />}
            bg="#000"
            title="Apple Pay"
            sub="Use Touch ID / Face ID at checkout"
            onPress={() => {
              void hapticLight();
              showToast({ kind: 'info', title: 'Apple Pay set as preferred', message: 'Used by default at checkout.' });
            }}
          />
          <ExpressMethod
            icon={<Money size={20} weight="fill" color="#fff" />}
            bg="#16A34A"
            title="Cash on delivery"
            sub="Pay our driver in cash on dropoff"
            onPress={() => {
              void hapticLight();
              showToast({ kind: 'info', title: 'Cash on delivery enabled' });
            }}
          />
        </View>

        <View style={{ marginTop: 22 }}>
          <Text
            style={{
              fontSize: 11,
              fontWeight: '800',
              color: colors.primary,
              letterSpacing: 0.4,
              paddingHorizontal: 6,
              marginBottom: 10,
            }}
          >
            SAVED CARDS
          </Text>
          {sorted.length === 0 ? (
            <View
              style={{
                padding: 22,
                borderRadius: 22,
                backgroundColor: '#fff',
                alignItems: 'center',
              }}
            >
              <CreditCard size={28} weight="duotone" color="#240454" />
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F', marginTop: 10 }}>
                No cards on file
              </Text>
              <Text style={{ fontSize: 12, color: '#6B7280', textAlign: 'center', marginTop: 6, lineHeight: 17 }}>
                Add a card to skip the keypad on every checkout.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {sorted.map((c) => (
                <CardItem
                  key={c.id}
                  card={c}
                  onSetDefault={() => onSetDefault(c.id)}
                  onEdit={() =>
                    setEditing({
                      mode: 'edit',
                      draft: { id: c.id, nickname: c.nickname, exp: c.exp },
                    })
                  }
                  onRemove={() => onRemove(c.id)}
                />
              ))}
            </View>
          )}
        </View>

        <View
          style={{
            marginTop: 22,
            padding: 14,
            borderRadius: 18,
            backgroundColor: '#F5F1FC',
            flexDirection: 'row',
            gap: 10,
          }}
        >
          <Wallet size={18} weight="fill" color="#240454" />
          <Text style={{ fontSize: 12, color: '#4B5563', flex: 1, lineHeight: 17 }}>
            Loomi never stores full card numbers. Cards are tokenised by our payment partner — only the last 4
            digits are visible here.
          </Text>
        </View>
      </ScrollView>

      <EditCardSheet
        visible={!!editing}
        state={editing}
        onChange={(draft) => editing && setEditing({ ...editing, draft })}
        onClose={() => setEditing(null)}
        onSave={onSave}
        primary={colors.primary}
      />
    </View>
  );
}

function ExpressMethod({
  icon,
  bg,
  title,
  sub,
  onPress,
}: {
  icon: React.ReactNode;
  bg: string;
  title: string;
  sub: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      haptic="light"
      style={{
        backgroundColor: '#fff',
        padding: 14,
        borderRadius: 22,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        shadowColor: '#240454',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.06,
        shadowRadius: 16,
        elevation: 3,
      }}
    >
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 14,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{title}</Text>
        <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{sub}</Text>
      </View>
    </PressableScale>
  );
}

function CardItem({
  card,
  onSetDefault,
  onEdit,
  onRemove,
}: {
  card: SavedCard;
  onSetDefault: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const meta = BRAND_META[card.brand];
  return (
    <View>
      <LinearGradient
        colors={meta.bg as readonly [string, string]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          padding: 18,
          borderRadius: 22,
          minHeight: 168,
          shadowColor: meta.bg[1],
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.18,
          shadowRadius: 22,
          elevation: 6,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '800', letterSpacing: 0.5 }}>
            {card.nickname.toUpperCase()}
          </Text>
          {card.isDefault ? (
            <View
              style={{
                paddingHorizontal: 7,
                paddingVertical: 3,
                borderRadius: 8,
                backgroundColor: 'rgba(255,255,255,0.22)',
              }}
            >
              <Text style={{ fontSize: 9, fontWeight: '800', color: '#fff', letterSpacing: 0.4 }}>DEFAULT</Text>
            </View>
          ) : null}
        </View>
        <View
          style={{
            width: 36,
            height: 26,
            borderRadius: 5,
            backgroundColor: meta.chip,
            marginTop: 14,
            opacity: 0.95,
          }}
        />
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 18, letterSpacing: 4 }}>
          •••• •••• •••• {card.last4}
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
          <View>
            <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 9, fontWeight: '800', letterSpacing: 0.4 }}>
              EXPIRES
            </Text>
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800', marginTop: 2 }}>{card.exp}</Text>
          </View>
          <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800', letterSpacing: 1 }}>{meta.label}</Text>
        </View>
      </LinearGradient>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {!card.isDefault ? (
          <PressableScale onPress={onSetDefault} scaleTo={0.97} style={pillBtn('#F5F1FC')} haptic="success">
            <CheckCircle size={14} weight="fill" color="#240454" />
            <Text style={pillBtnText('#240454')}>Make default</Text>
          </PressableScale>
        ) : null}
        <PressableScale onPress={onEdit} scaleTo={0.97} style={pillBtn('#F8F7FB')}>
          <PencilSimple size={14} weight="fill" color="#1D1D1F" />
          <Text style={pillBtnText('#1D1D1F')}>Edit</Text>
        </PressableScale>
        <PressableScale onPress={onRemove} scaleTo={0.97} style={pillBtn('#FFE9E9')} haptic="medium">
          <Trash size={14} weight="fill" color="#E03131" />
          <Text style={pillBtnText('#E03131')}>Remove</Text>
        </PressableScale>
      </View>
    </View>
  );
}

function EditCardSheet({
  visible,
  state,
  onChange,
  onClose,
  onSave,
  primary,
}: {
  visible: boolean;
  state: { mode: 'add' | 'edit'; draft: Partial<SavedCard> & { rawNumber?: string } } | null;
  onChange: (draft: Partial<SavedCard> & { rawNumber?: string }) => void;
  onClose: () => void;
  onSave: () => void;
  primary: string;
}) {
  const insets = useSafeAreaInsets();
  if (!state) return null;
  const draft = state.draft;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15,15,30,0.45)' }}>
        <PressableScale onPress={onClose} scaleTo={1} haptic="none" style={{ flex: 1 }}>
          <View style={{ flex: 1 }} />
        </PressableScale>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View
            style={{
              backgroundColor: '#fff',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 22,
              paddingBottom: insets.bottom + 22,
              gap: 14,
            }}
          >
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB', alignSelf: 'center' }} />
            <Text style={{ fontSize: 19, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.3 }}>
              {state.mode === 'add' ? 'Add card' : 'Edit card'}
            </Text>

            <Field
              label="Nickname"
              value={draft.nickname ?? ''}
              onChange={(v) => onChange({ ...draft, nickname: v })}
              placeholder="Personal Visa"
            />
            {state.mode === 'add' ? (
              <Field
                label="Card number"
                value={draft.rawNumber ?? ''}
                onChange={(v) => {
                  const digits = v.replace(/\D/g, '').slice(0, 19);
                  const formatted = digits.replace(/(.{4})/g, '$1 ').trim();
                  onChange({ ...draft, rawNumber: formatted });
                }}
                placeholder="1234 5678 9012 3456"
                keyboardType="number-pad"
              />
            ) : null}
            <Field
              label="Expiry MM/YY"
              value={draft.exp ?? ''}
              onChange={(v) => {
                const digits = v.replace(/\D/g, '').slice(0, 4);
                const formatted = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
                onChange({ ...draft, exp: formatted });
              }}
              placeholder="08/27"
              keyboardType="number-pad"
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <PressableScale
                onPress={onClose}
                scaleTo={0.98}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 16,
                  backgroundColor: '#F3F4F6',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>Cancel</Text>
              </PressableScale>
              <PressableScale
                onPress={onSave}
                scaleTo={0.98}
                haptic="success"
                style={{
                  flex: 2,
                  paddingVertical: 14,
                  borderRadius: 16,
                  backgroundColor: primary,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#fff' }}>
                  {state.mode === 'add' ? 'Add card' : 'Save changes'}
                </Text>
              </PressableScale>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad';
}) {
  return (
    <View>
      <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 0.4, marginBottom: 6 }}>
        {label.toUpperCase()}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        keyboardType={keyboardType}
        style={{
          fontSize: 15,
          color: '#1D1D1F',
          backgroundColor: '#F8F7FB',
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: 14,
        }}
      />
    </View>
  );
}

const iconBtn = {
  width: 40,
  height: 40,
  borderRadius: 14,
  backgroundColor: 'rgba(255,255,255,0.16)',
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.22)',
};

const kicker = {
  color: 'rgba(255,255,255,0.78)',
  fontSize: 11,
  fontWeight: '700' as const,
  letterSpacing: 0.4,
};

const titleStyle = {
  color: '#fff',
  fontSize: 22,
  fontWeight: '800' as const,
  marginTop: 2,
  letterSpacing: -0.4,
};

const pillBtn = (bg: string) => ({
  paddingHorizontal: 12,
  paddingVertical: 8,
  borderRadius: 12,
  backgroundColor: bg,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 6,
});

const pillBtnText = (color: string) => ({
  fontSize: 12,
  fontWeight: '800' as const,
  color,
});
