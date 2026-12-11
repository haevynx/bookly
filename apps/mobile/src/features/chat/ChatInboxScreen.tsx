import React from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import type { ConversationItem } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { chatApi } from '../../shared/api/chatApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { ArrowRight2, MessageText, Shop } from '../../shared/components/Icons';
import { Text } from '../../shared/components/Text';
import {
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  ScreenHeader,
} from '../../shared/components/ui';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { HAIRLINE, radii, spacing } from '../../shared/theme/tokens';
import { resolveMediaUrl } from '../../shared/utils/media';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatInbox'>;

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60_000),
  );
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 24) return `${hours} giờ`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

export function ChatInboxScreen({ navigation }: Props): React.JSX.Element {
  const { colors } = useTheme();

  const query = useQuery({
    queryKey: ['myConversations'],
    queryFn: () => chatApi.listMyConversations(),
    refetchInterval: 15_000,
  });

  const renderItem = ({
    item,
    index,
  }: {
    item: ConversationItem;
    index: number;
  }) => {
    const cover = resolveMediaUrl(item.branchCoverUrl);
    return (
      <FadeInView delay={Math.min(index * 40, 140)}>
        <AnimatedPressable
          onPress={() =>
            navigation.navigate('ChatThread', {
              conversationId: item.id,
              branchName: item.branchName,
              businessName: item.businessName,
            })
          }
          accessibilityRole="button"
          accessibilityLabel={`Mở hội thoại với ${item.branchName}`}
        >
          <Card style={styles.rowCard}>
            <View style={styles.rowInner}>
              {cover ? (
                <Image source={{ uri: cover }} style={styles.thumb} />
              ) : (
                <View
                  style={[
                    styles.thumbFallback,
                    { backgroundColor: colors.brandSurface },
                  ]}
                >
                  <Shop size={20} color={colors.brand} variant="Bold" />
                </View>
              )}

              <View style={styles.metaCol}>
                <View style={styles.topLine}>
                  <Text
                    style={[styles.branchName, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {item.branchName}
                  </Text>
                  <Text style={[styles.timeText, { color: colors.textMuted }]}>
                    {formatRelativeTime(item.lastMessageAt)}
                  </Text>
                </View>
                <Text
                  style={[styles.businessSub, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {item.businessName} · {item.branchDistrict}
                </Text>
                <View style={styles.previewRow}>
                  <Text
                    style={[
                      styles.previewText,
                      {
                        color:
                          item.unreadCount > 0
                            ? colors.textPrimary
                            : colors.textSecondary,
                        fontWeight: item.unreadCount > 0 ? '600' : '400',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {item.lastMessageText ?? 'Bắt đầu cuộc trò chuyện...'}
                  </Text>
                  {item.unreadCount > 0 ? (
                    <View
                      style={[
                        styles.unreadPill,
                        { backgroundColor: colors.brand },
                      ]}
                    >
                      <Text style={styles.unreadText}>
                        {item.unreadCount > 9 ? '9+' : item.unreadCount}
                      </Text>
                    </View>
                  ) : (
                    <ArrowRight2
                      size={15}
                      color={colors.textMuted}
                      variant="Linear"
                    />
                  )}
                </View>
              </View>
            </View>
          </Card>
        </AnimatedPressable>
      </FadeInView>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title="Tin nhắn cửa hàng"
        subtitle="Tư vấn kiểu tóc, gửi ảnh mẫu & hỗ trợ lịch hẹn"
        onBack={() => navigation.goBack()}
      />

      {query.isLoading ? (
        <View style={styles.padded}>
          <CardSkeletonList count={3} />
        </View>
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
          data={query.data?.conversations ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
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
            <View style={styles.emptyWrap}>
              <EmptyState
                icon={
                  <MessageText size={28} color={colors.brand} variant="Bulk" />
                }
                title="Chưa có cuộc trò chuyện nào"
                description="Vào trang chi tiết chi nhánh hoặc chi tiết lịch hẹn rồi chạm 'Nhắn tin' để trao đổi trực tiếp với cửa hàng."
              />
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  padded: { padding: spacing.md },
  listContent: {
    padding: spacing.md,
    gap: 12,
    paddingBottom: spacing.xl,
  },
  rowCard: {
    padding: 13,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },
  thumbFallback: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaCol: {
    flex: 1,
    gap: 3,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  branchName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  timeText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  businessSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  previewText: {
    flex: 1,
    fontSize: 13,
  },
  unreadPill: {
    minWidth: 20,
    height: 20,
    borderRadius: radii.full,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: HAIRLINE,
    borderColor: 'transparent',
  },
  unreadText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyWrap: {
    paddingTop: 40,
  },
});
