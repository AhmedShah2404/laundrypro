import React, { useMemo, useState } from 'react';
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
import {
  ArrowLeft,
  Briefcase,
  CheckCircle,
  Crosshair,
  House,
  MapPin,
  PencilSimple,
  Plus,
  Trash,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useDeliveryLocation, type SavedAddress } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

type EditState = {
  mode: 'add' | 'edit';
  draft: Partial<SavedAddress>;
};

const KIND_OPTIONS: { id: NonNullable<SavedAddress['kind']>; label: string; Icon: React.ComponentType<{ size: number; color: string; weight: 'fill' }> }[] = [
  { id: 'home', label: 'Home', Icon: House },
  { id: 'work', label: 'Work', Icon: Briefcase },
  { id: 'other', label: 'Other', Icon: MapPin },
];

export default function AddressesScreen() {
  const { colors } = useTheme();
  const { config } = useConfig();
  const insets = useSafeAreaInsets();
  const { addressBook, addAddress, updateAddress, removeAddress, setDefaultAddress, requestAndSetLocation } = useDeliveryLocation();
  const { showToast } = useToast();

  const [editing, setEditing] = useState<EditState | null>(null);

  const sorted = useMemo(() => {
    return [...addressBook].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  }, [addressBook]);

  const onSetDefault = async (id: string) => {
    void hapticSuccess();
    await setDefaultAddress(id);
    showToast({ kind: 'success', title: 'Default set', message: 'Future pickups go here.' });
  };

  const onRemove = (id: string) => {
    Alert.alert('Remove address?', 'This will be deleted from your saved places.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await removeAddress(id);
          void hapticLight();
          showToast({ kind: 'info', title: 'Address removed' });
        },
      },
    ]);
  };

  const onUseCurrent = async () => {
    void hapticLight();
    const ok = await requestAndSetLocation();
    if (!ok) {
      showToast({ kind: 'error', title: 'Location unavailable', message: 'Please try again or add manually.' });
    } else {
      showToast({ kind: 'success', title: 'Using current location' });
    }
  };

  const onSave = async () => {
    if (!editing) return;
    const draft = editing.draft;
    if (!draft.label || !draft.fullAddress) {
      showToast({ kind: 'error', title: 'Add a name & address', message: 'Both fields are required.' });
      return;
    }
    void hapticSuccess();
    if (editing.mode === 'add') {
      await addAddress({
        label: draft.label!,
        fullAddress: draft.fullAddress!,
        details: draft.details,
        kind: draft.kind ?? 'other',
        latitude: draft.latitude ?? 24.7136,
        longitude: draft.longitude ?? 46.6753,
        isDefault: draft.isDefault ?? addressBook.length === 0,
      });
      showToast({ kind: 'success', title: 'Address added' });
    } else if (draft.id) {
      await updateAddress(draft.id, {
        label: draft.label!,
        fullAddress: draft.fullAddress!,
        details: draft.details,
        kind: draft.kind ?? 'other',
      });
      showToast({ kind: 'success', title: 'Address updated' });
    }
    setEditing(null);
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
            <Text style={kicker}>SAVED PLACES</Text>
            <Text style={titleStyle}>Your addresses</Text>
          </View>
          <PressableScale
            onPress={() => {
              void hapticLight();
              setEditing({ mode: 'add', draft: { kind: 'other' } });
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
        <PressableScale
          onPress={onUseCurrent}
          scaleTo={0.98}
          haptic="medium"
          style={{
            marginTop: -22,
            backgroundColor: '#fff',
            borderRadius: 22,
            padding: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.08,
            shadowRadius: 20,
            elevation: 6,
          }}
        >
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              backgroundColor: '#EAF6FF',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Crosshair size={20} weight="fill" color="#0EA5E9" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>Use current location</Text>
            <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Detect where you are right now</Text>
          </View>
        </PressableScale>

        {config.pilotModules.multiAddress ? (
          <View
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 20,
              backgroundColor: '#F5F3FF',
              borderWidth: 1,
              borderColor: '#DDD6FE',
            }}
          >
            <Text style={{ fontWeight: '900', color: '#312E81', fontSize: 13 }}>Multi-stop booking</Text>
            <Text style={{ marginTop: 6, color: '#4338CA', fontSize: 12, lineHeight: 17 }}>
              Label addresses as Home or Work — checkout will orchestrate pickups in order (dispatcher preview in pilot mode).
            </Text>
          </View>
        ) : null}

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
            SAVED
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
              <MapPin size={28} weight="duotone" color="#240454" />
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F', marginTop: 10 }}>
                No saved addresses yet
              </Text>
              <Text style={{ fontSize: 12, color: '#6B7280', textAlign: 'center', marginTop: 6, lineHeight: 17 }}>
                Tap the + above to add your first pickup spot.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {sorted.map((a) => (
                <AddressCard
                  key={a.id}
                  a={a}
                  onSetDefault={() => onSetDefault(a.id)}
                  onEdit={() => setEditing({ mode: 'edit', draft: a })}
                  onRemove={() => onRemove(a.id)}
                />
              ))}
            </View>
          )}
        </View>

        <PressableScale
          onPress={() => {
            void hapticLight();
            setEditing({ mode: 'add', draft: { kind: 'other' } });
          }}
          scaleTo={0.98}
          haptic="medium"
          style={{
            marginTop: 22,
            backgroundColor: '#240454',
            borderRadius: 18,
            paddingVertical: 16,
            alignItems: 'center',
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Plus size={16} weight="bold" color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>Add new address</Text>
        </PressableScale>
      </ScrollView>

      <EditAddressSheet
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

function AddressCard({
  a,
  onSetDefault,
  onEdit,
  onRemove,
}: {
  a: SavedAddress;
  onSetDefault: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const Icon = a.kind === 'home' ? House : a.kind === 'work' ? Briefcase : MapPin;
  return (
    <View
      style={{
        padding: 14,
        borderRadius: 22,
        backgroundColor: '#fff',
        borderWidth: a.isDefault ? 2 : 1,
        borderColor: a.isDefault ? '#240454' : 'rgba(0,0,0,0.05)',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 14,
            backgroundColor: a.isDefault ? '#F5F1FC' : '#F8F7FB',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon size={22} weight="fill" color={a.isDefault ? '#240454' : '#6B7280'} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{a.label}</Text>
            {a.isDefault ? (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 7,
                  backgroundColor: '#F5F1FC',
                }}
              >
                <Text style={{ fontSize: 9, fontWeight: '800', color: '#240454', letterSpacing: 0.3 }}>
                  DEFAULT
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4, lineHeight: 17 }}>
            {a.fullAddress}
          </Text>
          {a.details ? (
            <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{a.details}</Text>
          ) : null}
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {!a.isDefault ? (
          <PressableScale
            onPress={onSetDefault}
            scaleTo={0.97}
            style={pillBtn('#F5F1FC')}
            haptic="success"
          >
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

function EditAddressSheet({
  visible,
  state,
  onChange,
  onClose,
  onSave,
  primary,
}: {
  visible: boolean;
  state: EditState | null;
  onChange: (draft: Partial<SavedAddress>) => void;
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
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: '#E5E7EB',
                alignSelf: 'center',
              }}
            />
            <Text style={{ fontSize: 19, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.3 }}>
              {state.mode === 'add' ? 'Add address' : 'Edit address'}
            </Text>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {KIND_OPTIONS.map((opt) => {
                const active = (draft.kind ?? 'other') === opt.id;
                const Icon = opt.Icon;
                return (
                  <PressableScale
                    key={opt.id}
                    onPress={() => onChange({ ...draft, kind: opt.id })}
                    scaleTo={0.96}
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      borderRadius: 16,
                      alignItems: 'center',
                      backgroundColor: active ? primary : '#F8F7FB',
                      flexDirection: 'row',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <Icon size={14} weight="fill" color={active ? '#fff' : '#6B7280'} />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '800',
                        color: active ? '#fff' : '#6B7280',
                      }}
                    >
                      {opt.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>

            <Field
              label="Label"
              value={draft.label ?? ''}
              onChange={(v) => onChange({ ...draft, label: v })}
              placeholder="Home, Mom's place, Office…"
            />
            <Field
              label="Address"
              value={draft.fullAddress ?? ''}
              onChange={(v) => onChange({ ...draft, fullAddress: v })}
              placeholder="Street, district, city"
              multiline
            />
            <Field
              label="Details (optional)"
              value={draft.details ?? ''}
              onChange={(v) => onChange({ ...draft, details: v })}
              placeholder="Floor, apt #, gate code, landmark"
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
                  {state.mode === 'add' ? 'Add address' : 'Save changes'}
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
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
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
        multiline={multiline}
        style={{
          fontSize: 15,
          color: '#1D1D1F',
          backgroundColor: '#F8F7FB',
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: multiline ? 12 : 14,
          minHeight: multiline ? 64 : undefined,
          textAlignVertical: multiline ? 'top' : 'auto',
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
