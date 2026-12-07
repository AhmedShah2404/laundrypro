import React, { useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import {
  Camera,
  CaretRight,
  Drop,
  ImageSquare,
  Leaf,
  MagnifyingGlass,
  Sparkle,
  WarningOctagon,
} from 'phosphor-react-native';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useOrdersState } from '@/context/ShoppingContext';
import { firebaseStainAnalyze } from '@/services/mlFunctions';
import { hasFirebaseConfig } from '@/services/firebase';
import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { Shimmer } from '@/components/ui/Shimmer';
import { FadeInUp } from '@/components/ui/FadeInUp';

const BRAND = '#240454';

const STAINS = [
  { id: 'oil', label: 'Oil / food', tip: 'Blot cold, never rub hot. solvent-free pre-spot → cool wash.', Icon: Drop },
  { id: 'wine', label: 'Wine / juice', tip: 'Salt lift on natural fibers; club soda flush; tagged “urgent” for silk.', Icon: Sparkle },
  { id: 'ink', label: 'Ink / dye', tip: 'Isolate layer, alcohol swab test patch, dry-clean lane if blend is viscose.', Icon: WarningOctagon },
  { id: 'sweat', label: 'Sweat / deodorant', tip: 'Enzyme soak 15m, low tumble; avoid high heat until stain clears QC.', Icon: Leaf },
] as const;

type VisionResult = {
  stainType: string;
  confidence: number;
  recommendedService: string;
  driverTip: string;
  source: 'gemini' | 'rules';
};

function stainEmoji(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('coffee') || n.includes('tea')) return '☕';
  if (n.includes('wine') || n.includes('red')) return '🍷';
  if (n.includes('oil') || n.includes('grease') || n.includes('food')) return '🍳';
  if (n.includes('ink') || n.includes('pen')) return '🖊️';
  if (n.includes('blood')) return '🩹';
  if (n.includes('sweat') || n.includes('deodorant')) return '💧';
  if (n.includes('mud') || n.includes('dirt')) return '🟤';
  return '✨';
}

async function fileUriToBase64(uri: string): Promise<{ base64: string; mime: string }> {
  const resp = await fetch(uri);
  const blob = await resp.blob();
  const lower = uri.toLowerCase();
  const mime = lower.endsWith('.png')
    ? 'image/png'
    : lower.endsWith('.webp')
      ? 'image/webp'
      : blob.type?.startsWith('image/')
        ? blob.type
        : 'image/jpeg';
  const b64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.onloadend = () => {
      const r = reader.result;
      if (typeof r !== 'string') {
        reject(new Error('unexpected read result'));
        return;
      }
      const i = r.indexOf(',');
      resolve(i >= 0 ? r.slice(i + 1) : r);
    };
    reader.readAsDataURL(blob);
  });
  return { base64: b64, mime };
}

function ConfidenceBar({ value }: { value: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = 0;
    w.value = withSpring(Math.max(0, Math.min(1, value)), { damping: 16, stiffness: 120 });
  }, [value, w]);

  const style = useAnimatedStyle(() => ({
    width: `${w.value * 100}%`,
  }));

  return (
    <View style={{ height: 8, borderRadius: 6, backgroundColor: 'rgba(36,4,84,0.08)', overflow: 'hidden' }}>
      <Animated.View
        style={[
          { height: '100%', borderRadius: 6, backgroundColor: BRAND },
          style,
        ]}
      />
    </View>
  );
}

export default function StainHelperScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { config } = useConfig();
  const { user } = useAuth();
  const { orders } = useOrdersState();
  const pilot = config.pilotModules.aiLabs;

  const [active, setActive] = useState<string>('oil');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const shutter = useSharedValue(1);

  const [mlLoading, setMlLoading] = useState(false);
  const [mlError, setMlError] = useState<string | null>(null);
  const [showVisionErrorChip, setShowVisionErrorChip] = useState(false);
  const [vision, setVision] = useState<VisionResult | null>(null);

  const shutterStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shutter.value }],
  }));

  const stain = STAINS.find((s) => s.id === active)!;

  const lastOpenOrder = useMemo(() => {
    return [...orders]
      .filter((o) => o.status !== 'cancelled' && o.status !== 'delivered')
      .sort((a, b) => b.createdAt - a.createdAt)[0];
  }, [orders]);

  const runCaptureAnim = () => {
    shutter.value = withSequence(withSpring(0.9, { damping: 14, stiffness: 220 }), withSpring(1, { damping: 12 }));
  };

  const pickImage = async (mode: 'camera' | 'library') => {
    void hapticLight();
    setMlError(null);
    setShowVisionErrorChip(false);
    setVision(null);
    if (mode === 'camera') {
      const cam = await ImagePicker.requestCameraPermissionsAsync();
      if (!cam.granted) {
        return;
      }
      const r = await ImagePicker.launchCameraAsync({ quality: 0.75, allowsEditing: false });
      if (!r.canceled && r.assets[0]?.uri) {
        setPhotoUri(r.assets[0].uri);
        runCaptureAnim();
        void hapticSuccess();
      }
    } else {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.75 });
      if (!r.canceled && r.assets[0]?.uri) {
        setPhotoUri(r.assets[0].uri);
        runCaptureAnim();
        void hapticSuccess();
      }
    }
  };

  const runVisionScan = async () => {
    if (!user) return;
    if (!photoUri) {
      void hapticMedium();
      setMlError('Take or attach a stain photo first.');
      return;
    }
    void hapticLight();
    setMlError(null);
    setShowVisionErrorChip(false);
    setVision(null);
    setMlLoading(true);
    try {
      const conv = await fileUriToBase64(photoUri);
      const r = await firebaseStainAnalyze({
        stainType: active,
        stainLabel: stain.label,
        imageBase64: conv.base64,
        imageMime: conv.mime,
      });
      if (!r || r.confidence == null || !r.stainType) {
        setShowVisionErrorChip(true);
        return;
      }
      setVision({
        stainType: r.stainType,
        confidence: typeof r.confidence === 'number' ? r.confidence : 0.5,
        recommendedService: r.recommendedService ?? 'Standard wash & press',
        driverTip: r.driverTip ?? '',
        source: r.source,
      });
      void hapticSuccess();
    } catch {
      setShowVisionErrorChip(true);
      setMlError('Something went wrong. Try again.');
    } finally {
      setMlLoading(false);
    }
  };

  const noteLine = vision
    ? `Stain scan: ${vision.stainType} (~${Math.round(vision.confidence * 100)}%) — ${vision.recommendedService}. Driver: ${vision.driverTip}`
    : '';

  const addNotes = () => {
    if (!vision) return;
    void hapticSuccess();
    const q = encodeURIComponent(noteLine.slice(0, 1200));
    router.push(`/(tabs)/cart?appendInstructions=${q}` as never);
  };

  if (!pilot) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FAFAFB', paddingTop: insets.top + 20, paddingHorizontal: 22 }}>
        <Text style={{ fontSize: 18, fontWeight: '900' }}>Stain assistant</Text>
        <Text style={{ marginTop: 8, color: '#6B7280' }}>Enable “AI vision & churn” in Admin › Pilot roadmap.</Text>
        <PressableScale onPress={() => dismissOrFallback(FALLBACK_HOME)} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary, fontWeight: '800' }}>Back</Text>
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
          paddingBottom: 22,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800' }}>AI LABS</Text>
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 4 }}>Stain scanner</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', marginTop: 8, fontSize: 13, lineHeight: 18 }}>
          Photo your stain — Gemini Vision classifies it and we prep a driver note for pickup.
        </Text>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: 140, gap: 14 }}>
        <Animated.View style={shutterStyle}>
          {photoUri ? (
            <Image
              source={{ uri: photoUri }}
              style={{ width: '100%', height: 200, borderRadius: 24, backgroundColor: '#E5E7EB' }}
              resizeMode="cover"
            />
          ) : (
            <View
              style={{
                height: 200,
                borderRadius: 24,
                borderWidth: 2,
                borderStyle: 'dashed',
                borderColor: 'rgba(36,4,84,0.25)',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#fff',
              }}
            >
              <Camera size={36} weight="fill" color={BRAND} />
              <Text style={{ marginTop: 10, fontWeight: '900', color: '#1D1D1F' }}>Stain photo</Text>
              <Text style={{ marginTop: 4, fontSize: 12, color: '#6B7280' }}>Natural light, fabric flat</Text>
            </View>
          )}
        </Animated.View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PressableScale
            onPress={() => pickImage('camera')}
            scaleTo={0.98}
            style={{
              flex: 1,
              borderRadius: 18,
              backgroundColor: BRAND,
              paddingVertical: 14,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Camera size={20} weight="fill" color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '900' }}>Camera</Text>
          </PressableScale>
          <PressableScale
            onPress={() => pickImage('library')}
            scaleTo={0.98}
            style={{
              flex: 1,
              borderRadius: 18,
              backgroundColor: '#fff',
              borderWidth: 1,
              borderColor: 'rgba(36,4,84,0.15)',
              paddingVertical: 14,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <ImageSquare size={20} weight="bold" color={BRAND} />
            <Text style={{ color: BRAND, fontWeight: '900' }}>Gallery</Text>
          </PressableScale>
        </View>

        <PressableScale
          onPress={runVisionScan}
          disabled={!user || mlLoading || !hasFirebaseConfig() || !photoUri}
          scaleTo={0.98}
          style={{
            borderRadius: 22,
            backgroundColor:
              user && hasFirebaseConfig() && photoUri ? BRAND : 'rgba(36,4,84,0.35)',
            paddingVertical: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <MagnifyingGlass size={22} weight="bold" color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 16 }}>Scan stain</Text>
        </PressableScale>

        {showVisionErrorChip ? (
          <View
            style={{
              alignSelf: 'flex-start',
              backgroundColor: '#FEE2E2',
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: '#FECACA',
            }}
          >
            <Text style={{ color: '#B91C1C', fontWeight: '800', fontSize: 12 }}>
              Couldn&apos;t identify — please retake
            </Text>
          </View>
        ) : null}

        {mlLoading ? (
          <GlassSurface tint="light" intensity={42} style={{ borderRadius: 28, padding: 18 }}>
            <Shimmer height={14} radius={10} />
            <View style={{ height: 10 }} />
            <Shimmer height={10} width="80%" radius={8} />
            <View style={{ height: 12 }} />
            <Shimmer height={8} radius={6} />
          </GlassSurface>
        ) : null}

        {vision && !mlLoading ? (
          <FadeInUp delay={0} enabled style={{ overflow: 'visible' }}>
            <GlassSurface tint="light" intensity={52} style={{ borderRadius: 28, padding: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 36 }}>{stainEmoji(vision.stainType)}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: BRAND }}>GEMINI · {vision.source}</Text>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: '#1D1D1F', marginTop: 4 }}>{vision.stainType}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#6B7280', marginTop: 2 }}>
                    {(vision.confidence * 100).toFixed(0)}% confidence
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 14 }}>
                <ConfidenceBar value={vision.confidence} />
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                <View
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 999,
                    backgroundColor: 'rgba(36,4,84,0.10)',
                  }}
                >
                  <Text style={{ fontWeight: '800', fontSize: 12, color: BRAND }}>{vision.recommendedService}</Text>
                </View>
              </View>

              <View
                style={{
                  marginTop: 14,
                  padding: 12,
                  borderRadius: 18,
                  backgroundColor: 'rgba(36,4,84,0.06)',
                  borderWidth: 1,
                  borderColor: 'rgba(36,4,84,0.08)',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '900', color: BRAND }}>DRIVER NOTE</Text>
                <Text style={{ marginTop: 6, color: '#374151', lineHeight: 20, fontWeight: '600', fontSize: 13 }}>
                  {vision.driverTip}
                </Text>
              </View>

              <PressableScale
                onPress={addNotes}
                scaleTo={0.98}
                style={{
                  marginTop: 16,
                  borderRadius: 16,
                  backgroundColor: colors.primary,
                  paddingVertical: 14,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '900' }}>Add to order notes</Text>
              </PressableScale>
            </GlassSurface>
          </FadeInUp>
        ) : null}

        {mlError ? <Text style={{ fontSize: 13, fontWeight: '700', color: '#DC2626' }}>{mlError}</Text> : null}

        <Text style={{ fontSize: 11, fontWeight: '800', color: '#9CA3AF', letterSpacing: 0.35 }}>OPTIONAL CATEGORY HINT</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {STAINS.map((s) => {
            const on = active === s.id;
            return (
              <PressableScale
                key={s.id}
                onPress={() => {
                  void hapticLight();
                  setActive(s.id);
                  setVision(null);
                  setMlError(null);
                  setShowVisionErrorChip(false);
                }}
                scaleTo={0.96}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 16,
                  backgroundColor: on ? colors.primary : '#fff',
                  borderWidth: 1,
                  borderColor: on ? colors.primary : 'rgba(0,0,0,0.06)',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <s.Icon size={16} weight="fill" color={on ? '#fff' : colors.primary} />
                <Text style={{ fontWeight: '800', fontSize: 12, color: on ? '#fff' : '#1D1D1F' }}>{s.label}</Text>
              </PressableScale>
            );
          })}
        </View>

        <View style={{ borderRadius: 22, padding: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)' }}>
          <Text style={{ fontWeight: '900', fontSize: 15, color: '#1D1D1F' }}>Quick care (reference)</Text>
          <Text style={{ marginTop: 10, color: '#4B5563', lineHeight: 20, fontWeight: '600' }}>{stain.tip}</Text>
        </View>

        <PressableScale
          onPress={() => {
            void hapticLight();
            router.push({ pathname: '/assistant', params: { seed: `Stain help: ${stain.label}` } });
          }}
          scaleTo={0.98}
          style={{
            borderRadius: 18,
            backgroundColor: colors.primary,
            paddingVertical: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Sparkle size={18} weight="fill" color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>Ask Loomi AI</Text>
          <CaretRight size={18} weight="bold" color="#fff" />
        </PressableScale>

        <PressableScale
          onPress={() => {
            void hapticLight();
            if (lastOpenOrder) {
              router.push({ pathname: '/order-chat', params: { orderId: lastOpenOrder.id } });
            } else {
              router.push('/(tabs)/orders');
            }
          }}
          scaleTo={0.98}
          style={{
            borderRadius: 18,
            paddingVertical: 14,
            backgroundColor: '#EEF2FF',
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#4338CA', fontWeight: '900' }}>
            {lastOpenOrder ? 'Ping shop chat on active order' : 'No active order — open inbox'}
          </Text>
        </PressableScale>

        {!user ? (
          <Text style={{ fontSize: 12, fontWeight: '600', color: '#6B7280', textAlign: 'center' }}>
            Sign in for cloud stain analysis.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}
