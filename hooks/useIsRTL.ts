import { useTranslation } from 'react-i18next';

/**
 * Returns true when current language is RTL (e.g. Arabic).
 * Use for layout decisions like flexDirection.
 */
export function useIsRTL(): boolean {
  const { i18n } = useTranslation();
  return i18n.language?.startsWith('ar') ?? false;
}
