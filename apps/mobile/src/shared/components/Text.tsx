import React, { forwardRef } from 'react';
import {
  Platform,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';

/**
 * Primary typeface for Bookly mobile across BOTH iOS and Android:
 * - iOS: Bundled via BooklyMobile/Fonts/SF-Pro-Rounded-*.otf + Info.plist UIAppFonts
 * - Android: Registered in MainApplication.kt via ReactFontManager.addCustomFont("SF Pro Rounded", R.font.sf_pro_rounded)
 */
export const APP_FONT_FAMILY = 'SF Pro Rounded';

const TEXT_BASE: TextStyle = Platform.select<TextStyle>({
  android: {
    fontFamily: APP_FONT_FAMILY,
    includeFontPadding: false,
  },
  default: {
    fontFamily: APP_FONT_FAMILY,
  },
});

const SINGLE_LINE_INPUT_BASE: TextStyle = Platform.select<TextStyle>({
  android: {
    fontFamily: APP_FONT_FAMILY,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  default: {
    fontFamily: APP_FONT_FAMILY,
  },
});

const MULTILINE_INPUT_BASE: TextStyle = Platform.select<TextStyle>({
  android: {
    fontFamily: APP_FONT_FAMILY,
    includeFontPadding: false,
    textAlignVertical: 'top',
  },
  default: {
    fontFamily: APP_FONT_FAMILY,
  },
});

export const Text = forwardRef<React.ComponentRef<typeof RNText>, TextProps>(
  function Text({ style, ...rest }, ref): React.JSX.Element {
    return <RNText ref={ref} style={[TEXT_BASE, style]} {...rest} />;
  },
);

export const TextInput = forwardRef<
  React.ComponentRef<typeof RNTextInput>,
  TextInputProps
>(function TextInput({ style, multiline, ...rest }, ref): React.JSX.Element {
  const baseStyle = multiline ? MULTILINE_INPUT_BASE : SINGLE_LINE_INPUT_BASE;

  return (
    <RNTextInput
      ref={ref}
      multiline={multiline}
      style={[baseStyle, style]}
      {...rest}
    />
  );
});
