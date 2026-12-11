import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  SectionList,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight2,
  CalendarEdit,
  CalendarTick,
  CloseCircle,
  Notification,
  NotificationBing,
} from '../../shared/components/Icons';
import { NotificationType, type NotificationItem } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { notificationsApi } from '../../shared/api/notificationsApi';
import { AnimatedPressable } from '../../shared/components/AnimatedPrimitives';
import {
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  LargeTitleHeader,
  ScreenHeader,
  SegmentedControl,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useAuthStore } from '../../shared/store/useAuthStore';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import {
  HAIRLINE,
  radii,
  shadows,
  spacing,
  TAB_BAR_BOTTOM_INSET,
} from '../../shared/theme/tokens';

type FilterScope = 'all' | 'unread';

interface NotificationSection {
  title: string;
  data: NotificationItem[];
}

function formatCompactTime(iso: string, lang: 'vi' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) return lang === 'vi' ? 'Vừa xong' : 'Now';
  if (diffMin < 60) return lang === 'vi' ? `${diffMin} phút` : `${diffMin}m`;

  const isSameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  if (isSameDay) return `${hh}:${mm}`;

  const dd = String(date.getDate()).padStart(2, '0');
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo}`;
}

function groupByRecency(
  items: NotificationItem[],
  labels: { today: string; yesterday: string; earlier: string },
): NotificationSection[] {
  const today: NotificationItem[] = [];
  const yesterday: NotificationItem[] = [];
  const earlier: NotificationItem[] = [];

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfYesterday = startOfToday - 86_400_000;

  for (const item of items) {
    const ts = new Date(item.createdAt).getTime();
    if (ts >= startOfToday) today.push(item);
    else if (ts >= startOfYesterday) yesterday.push(item);
    else earlier.push(item);
  }

  return [
    { title: labels.today, data: today },
    { title: labels.yesterday, data: yesterday },
    { title: labels.earlier, data: earlier },
  ].filter((section) => section.data.length > 0);
}

function getSemanticAvatar(
  type: NotificationType,
  unread: boolean,
  colors: AppColorPalette,
) {
  if (!unread) {
    return { bg: colors.surfaceMuted, fg: colors.textMuted };
  }
  switch (type) {
    case NotificationType.BOOKING_CANCELLED:
    case NotificationType.BOOKING_REJECTED:
      return { bg: colors.dangerSurface, fg: colors.danger };
    case NotificationType.BOOKING_CONFIRMED:
      return { bg: colors.successSurface, fg: colors.success };
    case NotificationType.BOOKING_RESCHEDULED:
      return { bg: colors.warningSurface, fg: colors.warning };
    default:
      return { bg: colors.brandSurface, fg: colors.brand };
  }
}

function renderNotifIcon(type: NotificationType, color: string) {
  switch (type) {
    case NotificationType.BOOKING_CANCELLED:
    case NotificationType.BOOKING_REJECTED:
      return <CloseCircle size={18} color={color} variant="Bold" />;
    case NotificationType.BOOKING_CONFIRMED:
      return <CalendarTick size={18} color={color} variant="Bold" />;
    case NotificationType.BOOKING_RESCHEDULED:
      return <CalendarEdit size={18} color={color} variant="Bold" />;
    default:
      return <NotificationBing size={18} color={color} variant="Bold" />;
  }
}

export function NotificationsScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute();
  const isRootTab = route.name === 'NotificationsTab';
  const { colors } = useTheme();
  const { language, t } = useI18n();

  const authStatus = useAuthStore((s) => s.status);
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<FilterScope>('all');

  const filterOptions: Array<{ key: FilterScope; label: string }> = [
    { key: 'all', label: t.notifications.all },
    { key: 'unread', label: t.notifications.unread },
  ];

  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list({ page: 1, limit: 30 }),
    enabled: authStatus === 'authenticated',
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const unreadCount = query.data?.meta.unreadCount ?? 0;

  const sections = useMemo(() => {
    const raw = query.data?.data ?? [];
    const filtered =
      scope === 'unread' ? raw.filter((item) => !item.readAt) : raw;
    return groupByRecency(filtered, {
      today: t.notifications.today,
      yesterday: t.notifications.yesterday,
      earlier: t.notifications.earlier,
    });
  }, [
    query.data?.data,
    scope,
    t.notifications.earlier,
    t.notifications.today,
    t.notifications.yesterday,
  ]);

  const handlePressNotification = (item: NotificationItem) => {
    if (!item.readAt) {
      markReadMutation.mutate(item.id);
    }
    const bookingId = item.data?.bookingId;
    if (typeof bookingId === 'string') {
      navigation.navigate('BookingDetail', { bookingId });
    }
  };

  const renderItem = ({
    item,
    index,
    section,
  }: {
    item: NotificationItem;
    index: number;
    section: NotificationSection;
  }) => {
    const unread = !item.readAt;
    const isFirst = index === 0;
    const isLast = index === section.data.length - 1;
    const avatar = getSemanticAvatar(item.type, unread, colors);
    const hasBooking = typeof item.data?.bookingId === 'string';

    return (
      <AnimatedPressable
        scaleTo={0.99}
        onPress={() => handlePressNotification(item)}
        accessibilityRole="button"
        accessibilityLabel={`${unread ? `${t.notifications.unread}: ` : ''}${item.title}`}
      >
        <View
          style={[
            styles.rowShell,
            { backgroundColor: colors.surface },
            isFirst && styles.rowFirst,
            isLast && styles.rowLast,
          ]}
        >
          <View style={styles.rowInner}>
            <View style={styles.dotGutter}>
              <View
                style={[
                  styles.unreadDot,
                  { backgroundColor: colors.brand },
                  !unread && styles.unreadDotHidden,
                ]}
              />
            </View>

            <View style={[styles.iconCircle, { backgroundColor: avatar.bg }]}>
              {renderNotifIcon(item.type, avatar.fg)}
            </View>

            <View style={styles.contentCol}>
              <View style={styles.topLine}>
                <Text
                  style={[
                    styles.title,
                    { color: unread ? colors.textPrimary : colors.textSecondary },
                    !unread && styles.titleRead,
                  ]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                <View style={styles.timeChevron}>
                  <Text
                    style={[
                      styles.time,
                      {
                        color: unread ? colors.textSecondary : colors.textMuted,
                      },
                    ]}
                  >
                    {formatCompactTime(item.createdAt, language)}
                  </Text>
                  {hasBooking ? (
                    <ArrowRight2
                      size={13}
                      color={colors.textMuted}
                      variant="Linear"
                    />
                  ) : null}
                </View>
              </View>

              <Text
                style={[
                  styles.body,
                  { color: unread ? colors.textSecondary : colors.textMuted },
                ]}
                numberOfLines={2}
              >
                {item.body}
              </Text>
            </View>
          </View>

          {!isLast ? (
            <View
              style={[
                styles.insetDivider,
                { backgroundColor: colors.separator },
              ]}
            />
          ) : null}
        </View>
      </AnimatedPressable>
    );
  };

  const subtitle =
    authStatus !== 'authenticated'
      ? t.notifications.guestSub
      : unreadCount > 0
        ? t.notifications.unreadCount(unreadCount)
        : t.notifications.allReadSub;

  const readAllSlot =
    unreadCount > 0 ? (
      <AnimatedPressable
        onPress={() => markAllMutation.mutate()}
        disabled={markAllMutation.isPending}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={t.notifications.markAllRead}
      >
        <Text style={[styles.readAllText, { color: colors.brand }]}>
          {t.notifications.markAllRead}
        </Text>
      </AnimatedPressable>
    ) : null;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      {isRootTab ? (
        <LargeTitleHeader
          title={t.notifications.title}
          subtitle={subtitle}
          rightSlot={readAllSlot}
        />
      ) : (
        <ScreenHeader
          title={t.notifications.title}
          subtitle={subtitle}
          onBack={() => navigation.goBack()}
          rightSlot={readAllSlot}
        />
      )}

      {authStatus !== 'authenticated' ? (
        <View style={styles.padded}>
          <Card>
            <EmptyState
              icon={
                <Notification size={26} color={colors.brand} variant="Bulk" />
              }
              title={t.notifications.guestTitle}
              description={t.notifications.guestDesc}
              actionLabel={t.appointments.loginNow}
              onAction={() => navigation.navigate('Login')}
            />
          </Card>
        </View>
      ) : (
        <>
          <View style={styles.segmentWrap}>
            <SegmentedControl
              options={filterOptions}
              value={scope}
              onChange={setScope}
            />
          </View>

          {query.isLoading ? (
            <CardSkeletonList count={4} />
          ) : query.isError ? (
            <View style={styles.padded}>
              <ErrorBanner
                message={query.error.message}
                onRetry={() => {
                  void query.refetch();
                }}
              />
            </View>
          ) : (
            <SectionList
              sections={sections}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              renderSectionHeader={({ section }) => (
                <Text
                  style={[
                    styles.sectionHeader,
                    { color: colors.textSecondary },
                  ]}
                >
                  {section.title}
                </Text>
              )}
              stickySectionHeadersEnabled={false}
              contentContainerStyle={[
                styles.listContent,
                isRootTab && { paddingBottom: TAB_BAR_BOTTOM_INSET },
              ]}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  tintColor={colors.brand}
                  refreshing={query.isRefetching}
                  onRefresh={() => {
                    void query.refetch();
                  }}
                />
              }
              ListEmptyComponent={
                <EmptyState
                  icon={
                    <Notification
                      size={26}
                      color={colors.brand}
                      variant="Bulk"
                    />
                  }
                  title={
                    scope === 'unread'
                      ? t.notifications.emptyUnreadTitle
                      : t.notifications.emptyAllTitle
                  }
                  description={
                    scope === 'unread'
                      ? t.notifications.emptyUnreadDesc
                      : t.notifications.emptyAllDesc
                  }
                />
              }
            />
          )}
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  padded: { padding: spacing.md },
  segmentWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 6,
    paddingTop: 10,
    paddingBottom: 8,
  },
  rowShell: {},
  rowFirst: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    ...shadows.card,
  },
  rowLast: {
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    marginBottom: 8,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: 10,
    paddingRight: 16,
    paddingVertical: 14,
  },
  dotGutter: {
    width: 16,
    alignItems: 'center',
    paddingTop: 16,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
  },
  unreadDotHidden: {
    opacity: 0,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 1,
  },
  contentCol: {
    flex: 1,
    gap: 3,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  titleRead: {
    fontWeight: '500',
  },
  timeChevron: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  time: {
    fontSize: 12.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  body: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  insetDivider: {
    height: HAIRLINE,
    marginLeft: 76,
  },
  readAllText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
