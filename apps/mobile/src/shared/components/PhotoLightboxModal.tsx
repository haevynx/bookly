import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from './Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CloseCircle } from 'iconsax-react-nativejs';
import { radii, spacing } from '../theme/tokens';

export interface LightboxPhoto {
  id: string;
  url: string;
  caption?: string | null;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export function PhotoLightboxModal({
  visible,
  photos,
  initialIndex = 0,
  title,
  onClose,
}: {
  visible: boolean;
  photos: LightboxPhoto[];
  initialIndex?: number;
  title?: string;
  onClose: () => void;
}): React.JSX.Element {
  const listRef = useRef<FlatList<LightboxPhoto>>(null);
  const [activeIndex, setActiveIndex] = useState(initialIndex);

  useEffect(() => {
    if (visible) {
      const safeIndex = Math.max(0, Math.min(initialIndex, photos.length - 1));
      setActiveIndex(safeIndex);
      setTimeout(() => {
        listRef.current?.scrollToIndex({ index: safeIndex, animated: false });
      }, 0);
    }
  }, [initialIndex, photos.length, visible]);

  const currentPhoto = photos[activeIndex];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.topBar} edges={['top']}>
          <View style={styles.topLeft}>
            {title ? (
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
            ) : null}
            {photos.length > 1 ? (
              <Text style={styles.counter}>
                {activeIndex + 1} / {photos.length}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={({ pressed }) => [
              styles.closeBtn,
              { opacity: pressed ? 0.7 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Đóng ảnh"
          >
            <CloseCircle size={28} color="#FFFFFF" variant="Bulk" />
          </Pressable>
        </SafeAreaView>

        <FlatList
          ref={listRef}
          data={photos}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_data, index) => ({
            length: SCREEN_WIDTH,
            offset: SCREEN_WIDTH * index,
            index,
          })}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(
              e.nativeEvent.contentOffset.x / SCREEN_WIDTH,
            );
            setActiveIndex(Math.max(0, Math.min(idx, photos.length - 1)));
          }}
          renderItem={({ item }) => (
            <View style={styles.slide}>
              <Image
                source={{ uri: item.url }}
                style={styles.image}
                resizeMode="contain"
              />
            </View>
          )}
        />

        <SafeAreaView style={styles.bottomBar} edges={['bottom']}>
          {currentPhoto?.caption ? (
            <View style={styles.captionPill}>
              <Text style={styles.captionText}>{currentPhoto.caption}</Text>
            </View>
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 9, 8, 0.96)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: 8,
    paddingBottom: 12,
    zIndex: 10,
  },
  topLeft: {
    flex: 1,
    gap: 2,
    paddingRight: 12,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  counter: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  image: {
    width: SCREEN_WIDTH - spacing.md,
    height: SCREEN_HEIGHT * 0.68,
    borderRadius: radii.lg,
  },
  bottomBar: {
    minHeight: 68,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.lg,
    maxWidth: SCREEN_WIDTH - 40,
  },
  captionText: {
    color: '#F5F3EF',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
