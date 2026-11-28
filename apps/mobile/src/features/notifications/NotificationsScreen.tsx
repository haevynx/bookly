import React from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarTick,
  Clock,
  CloseCircle,
  Notification,
  NotificationBing,
  TickCircle,
} from 'iconsax-react-nativejs';
import { NotificationType, type NotificationItem } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { notificationsApi } from '../../shared/api/notificationsApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import {
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  LargeTitleHeader,
  ScreenHeader,
} from '../../shared/components/ui';
import { useAuthStore } from '../../shared/store/useAuthStore';
import {
  colors,
  radii,
  spacing,
  TAB_BAR_BOTTOM_INSET,
} from '../../shared/theme/tokens';
import { formatIsoDateTime } from '../../shared/utils/format';

function renderNotifIcon(type: NotificationType) {
  switch (type) {
    case NotificationType.BOOKING_CANCELLED:
    case NotificationType.BOOKING_REJECTED:
      return <CloseCircle size={20} color={colors.danger} variant="Bulk" />;
    case NotificationType.BOOKING_CONFIRMED:
      return <CalendarTick size={20} color={colors.success} variant="Bulk" />;
    default:
      return <NotificationBing size={20} color={colors.brand} variant="Bulk" />;
  }
}

export function NotificationsScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute();
  const isRootTab = route.name === 'NotificationsTab';

  const authStatus = useAuthStore((s) => s.status);
  const queryClient = useQueryClient();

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
  }: {
    item: NotificationItem;
    index: number;
  }) => {
    const unread = !item.readAt;
    return (
      <FadeInView delay={Math.min(index * 35, 160)}>
        <AnimatedPressable onPress={() => handlePressNotification(item)}>
          <Card selected={unread} style={styles.card}>
            <View style={styles.row}>
              <View style={[styles.iconBox, unread && styles.iconBoxUnread]}>
                {renderNotifIcon(item.type)}
              </View>
              <View style={styles.textCol}>
                <View style={styles.titleRow}>
                  <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                  </Text>
                  {unread ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={styles.body}>{item.body}</Text>
                <View style={styles.timeRow}>
                  <Clock size={12} color={colors.textMuted} variant="Linear" />
                  <Text style={styles.time}>
                    {formatIsoDateTime(item.createdAt)}
                  </Text>
                </View>
              </View>
            </View>
          </Card>
        </AnimatedPressable>
      </FadeInView>
    );
  };

  const subtitle =
    authStatus !== 'authenticated'
      ? 'Cập nhật lịch hẹn và trạng thái từ cửa hàng'
      : unreadCount > 0
        ? `${unreadCount} thông báo chưa đọc`
        : 'Bạn đã xem tất cả thông báo';

  const readAllSlot =
    unreadCount > 0 ? (
      <AnimatedPressable
        onPress={() => markAllMutation.mutate()}
        style={styles.readAllBtn}
        accessibilityRole="button"
        accessibilityLabel="Đọc tất cả"
      >
        <TickCircle size={15} color={colors.brand} variant="Bold" />
        <Text style={styles.readAllText}>Đọc hết</Text>
      </AnimatedPressable>
    ) : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {isRootTab ? (
        <LargeTitleHeader
          title="Thông báo"
          subtitle={subtitle}
          rightSlot={readAllSlot}
        />
      ) : (
        <ScreenHeader
          title="Thông báo"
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
              title="Đăng nhập để xem thông báo"
              description="Nhận cập nhật ngay khi cửa hàng xác nhận hoặc thay đổi lịch hẹn."
              actionLabel="Đăng nhập ngay"
              onAction={() => navigation.navigate('Login')}
            />
          </Card>
        </View>
      ) : query.isLoading ? (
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
        <FlatList
          data={query.data?.data ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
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
                <Notification size={26} color={colors.brand} variant="Bulk" />
              }
              title="Chưa có thông báo nào"
              description="Các cập nhật đặt lịch, xác nhận và hủy lịch sẽ xuất hiện tại đây."
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  padded: { padding: spacing.md },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    gap: 10,
    paddingBottom: spacing.xl,
  },
  card: { padding: 14 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxUnread: {
    backgroundColor: colors.surface,
  },
  textCol: { flex: 1, gap: 4 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  body: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 19 },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  time: { fontSize: 12, color: colors.textMuted },
  readAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.brandSurface,
  },
  readAllText: { fontSize: 13, fontWeight: '600', color: colors.brand },
});
