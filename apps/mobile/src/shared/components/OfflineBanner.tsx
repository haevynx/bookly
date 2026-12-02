import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { WifiSquare } from 'iconsax-react-nativejs';
import { checkApiConnectivity } from '../api/httpClient';
import { useI18n } from '../i18n';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeProvider';
import { radii, spacing } from '../theme/tokens';

export function OfflineBanner(): React.JSX.Element | null {
  const isOffline = useAppStore((s) => s.isOffline);
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const [checking, setChecking] = useState(false);

  if (!isOffline) {
    return null;
  }

  const handleRetry = async () => {
    if (checking) return;
    setChecking(true);
    try {
      const online = await checkApiConnectivity();
      if (online) {
        void queryClient.invalidateQueries();
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { paddingTop: Math.max(insets.top, 8) + 4 }]}
    >
      <View
        style={[
          styles.banner,
          {
            backgroundColor: isDark ? '#2B1F1C' : '#1A1816',
            borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'transparent',
          },
        ]}
      >
        <View style={styles.left}>
          <WifiSquare size={18} color="#F59E0B" variant="Bulk" />
          <View style={styles.textWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {t.offline.title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {t.offline.subtitle}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            void handleRetry();
          }}
          disabled={checking}
          style={({ pressed }) => [
            styles.retryBtn,
            {
              backgroundColor: colors.brand,
              opacity: pressed || checking ? 0.8 : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t.common.retry}
        >
          {checking ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.retryText}>{t.common.retry}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    zIndex: 999,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.lg,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 6,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textWrap: {
    flex: 1,
    gap: 1,
  },
  title: {
    color: '#F5F2EE',
    fontSize: 13.5,
    fontWeight: '700',
  },
  subtitle: {
    color: '#C7C1B8',
    fontSize: 12,
  },
  retryBtn: {
    minHeight: 32,
    minWidth: 68,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
