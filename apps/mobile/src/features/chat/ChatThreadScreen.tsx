import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  useAnimatedKeyboard,
  useAnimatedStyle,
} from 'react-native-reanimated';
import {
  launchCamera,
  launchImageLibrary,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ChatMessageItem, ChatSenderRole } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { chatApi } from '../../shared/api/chatApi';
import { Alert } from '../../shared/components/AlertDialog';
import { AnimatedPressable } from '../../shared/components/AnimatedPrimitives';
import { Gallery, Send2 } from '../../shared/components/Icons';
import {
  type LightboxPhoto,
  PhotoLightboxModal,
} from '../../shared/components/PhotoLightboxModal';
import { Text, TextInput } from '../../shared/components/Text';
import {
  CardSkeletonList,
  ErrorBanner,
  ScreenHeader,
} from '../../shared/components/ui';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { HAIRLINE, radii, spacing } from '../../shared/theme/tokens';
import { resolveMediaUrl } from '../../shared/utils/media';
import {
  requestCameraPermission,
  requestPhotoLibraryPermission,
} from '../../shared/utils/permissions';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatThread'>;

const QUICK_REPLIES = [
  'Mình muốn tư vấn kiểu tóc phù hợp',
  'Hôm nay tiệm còn trống giờ nào ạ?',
  'Mình đến trễ khoảng 10 phút nhé!',
];

export function ChatThreadScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { conversationId, branchName, businessName } = route.params;
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const listRef = useRef<FlatList<ChatMessageItem>>(null);
  const [draft, setDraft] = useState('');
  const [lightboxPhotos, setLightboxPhotos] = useState<LightboxPhoto[]>([]);
  const [showLightbox, setShowLightbox] = useState(false);

  const keyboard = useAnimatedKeyboard({
    isStatusBarTranslucentAndroid: true,
    isNavigationBarTranslucentAndroid: true,
  });
  const baseBottomInset = Math.max(insets.bottom, 12);

  const dockAnimatedStyle = useAnimatedStyle(() => {
    const kbHeight = keyboard.height.value;
    return {
      paddingBottom: kbHeight > 0 ? kbHeight + 10 : baseBottomInset,
    };
  }, [baseBottomInset]);

  const threadQuery = useQuery({
    queryKey: ['chatMessages', conversationId],
    queryFn: () => chatApi.listMessages(conversationId),
    refetchInterval: 5_000,
  });

  const sendMutation = useMutation({
    mutationFn: (payload: { content?: string; imageDataUrl?: string }) =>
      chatApi.sendMessage(conversationId, payload),
    onSuccess: () => {
      setDraft('');
      void queryClient.invalidateQueries({
        queryKey: ['chatMessages', conversationId],
      });
      void queryClient.invalidateQueries({ queryKey: ['myConversations'] });
    },
    onError: (err) => {
      Alert.alert('Chưa thể gửi tin nhắn', err.message);
    },
  });

  const messages = threadQuery.data?.messages ?? [];
  const headerTitle =
    threadQuery.data?.conversation.branchName ?? branchName ?? 'Hội thoại';
  const headerSub =
    threadQuery.data?.conversation.businessName ?? businessName;

  useEffect(() => {
    if (messages.length > 0) {
      const timer = setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [messages.length]);

  const handleImagePicked = (response: ImagePickerResponse) => {
    if (response.didCancel || !response.assets?.[0]?.base64) return;
    const asset = response.assets[0];
    const mime =
      asset.type === 'image/png' || asset.type === 'image/webp'
        ? asset.type
        : 'image/jpeg';
    sendMutation.mutate({
      imageDataUrl: `data:${mime};base64,${asset.base64}`,
      ...(draft.trim() ? { content: draft.trim() } : {}),
    });
  };

  const handlePickPhoto = () => {
    if (sendMutation.isPending) return;
    const opts = {
      mediaType: 'photo' as const,
      includeBase64: true,
      maxWidth: 1024,
      maxHeight: 1024,
      quality: 0.8 as const,
      selectionLimit: 1,
    };
    Alert.alert('Gửi ảnh cho cửa hàng', 'Gửi ảnh mẫu tóc hoặc yêu cầu của bạn', [
      {
        text: 'Chọn từ thư viện',
        onPress: () => {
          void (async () => {
            const ok = await requestPhotoLibraryPermission();
            if (ok) void launchImageLibrary(opts, handleImagePicked);
          })();
        },
      },
      {
        text: 'Chụp ảnh mới',
        onPress: () => {
          void (async () => {
            const ok = await requestCameraPermission();
            if (ok) void launchCamera(opts, handleImagePicked);
          })();
        },
      },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  const handleSendText = (text?: string) => {
    const content = (text ?? draft).trim();
    if (!content || sendMutation.isPending) return;
    sendMutation.mutate({ content });
  };

  const renderMessage = ({ item }: { item: ChatMessageItem }) => {
    const isMe = item.senderRole === ChatSenderRole.CUSTOMER;
    const resolvedImg = resolveMediaUrl(item.imageUrl);
    const timeStr = new Date(item.createdAt).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <View
        style={[
          styles.bubbleRow,
          isMe ? styles.bubbleRowRight : styles.bubbleRowLeft,
        ]}
      >
        <View
          style={[
            styles.bubble,
            isMe
              ? { backgroundColor: colors.brand }
              : {
                  backgroundColor: colors.surface,
                  borderWidth: HAIRLINE,
                  borderColor: colors.borderSubtle,
                },
          ]}
        >
          {resolvedImg ? (
            <AnimatedPressable
              onPress={() => {
                setLightboxPhotos([
                  {
                    id: item.id,
                    url: resolvedImg,
                    caption: item.content ?? item.senderName,
                  },
                ]);
                setShowLightbox(true);
              }}
            >
              <Image
                source={{ uri: resolvedImg }}
                style={styles.chatImage}
                resizeMode="cover"
              />
            </AnimatedPressable>
          ) : null}
          {item.content ? (
            <Text
              style={[
                styles.bubbleText,
                { color: isMe ? colors.white : colors.textPrimary },
              ]}
            >
              {item.content}
            </Text>
          ) : null}
          <Text
            style={[
              styles.bubbleTime,
              {
                color: isMe ? 'rgba(255,255,255,0.75)' : colors.textMuted,
              },
            ]}
          >
            {timeStr}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title={headerTitle}
        subtitle={headerSub}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.flex}>
        {threadQuery.isLoading ? (
          <View style={styles.padded}>
            <CardSkeletonList count={3} />
          </View>
        ) : threadQuery.isError ? (
          <View style={styles.padded}>
            <ErrorBanner
              message={threadQuery.error.message}
              onRetry={() => {
                void threadQuery.refetch();
              }}
            />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.messagesList}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() =>
              listRef.current?.scrollToEnd({ animated: false })
            }
          />
        )}

        {/* Quick Reply Suggestions floating cleanly on chat canvas */}
        <View style={styles.quickRepliesWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.quickRepliesRow}
          >
            {QUICK_REPLIES.map((q) => (
              <AnimatedPressable
                key={q}
                style={[
                  styles.quickChip,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderSubtle,
                  },
                ]}
                onPress={() => handleSendText(q)}
                disabled={sendMutation.isPending}
              >
                <Text
                  style={[styles.quickChipText, { color: colors.textSecondary }]}
                >
                  {q}
                </Text>
              </AnimatedPressable>
            ))}
          </ScrollView>
        </View>

        {/* Seamless Unified Bottom Dock driven by native WindowInsets IME animation */}
        <Animated.View
          style={[
            styles.composerDock,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.borderSubtle,
            },
            dockAnimatedStyle,
          ]}
        >
          <View style={styles.composerRow}>
            <AnimatedPressable
              style={[
                styles.attachBtn,
                {
                  backgroundColor: isDark ? '#272320' : '#F4EFE8',
                },
              ]}
              onPress={handlePickPhoto}
              disabled={sendMutation.isPending}
              accessibilityRole="button"
              accessibilityLabel="Gửi ảnh mẫu tóc"
            >
              <Gallery size={20} color={colors.brand} variant="Bold" />
            </AnimatedPressable>

            <View
              style={[
                styles.composerInputShell,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <TextInput
                style={[styles.composerInput, { color: colors.textPrimary }]}
                value={draft}
                onChangeText={setDraft}
                placeholder="Nhập tin nhắn cho cửa hàng..."
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={1000}
                textAlignVertical="center"
              />
            </View>

            <AnimatedPressable
              style={[
                styles.sendBtn,
                {
                  backgroundColor:
                    draft.trim().length > 0
                      ? colors.brand
                      : colors.surfaceMuted,
                },
              ]}
              onPress={() => handleSendText()}
              disabled={draft.trim().length === 0 || sendMutation.isPending}
              accessibilityRole="button"
              accessibilityLabel="Gửi tin nhắn"
            >
              {sendMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Send2
                  size={18}
                  color={
                    draft.trim().length > 0 ? colors.white : colors.textMuted
                  }
                  variant="Bold"
                />
              )}
            </AnimatedPressable>
          </View>
        </Animated.View>
      </View>

      <PhotoLightboxModal
        visible={showLightbox}
        photos={lightboxPhotos}
        onClose={() => setShowLightbox(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  padded: { padding: spacing.md },
  messagesList: {
    padding: spacing.md,
    gap: 10,
    paddingBottom: 16,
  },
  bubbleRow: {
    flexDirection: 'row',
    width: '100%',
  },
  bubbleRowRight: {
    justifyContent: 'flex-end',
  },
  bubbleRowLeft: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 6,
  },
  chatImage: {
    width: 210,
    height: 160,
    borderRadius: 12,
  },
  bubbleText: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  bubbleTime: {
    fontSize: 10.5,
    alignSelf: 'flex-end',
    fontVariant: ['tabular-nums'],
  },
  quickRepliesWrap: {
    paddingTop: 6,
    paddingBottom: 10,
  },
  quickRepliesRow: {
    paddingHorizontal: spacing.md,
    gap: 8,
  },
  quickChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radii.full,
    borderWidth: HAIRLINE,
  },
  quickChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  composerDock: {
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    borderTopWidth: HAIRLINE,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  attachBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerInputShell: {
    flex: 1,
    minHeight: 42,
    maxHeight: 108,
    borderRadius: 21,
    borderWidth: 1,
    paddingHorizontal: 15,
    paddingVertical: Platform.OS === 'android' ? 4 : 9,
    justifyContent: 'center',
  },
  composerInput: {
    fontSize: 14.5,
    lineHeight: 20,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
