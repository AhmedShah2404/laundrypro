import React, { type ErrorInfo, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { logEvent } from '@/lib/logger';
import i18n from '@/services/i18n';

type Props = { children: ReactNode };

type State = { hasError: boolean };

/**
 * Last-resort UI when a screen throws. Prevents a blank white screen in production builds.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    logEvent('error', 'react.errorBoundary', {
      message: error.message,
      data: { componentStack: info.componentStack?.slice(0, 500) },
    });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <SafeAreaView
          edges={['top', 'bottom']}
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            backgroundColor: '#FAFAFB',
          }}
        >
          <Text
            accessibilityRole="alert"
            style={{ fontSize: 18, fontWeight: '800', color: '#1D1D1F', textAlign: 'center' }}
          >
            {i18n.t('errorBoundary.title', { defaultValue: 'Something went wrong' })}
          </Text>
          <Text style={{ marginTop: 10, fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 }}>
            {i18n.t('errorBoundary.body', {
              defaultValue:
                'The app hit an unexpected error. Restart the app, or go back and try again.',
            })}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={i18n.t('errorBoundary.tryAgain', { defaultValue: 'Try again' })}
            onPress={() => this.setState({ hasError: false })}
            style={{
              marginTop: 22,
              paddingHorizontal: 20,
              paddingVertical: 12,
              borderRadius: 14,
              backgroundColor: '#240454',
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '800' }}>
              {i18n.t('errorBoundary.tryAgain', { defaultValue: 'Try again' })}
            </Text>
          </Pressable>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}
