import React from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Heart } from 'iconsax-react-nativejs';
import { AnimatedPressable } from './AnimatedPrimitives';
import { useTheme } from '../theme/ThemeProvider';

export function FavoriteHeartButton({
  favorited,
  onPress,
  tone = 'glass',
  size = 36,
  style,
}: {
  favorited: boolean;
  onPress: () => void;
  tone?: 'glass' | 'surface';
  size?: number;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const { colors } = useTheme();
  const bg =
    tone === 'glass'
      ? 'rgba(20, 19, 18, 0.44)'
      : colors.surfaceMuted;

  return (
    <AnimatedPressable
      onPress={onPress}
      style={[
        styles.button,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
        },
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={favorited ? 'Bỏ lưu tiệm yêu thích' : 'Lưu tiệm yêu thích'}
      accessibilityState={{ selected: favorited }}
    >
      <Heart
        size={Math.round(size * 0.5)}
        color={
          favorited
            ? '#EF4444'
            : tone === 'glass'
              ? '#FFFFFF'
              : colors.textSecondary
        }
        variant={favorited ? 'Bold' : 'Linear'}
      />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
