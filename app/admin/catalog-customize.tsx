import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  ArrowLeft,
  Funnel,
  MagnifyingGlass,
  Pencil,
  Plus,
  ShoppingBag,
  TagChevron,
  Trash,
  TrendUp,
  X,
} from 'phosphor-react-native';

import { useConfig } from '@/context/ConfigContext';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { CATALOG_CATEGORY_LABELS } from '@/constants/configDefaults';
import { hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_ADMIN } from '@/lib/navigation';
import { PressableScale } from '@/components/ui/PressableScale';
import type { CatalogCategory, CustomCatalogItem, ServiceAvailability } from '@/types/appConfig';

const CATEGORY_KEYS: CatalogCategory[] = [
  'essentials',
  'traditional',
  'formal',
  'bedding',
  'home',
  'accessories',
  'shoes',
  'specialty',
];

type SortKey = 'name' | 'price' | 'category';

export default function AdminCatalogCustomizeScreen() {
  const insets = useSafeAreaInsets();
  const { config, updateConfig, replaceCustomItems } = useConfig();
  const { showToast } = useToast();
  const { colors } = useTheme();

  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<CatalogCategory | 'all'>('all');
  const [sort, setSort] = useState<SortKey>('category');
  const [editing, setEditing] = useState<CustomCatalogItem | null>(null);
  const [bulkVisible, setBulkVisible] = useState(false);

  const items = config.customItems ?? [];

  const stats = useMemo(() => {
    const active = items.filter((i) => i.enabled);
    const avg = active.length === 0 ? 0 : active.reduce((s, i) => s + i.basePrice, 0) / active.length;
    return {
      total: items.length,
      active: active.length,
      avg: Math.round(avg * 100) / 100,
    };
  }, [items]);

  const filtered = useMemo(() => {
    let list = [...items];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (i) =>
          i.titleEn.toLowerCase().includes(q) ||
          i.titleAr.includes(search.trim()) ||
          i.id.toLowerCase().includes(q),
      );
    }
    if (filterCat !== 'all') {
      list = list.filter((i) => i.category === filterCat);
    }
    if (sort === 'name') list.sort((a, b) => a.titleEn.localeCompare(b.titleEn));
    else if (sort === 'price') list.sort((a, b) => a.basePrice - b.basePrice);
    else
      list.sort((a, b) => {
        const c = (a.category ?? '').localeCompare(b.category ?? '');
        if (c !== 0) return c;
        return a.basePrice - b.basePrice;
      });
    return list;
  }, [items, search, filterCat, sort]);

  const updateItem = (id: string, patch: Partial<CustomCatalogItem>) => {
    const next = items.map((i) => (i.id === id ? { ...i, ...patch } : i));
    updateConfig({ customItems: next });
  };

  const deleteItem = (id: string) => {
    Alert.alert('Delete item?', 'This will remove it from the customer catalog.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          replaceCustomItems(items.filter((i) => i.id !== id));
          void hapticMedium();
          showToast({ kind: 'success', title: 'Deleted', message: 'Item removed' });
        },
      },
    ]);
  };

  const toggleEnabled = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    updateItem(id, { enabled: !item.enabled });
    void hapticLight();
  };

  const addNew = () => {
    const id = `loomi-${Date.now().toString(36)}`;
    const item: CustomCatalogItem = {
      id,
      titleEn: 'New item',
      titleAr: 'قطعة جديدة',
      icon: 'shirt-outline',
      basePrice: 10,
      enabled: true,
      category: filterCat === 'all' ? 'essentials' : filterCat,
      services: { washIron: true, iron: true, dryClean: true },
    };
    updateConfig({ customItems: [item, ...items] });
    setEditing(item);
    void hapticSuccess();
  };

  const applyBulkAdjust = (percent: number) => {
    if (!Number.isFinite(percent) || percent === 0) return;
    const factor = 1 + percent / 100;
    const next = items.map((i) => ({
      ...i,
      basePrice: Math.round(i.basePrice * factor * 100) / 100,
    }));
    updateConfig({ customItems: next });
    void hapticSuccess();
    showToast({
      kind: 'success',
      title: 'Prices updated',
      message: `${percent > 0 ? '+' : ''}${percent}% applied to ${items.length} items`,
    });
    setBulkVisible(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F7F7FB' }}>
      {/* Hero */}
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 22,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale
            onPress={() => dismissOrFallback(FALLBACK_ADMIN)}
            scaleTo={0.9}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: 'rgba(255,255,255,0.18)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ArrowLeft size={18} weight="bold" color="#fff" />
          </PressableScale>
          <View style={{ flex: 1 }}>
            <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700', letterSpacing: 0.4 }}>
              ADMIN
            </Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 2, letterSpacing: -0.4 }}>
              Catalog & pricing
            </Text>
          </View>
          <PressableScale
            onPress={addNew}
            scaleTo={0.9}
            haptic="success"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              height: 38,
              borderRadius: 14,
              backgroundColor: '#fff',
            }}
          >
            <Plus size={14} weight="bold" color={colors.primary} />
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>Add</Text>
          </PressableScale>
        </View>

        {/* Stats */}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Stat label="Total" value={String(stats.total)} icon={<ShoppingBag size={14} weight="fill" color="#fff" />} />
          <Stat label="Active" value={String(stats.active)} icon={<TagChevron size={14} weight="fill" color="#fff" />} />
          <Stat label="Avg price" value={`${stats.avg} SAR`} icon={<TrendUp size={14} weight="fill" color="#fff" />} />
        </View>

        {/* Search */}
        <View
          style={{
            marginTop: 14,
            backgroundColor: 'rgba(255,255,255,0.16)',
            borderRadius: 14,
            paddingHorizontal: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.22)',
          }}
        >
          <MagnifyingGlass size={16} weight="bold" color="rgba(255,255,255,0.8)" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search items"
            placeholderTextColor="rgba(255,255,255,0.6)"
            style={{ flex: 1, color: '#fff', fontSize: 13, paddingVertical: 10 }}
          />
          {search ? (
            <Pressable hitSlop={10} onPress={() => setSearch('')}>
              <X size={14} weight="bold" color="rgba(255,255,255,0.85)" />
            </Pressable>
          ) : null}
        </View>
      </LinearGradient>

      {/* Action bar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          paddingTop: 12,
          paddingBottom: 6,
          gap: 8,
        }}
      >
        <PressableScale
          onPress={() => setBulkVisible(true)}
          scaleTo={0.96}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 12,
            backgroundColor: '#fff',
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.06)',
          }}
        >
          <TrendUp size={14} weight="bold" color={colors.primary} />
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#1D1D1F' }}>Bulk price</Text>
        </PressableScale>
        <PressableScale
          onPress={() => {
            const next: SortKey = sort === 'category' ? 'name' : sort === 'name' ? 'price' : 'category';
            setSort(next);
            void hapticLight();
          }}
          scaleTo={0.96}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 12,
            backgroundColor: '#fff',
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.06)',
          }}
        >
          <Funnel size={14} weight="bold" color={colors.primary} />
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#1D1D1F' }}>
            Sort: {sort}
          </Text>
        </PressableScale>
      </View>

      {/* Category chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 6, gap: 8 }}
        style={{ maxHeight: 50 }}
      >
        <Chip label="All" active={filterCat === 'all'} onPress={() => setFilterCat('all')} />
        {CATEGORY_KEYS.map((c) => (
          <Chip
            key={c}
            label={CATALOG_CATEGORY_LABELS[c].en}
            active={filterCat === c}
            onPress={() => setFilterCat(c)}
          />
        ))}
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {filtered.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 50 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#6B7280' }}>No items match</Text>
          </View>
        ) : null}

        {filtered.map((item) => (
          <CatalogRow
            key={item.id}
            item={item}
            onEdit={() => setEditing(item)}
            onToggle={() => toggleEnabled(item.id)}
            onDelete={() => deleteItem(item.id)}
            onPriceChange={(v) => updateItem(item.id, { basePrice: Math.max(0, v) })}
          />
        ))}
      </ScrollView>

      {/* Edit modal */}
      <EditItemModal
        item={editing}
        onClose={() => setEditing(null)}
        onSave={(next) => {
          updateItem(next.id, next);
          setEditing(null);
          void hapticSuccess();
          showToast({ kind: 'success', title: 'Saved', message: next.titleEn });
        }}
      />

      {/* Bulk modal */}
      <BulkPriceModal
        visible={bulkVisible}
        count={items.length}
        onClose={() => setBulkVisible(false)}
        onApply={applyBulkAdjust}
      />
    </View>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.14)',
        borderRadius: 14,
        padding: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.18)',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon}
        <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 10, fontWeight: '700', letterSpacing: 0.3 }}>
          {label.toUpperCase()}
        </Text>
      </View>
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: '900', marginTop: 4 }}>{value}</Text>
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.95} haptic="light">
      <View
        style={{
          paddingHorizontal: 12,
          paddingVertical: 7,
          borderRadius: 999,
          backgroundColor: active ? '#240454' : '#fff',
          borderWidth: 1,
          borderColor: active ? '#240454' : 'rgba(0,0,0,0.06)',
        }}
      >
        <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#fff' : '#1D1D1F' }}>
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}

function CatalogRow({
  item,
  onEdit,
  onToggle,
  onDelete,
  onPriceChange,
}: {
  item: CustomCatalogItem;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
  onPriceChange: (v: number) => void;
}) {
  const { colors } = useTheme();
  const [priceDraft, setPriceDraft] = useState<string | null>(null);
  const value = priceDraft ?? String(item.basePrice);
  const services = item.services ?? { washIron: true, iron: true, dryClean: true };
  const svcSummary = [
    services.washIron ? 'W&I' : null,
    services.iron ? 'Iron' : null,
    services.dryClean ? 'DC' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View
      style={{
        backgroundColor: '#fff',
        borderRadius: 18,
        marginBottom: 8,
        padding: 14,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
        opacity: item.enabled ? 1 : 0.55,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: '#F5F1FC',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={(item.icon as never) || 'shirt-outline'} size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }} numberOfLines={1}>
            {item.titleEn}
          </Text>
          <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }} numberOfLines={1}>
            {item.titleAr} · {item.category ?? '—'} · {svcSummary || 'no services'}
          </Text>
        </View>
        <Switch
          value={item.enabled}
          onValueChange={onToggle}
          trackColor={{ false: '#E5E7EB', true: colors.primary }}
          thumbColor="#fff"
        />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: '#F8F7FB',
            borderRadius: 12,
            paddingHorizontal: 12,
            height: 40,
          }}
        >
          <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '800', marginRight: 6 }}>SAR</Text>
          <TextInput
            value={value}
            onChangeText={setPriceDraft}
            onBlur={() => {
              const n = Number(priceDraft ?? value);
              if (Number.isFinite(n)) onPriceChange(Math.round(n * 100) / 100);
              setPriceDraft(null);
            }}
            keyboardType="decimal-pad"
            style={{
              flex: 1,
              fontSize: 15,
              fontWeight: '800',
              color: '#1D1D1F',
            }}
          />
        </View>
        <PressableScale
          onPress={onEdit}
          scaleTo={0.92}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: '#F8F7FB',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Pencil size={16} weight="bold" color="#1D1D1F" />
        </PressableScale>
        <PressableScale
          onPress={onDelete}
          scaleTo={0.92}
          haptic="medium"
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: '#FEF2F2',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Trash size={16} weight="bold" color="#EF4444" />
        </PressableScale>
      </View>
    </View>
  );
}

function EditItemModal({
  item,
  onClose,
  onSave,
}: {
  item: CustomCatalogItem | null;
  onClose: () => void;
  onSave: (next: CustomCatalogItem) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<CustomCatalogItem | null>(null);

  React.useEffect(() => {
    setDraft(item);
  }, [item]);

  if (!item || !draft) return null;

  const set = (patch: Partial<CustomCatalogItem>) => setDraft({ ...draft, ...patch });
  const setSvc = (patch: Partial<ServiceAvailability>) =>
    setDraft({
      ...draft,
      services: { ...(draft.services ?? { washIron: true, iron: true, dryClean: true }), ...patch },
    });

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(17,24,39,0.55)' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View
            style={{
              backgroundColor: '#fff',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingTop: 8,
              paddingHorizontal: 18,
              paddingBottom: insets.bottom + 18,
              maxHeight: '88%',
            }}
          >
            <View
              style={{
                alignSelf: 'center',
                width: 44,
                height: 5,
                borderRadius: 3,
                backgroundColor: '#E5E7EB',
                marginBottom: 12,
              }}
            />
            <Text style={{ fontSize: 18, fontWeight: '900', color: '#1D1D1F', marginBottom: 4 }}>
              Edit item
            </Text>
            <Text style={{ fontSize: 12, color: '#6B7280', marginBottom: 14 }}>
              Changes save instantly when you tap Save.
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Field label="English title">
                <TextInput
                  value={draft.titleEn}
                  onChangeText={(v) => set({ titleEn: v })}
                  style={inputStyle()}
                />
              </Field>
              <Field label="Arabic title">
                <TextInput
                  value={draft.titleAr}
                  onChangeText={(v) => set({ titleAr: v })}
                  style={[inputStyle(), { textAlign: 'right' }]}
                />
              </Field>
              <Field label="Category">
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {CATEGORY_KEYS.map((c) => (
                    <Chip
                      key={c}
                      label={CATALOG_CATEGORY_LABELS[c].en}
                      active={draft.category === c}
                      onPress={() => set({ category: c })}
                    />
                  ))}
                </ScrollView>
              </Field>
              <Field label="Wash & Iron base price (SAR)">
                <TextInput
                  value={String(draft.basePrice)}
                  onChangeText={(v) => set({ basePrice: Number(v) || 0 })}
                  keyboardType="decimal-pad"
                  style={inputStyle()}
                />
              </Field>
              <Field label="Available services">
                <View style={{ gap: 8 }}>
                  <SvcRow
                    label="Wash & Iron"
                    on={draft.services?.washIron ?? true}
                    onChange={(v) => setSvc({ washIron: v })}
                  />
                  <SvcRow
                    label="Iron only"
                    on={draft.services?.iron ?? true}
                    onChange={(v) => setSvc({ iron: v })}
                  />
                  <SvcRow
                    label="Dry Clean"
                    on={draft.services?.dryClean ?? true}
                    onChange={(v) => setSvc({ dryClean: v })}
                  />
                </View>
              </Field>
              <Field label="Ionicons icon">
                <TextInput
                  value={draft.icon ?? ''}
                  onChangeText={(v) => set({ icon: v })}
                  style={inputStyle()}
                  placeholder="shirt-outline"
                  placeholderTextColor="#9CA3AF"
                />
              </Field>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <PressableScale
                onPress={onClose}
                scaleTo={0.97}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 14,
                  alignItems: 'center',
                  backgroundColor: '#F8F7FB',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#1D1D1F' }}>Cancel</Text>
              </PressableScale>
              <PressableScale
                onPress={() => onSave(draft)}
                scaleTo={0.97}
                haptic="success"
                style={{ flex: 2, borderRadius: 14, overflow: 'hidden' }}
              >
                <LinearGradient
                  colors={[colors.gradientFrom, colors.gradientTo]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ paddingVertical: 14, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Save changes</Text>
                </LinearGradient>
              </PressableScale>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function BulkPriceModal({
  visible,
  count,
  onClose,
  onApply,
}: {
  visible: boolean;
  count: number;
  onClose: () => void;
  onApply: (percent: number) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [pct, setPct] = useState('5');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(17,24,39,0.55)' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: '#fff',
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingTop: 8,
            paddingHorizontal: 20,
            paddingBottom: insets.bottom + 18,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: 44,
              height: 5,
              borderRadius: 3,
              backgroundColor: '#E5E7EB',
              marginBottom: 12,
            }}
          />
          <Text style={{ fontSize: 18, fontWeight: '900', color: '#1D1D1F' }}>Bulk price adjust</Text>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>
            Apply a % change to all {count} items. Use a negative value for discounts.
          </Text>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
            {['-10', '-5', '+5', '+10', '+15'].map((p) => (
              <PressableScale
                key={p}
                onPress={() => {
                  setPct(p.replace('+', ''));
                  void hapticLight();
                }}
                scaleTo={0.95}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 12,
                  alignItems: 'center',
                  backgroundColor: pct === p.replace('+', '') ? colors.primary : '#F8F7FB',
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '900',
                    color: pct === p.replace('+', '') ? '#fff' : '#1D1D1F',
                  }}
                >
                  {p}%
                </Text>
              </PressableScale>
            ))}
          </View>

          <View
            style={{
              marginTop: 16,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#F8F7FB',
              borderRadius: 14,
              paddingHorizontal: 14,
              height: 50,
            }}
          >
            <Text style={{ fontSize: 13, color: '#6B7280', fontWeight: '800', marginRight: 8 }}>
              Custom %
            </Text>
            <TextInput
              value={pct}
              onChangeText={setPct}
              keyboardType="numbers-and-punctuation"
              style={{ flex: 1, fontSize: 16, fontWeight: '800', color: '#1D1D1F' }}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <PressableScale
              onPress={onClose}
              scaleTo={0.97}
              style={{
                flex: 1,
                paddingVertical: 14,
                borderRadius: 14,
                alignItems: 'center',
                backgroundColor: '#F8F7FB',
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#1D1D1F' }}>Cancel</Text>
            </PressableScale>
            <PressableScale
              onPress={() => onApply(Number(pct) || 0)}
              scaleTo={0.97}
              haptic="success"
              style={{ flex: 2, borderRadius: 14, overflow: 'hidden' }}
            >
              <LinearGradient
                colors={[colors.gradientFrom, colors.gradientTo]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ paddingVertical: 14, alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Apply to all</Text>
              </LinearGradient>
            </PressableScale>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 0.3, marginBottom: 6 }}>
        {label.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}

function inputStyle() {
  return {
    backgroundColor: '#F8F7FB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#1D1D1F',
  };
}

function SvcRow({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 12,
        backgroundColor: '#F8F7FB',
      }}
    >
      <Text style={{ fontSize: 13, color: '#1D1D1F', fontWeight: '700' }}>{label}</Text>
      <Switch
        value={on}
        onValueChange={onChange}
        trackColor={{ false: '#E5E7EB', true: colors.primary }}
        thumbColor="#fff"
      />
    </View>
  );
}
