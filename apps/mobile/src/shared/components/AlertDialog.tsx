import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Danger,
  InfoCircle,
  TickCircle,
} from './Icons';
import { create } from 'zustand';
import { AnimatedPressable } from './AnimatedPrimitives';
import { Text } from './Text';
import { useTheme } from '../theme/ThemeProvider';
import { HAIRLINE, radii } from '../theme/tokens';

const SHEET_HIDDEN_OFFSET = 380;

export interface AppAlertButton {
  text?: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface AppAlertOptions {
  cancelable?: boolean;
  tone?: 'info' | 'success' | 'danger';
}

interface AlertPayload {
  title: string;
  message?: string;
  buttons: AppAlertButton[];
  cancelable: boolean;
  tone: 'info' | 'success' | 'danger';
}

interface AlertStoreState {
  current: AlertPayload | null;
  queue: AlertPayload[];
  show: (payload: AlertPayload) => void;
  dismiss: () => void;
}

const useAlertStore = create<AlertStoreState>((set) => ({
  current: null,
  queue: [],
  show: (payload) =>
    set((state) =>
      state.current
        ? { queue: [...state.queue, payload] }
        : { current: payload },
    ),
  dismiss: () =>
    set((state) => {
      const [next, ...rest] = state.queue;
      return {
        current: next ?? null,
        queue: rest,
      };
    }),
}));

function inferAlertTone(
  title: string,
  buttons: AppAlertButton[],
  explicit?: 'info' | 'success' | 'danger',
): 'info' | 'success' | 'danger' {
  if (explicit) return explicit;
  if (buttons.some((b) => b.style === 'destructive')) return 'danger';
  const lower = title.toLowerCase();
  if (
    lower.includes('thành công') ||
    lower.includes('đã lưu') ||
    lower.includes('đã thêm') ||
    lower.includes('đã gửi') ||
    lower.includes('success') ||
    lower.includes('đổi mã') ||
    lower.includes('ưu đãi 50')
  ) {
    return 'success';
  }
  if (
    lower.includes('lỗi') ||
    lower.includes('không thể') ||
    lower.includes('chưa thể') ||
    lower.includes('kín') ||
    lower.includes('hủy') ||
    lower.includes('error') ||
    lower.includes('failed') ||
    lower.includes('đã xóa')
  ) {
    return 'danger';
  }
  return 'info';
}

/**
 * Drop-in replacement for React Native's system `Alert.alert(...)`.
 * Renders Bookly's custom Bottom Sheet alert matching SF Pro Rounded,
 * Warm Linen / Warm Obsidian, and Reanimated spring physics on iOS & Android.
 */
export const Alert = {
  alert(
    title: string,
    message?: string,
    buttons?: AppAlertButton[],
    options?: AppAlertOptions,
  ): void {
    const resolvedButtons: AppAlertButton[] =
      buttons && buttons.length > 0 ? buttons : [{ text: 'OK' }];

    useAlertStore.getState().show({
      title,
      message,
      buttons: resolvedButtons,
      cancelable: options?.cancelable ?? true,
      tone: inferAlertTone(title, resolvedButtons, options?.tone),
    });
  },
};

export function AlertDialogHost(): React.JSX.Element | null {
  const current = useAlertStore((s) => s.current);
  const dismiss = useAlertStore((s) => s.dismiss);
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();

  const [rendered, setRendered] = useState<AlertPayload | null>(current);
  const backdropOpacity = useSharedValue(0);
  const translateY = useSharedValue(SHEET_HIDDEN_OFFSET);

  useEffect(() => {
    if (current) {
      setRendered(current);
      if (reducedMotion) {
        backdropOpacity.value = 1;
        translateY.value = 0;
      } else {
        backdropOpacity.value = withTiming(1, {
          duration: 210,
          easing: Easing.out(Easing.cubic),
        });
        translateY.value = withSpring(0, {
          damping: 26,
          stiffness: 320,
          mass: 0.88,
        });
      }
      return;
    }

    if (!rendered) return;

    if (reducedMotion) {
      backdropOpacity.value = 0;
      translateY.value = SHEET_HIDDEN_OFFSET;
      setRendered(null);
      return;
    }

    backdropOpacity.value = withTiming(0, {
      duration: 160,
      easing: Easing.in(Easing.cubic),
    });
    translateY.value = withTiming(SHEET_HIDDEN_OFFSET, {
      duration: 180,
      easing: Easing.in(Easing.cubic),
    });
    const timer = setTimeout(() => setRendered(null), 190);
    return () => clearTimeout(timer);
  }, [backdropOpacity, current, reducedMotion, rendered, translateY]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!rendered) {
    return null;
  }

  const handlePressButton = (btn: AppAlertButton) => {
    dismiss();
    if (btn.onPress) {
      setTimeout(() => btn.onPress?.(), 70);
    }
  };

  const handleBackdropDismiss = () => {
    if (!rendered.cancelable) return;
    const cancelBtn = rendered.buttons.find((b) => b.style === 'cancel');
    dismiss();
    if (cancelBtn?.onPress) {
      setTimeout(() => cancelBtn.onPress?.(), 70);
    }
  };

  const toneIconBg =
    rendered.tone === 'success'
      ? colors.successSurface
      : rendered.tone === 'danger'
        ? colors.dangerSurface
        : colors.brandSurface;

  const isSideBySide = rendered.buttons.length === 2;
  const isStackedSheet = rendered.buttons.length >= 3;

  return (
    <Modal
      visible={Boolean(rendered)}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleBackdropDismiss}
    >
      <View style={styles.root}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.overlay },
            backdropStyle,
          ]}
          pointerEvents="none"
        />
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleBackdropDismiss}
          accessibilityRole="button"
          accessibilityLabel="Đóng thông báo"
        />

        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderTopColor: isDark
                ? colors.border
                : 'rgba(22, 21, 20, 0.06)',
              paddingBottom: Math.max(insets.bottom, 16) + 8,
            },
            sheetStyle,
          ]}
        >
          <View
            style={[
              styles.handle,
              { backgroundColor: colors.borderStrong },
            ]}
          />

          <View style={styles.headerBlock}>
            <View style={[styles.iconHalo, { backgroundColor: toneIconBg }]}>
              {rendered.tone === 'success' ? (
                <TickCircle size={25} color={colors.success} variant="Bold" />
              ) : rendered.tone === 'danger' ? (
                <Danger size={25} color={colors.danger} variant="Bold" />
              ) : (
                <InfoCircle size={25} color={colors.brand} variant="Bold" />
              )}
            </View>

            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {rendered.title}
            </Text>

            {rendered.message ? (
              <Text style={[styles.message, { color: colors.textSecondary }]}>
                {rendered.message}
              </Text>
            ) : null}
          </View>

          <View
            style={[
              styles.actionsWrap,
              isSideBySide && styles.actionsRow,
              isStackedSheet && styles.actionsStacked,
            ]}
          >
            {rendered.buttons.map((btn, idx) => {
              const isCancel = btn.style === 'cancel';
              const isDestructive = btn.style === 'destructive';
              const isPrimarySingle = rendered.buttons.length === 1;
              const isPrimaryRight =
                isSideBySide &&
                !isCancel &&
                (idx === 1 || rendered.buttons[0]?.style === 'cancel');

              let bgColor: string = colors.surfaceMuted;
              let textColor: string = colors.textPrimary;

              if (isDestructive) {
                bgColor = isStackedSheet ? colors.dangerSurface : colors.danger;
                textColor = isStackedSheet ? colors.danger : colors.white;
              } else if (isPrimarySingle || isPrimaryRight) {
                bgColor = colors.brand;
                textColor = colors.white;
              } else if (isCancel && isStackedSheet) {
                bgColor = 'transparent';
                textColor = colors.textSecondary;
              }

              return (
                <AnimatedPressable
                  key={`${btn.text ?? 'btn'}-${idx}`}
                  scaleTo={0.975}
                  onPress={() => handlePressButton(btn)}
                  accessibilityRole="button"
                  accessibilityLabel={btn.text ?? 'OK'}
                  style={[
                    styles.actionBtn,
                    isSideBySide && styles.actionBtnFlex,
                    isCancel &&
                      isStackedSheet && {
                        borderTopWidth: HAIRLINE,
                        borderTopColor: colors.separator,
                        borderRadius: 0,
                        marginTop: 4,
                      },
                    { backgroundColor: bgColor },
                  ]}
                >
                  <Text
                    style={[
                      styles.actionText,
                      { color: textColor },
                      isCancel && styles.actionTextCancel,
                    ]}
                    numberOfLines={1}
                  >
                    {btn.text ?? 'OK'}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 18,
  },
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4.5,
    borderRadius: radii.full,
    marginBottom: 4,
  },
  headerBlock: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 6,
  },
  iconHalo: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 18.5,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  message: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
  },
  actionsWrap: {
    width: '100%',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionsStacked: {
    gap: 9,
  },
  actionBtn: {
    minHeight: 50,
    borderRadius: radii.full,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnFlex: {
    flex: 1,
  },
  actionText: {
    fontSize: 15,
    fontWeight: '700',
  },
  actionTextCancel: {
    fontWeight: '600',
  },
});
