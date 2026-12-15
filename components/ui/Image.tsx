import Feather from '@expo/vector-icons/Feather';
import { Image as ExpoImage, type ImageProps, type ImageSource } from 'expo-image';
import { useEffect, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/src/theme';

export type { ImageSource } from 'expo-image';

export interface AppImageProps extends ImageProps {
  /** Optional bundled or secondary image shown when `source` is missing or fails to load. */
  fallbackSource?: ImageSource | null;
}

function hasValidSource(src: ImageProps['source'] | AppImageProps['fallbackSource']): src is ImageSource | number {
  return src != null && (typeof src !== 'object' || Object.keys(src).length > 0);
}

// Thin wrapper over expo-image with app-wide defaults:
//  - a fade-in transition for remote images, and instant rendering (`0ms`) for
//    bundled local assets (`typeof src === 'number'`) so local thumbnails never
//    flash white while fading in;
//  - automatic fallback to `fallbackSource` (if supplied) or a centered box
//    placeholder when the primary source is missing or fails to load.
export function Image({ transition, onError, source, fallbackSource, style, ...rest }: AppImageProps) {
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const hasPrimary = hasValidSource(source);
  const hasFallback = hasValidSource(fallbackSource);
  const sourceKey = JSON.stringify(source ?? null);
  const fallbackKey = JSON.stringify(fallbackSource ?? null);

  // Resets failure flags when the source changes so a recycled FlatList
  // row (same component instance, new `source` via recyclingKey) doesn't
  // keep showing a previous item's failure.
  useEffect(() => {
    setPrimaryFailed(false);
    setFallbackFailed(false);
  }, [sourceKey, fallbackKey]);

  const usePrimary = hasPrimary && !primaryFailed;
  const activeSource = usePrimary
    ? source
    : hasFallback && !fallbackFailed
      ? fallbackSource
      : null;

  if (!activeSource) {
    return (
      <View style={[{ alignItems: 'center', justifyContent: 'center' }, style as StyleProp<ViewStyle>]}>
        <Feather name="box" size={20} color={colors.muted} />
      </View>
    );
  }

  const effectiveTransition = transition ?? (typeof activeSource === 'number' ? 0 : 150);

  return (
    <ExpoImage
      source={activeSource}
      transition={effectiveTransition}
      onError={(event) => {
        if (usePrimary) {
          setPrimaryFailed(true);
        } else {
          setFallbackFailed(true);
        }
        onError?.(event);
      }}
      style={style}
      {...rest}
    />
  );
}
