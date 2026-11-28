import React from 'react';
import {
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme/tokens';

interface CoverImageProps {
  uri: string;
  height: number;
  borderRadius?: number;
  scrimOpacity?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Editorial cover photo with a smooth hardware-rendered SVG linear gradient scrim
 * so overlaid glass badges and typography always keep high contrast.
 */
export function CoverImage({
  uri,
  height,
  borderRadius = 0,
  scrimOpacity = 0.78,
  style,
  children,
}: CoverImageProps): React.JSX.Element {
  return (
    <View
      style={[
        styles.container,
        { height, borderRadius },
        style,
      ]}
    >
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />
      <Svg
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="coverScrim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#141413" stopOpacity="0.18" />
            <Stop offset="48%" stopColor="#141413" stopOpacity="0.15" />
            <Stop
              offset="100%"
              stopColor="#141413"
              stopOpacity={String(scrimOpacity)}
            />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#coverScrim)" />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: colors.primary,
    position: 'relative',
  },
});
