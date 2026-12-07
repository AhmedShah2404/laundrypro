import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';

import en from '@/locales/en.json';
import ar from '@/locales/ar.json';

export const APP_LANGUAGE_KEY = 'laundrypro.app.language';

const RTL_LANGUAGES = ['ar'];

export function isRTL(language: string): boolean {
  return RTL_LANGUAGES.includes(language.split('-')[0]);
}

/** Persists locale so it survives restart (otherwise we only followed device locale on cold start). */
export async function persistAppLanguage(lng: 'en' | 'ar') {
  try {
    await AsyncStorage.setItem(APP_LANGUAGE_KEY, lng);
  } catch {
    /* ignore */
  }
}

async function resolveInitialLanguage(): Promise<'en' | 'ar'> {
  const supportedLanguages = ['en', 'ar'];
  try {
    const stored = await AsyncStorage.getItem(APP_LANGUAGE_KEY);
    if (stored === 'en' || stored === 'ar') return stored;
  } catch {
    /* fall through */
  }

  const deviceLocale = Localization.getLocales()[0]?.languageCode ?? 'en';
  const languageCode = deviceLocale.split('-')[0];
  return supportedLanguages.includes(languageCode)
    ? (languageCode as 'en' | 'ar')
    : 'en';
}

export async function initI18n() {
  const resolvedLanguage = await resolveInitialLanguage();

  // Enable RTL for Arabic - requires app restart to take full effect on first run
  if (isRTL(resolvedLanguage)) {
    const { I18nManager } = require('react-native');
    if (!I18nManager.isRTL) {
      I18nManager.forceRTL(true);
      // RTL change requires app restart; will apply on next launch
    }
  }

  await i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      ar: { translation: ar },
    },
    lng: resolvedLanguage,
    fallbackLng: 'en',
    compatibilityJSON: 'v4',
    react: {
      useSuspense: false,
    },
    interpolation: {
      escapeValue: false,
    },
  });

  return i18n;
}

export default i18n;
