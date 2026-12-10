import Feather from '@expo/vector-icons/Feather';
import { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { ProductImage } from '@/api/types';
import { Image } from '@/components/ui/Image';
import { alpha, colors, layout, motion } from '@/src/theme';

const MAX_ZOOM = 4;
const DOUBLE_TAP_ZOOM = 2.5;
const MAX_GALLERY_HEIGHT = 480;
const TIMING = { duration: motion.duration.fast, easing: motion.easing };

interface ZoomableImageProps {
  uri: string;
  width: number;
  height: number;
  zoomed: boolean;
  onZoomChange: (zoomed: boolean) => void;
}

function ZoomableImage({ uri, width, height, zoomed, onZoomChange }: ZoomableImageProps) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  const reset = () => {
    'worklet';
    scale.value = withTiming(1, TIMING);
    savedScale.value = 1;
    translateX.value = withTiming(0, TIMING);
    translateY.value = withTiming(0, TIMING);
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.min(Math.max(savedScale.value * e.scale, 1), MAX_ZOOM);
    })
    .onEnd(() => {
      if (scale.value <= 1.01) {
        reset();
        runOnJS(onZoomChange)(false);
      } else {
        savedScale.value = scale.value;
        runOnJS(onZoomChange)(true);
      }
    });

  // Only active while zoomed in, so a one-finger swipe at 1x still pages the
  // gallery and scrolls the screen.
  const pan = Gesture.Pan()
    .enabled(zoomed)
    .onUpdate((e) => {
      translateX.value = savedTranslateX.value + e.translationX;
      translateY.value = savedTranslateY.value + e.translationY;
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1) {
        reset();
        runOnJS(onZoomChange)(false);
      } else {
        scale.value = withTiming(DOUBLE_TAP_ZOOM, TIMING);
        savedScale.value = DOUBLE_TAP_ZOOM;
        runOnJS(onZoomChange)(true);
      }
    });

  const composed = Gesture.Simultaneous(pinch, pan, doubleTap);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <View style={{ width, height, overflow: 'hidden', backgroundColor: colors.white }}>
      <GestureDetector gesture={composed}>
        <Animated.View style={[styles.fill, animatedStyle]}>
          <Image source={{ uri }} style={styles.fill} contentFit="contain" cachePolicy="memory-disk" priority="high" />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export interface ProductGalleryProps {
  images: ProductImage[];
  /** Space reserved above the image for a floating nav bar. */
  topInset?: number;
}

// Full-width, white-background gallery: swipe between images, pinch or
// double-tap to zoom, tappable page dots underneath.
export function ProductGallery({ images, topInset = 0 }: ProductGalleryProps) {
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const sorted = useMemo(
    () => [...images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder),
    [images]
  );

  const slideWidth = measuredWidth > 0 ? measuredWidth : Math.min(windowWidth, layout.contentMaxWidth);
  const slideHeight = Math.min(slideWidth, MAX_GALLERY_HEIGHT);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== measuredWidth) setMeasuredWidth(w);
  };

  const syncIndex = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (slideWidth <= 0 || sorted.length === 0) return;
    const next = Math.min(sorted.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / slideWidth)));
    if (next !== activeIndex) setActiveIndex(next);
  };

  const goToIndex = (index: number) => {
    const clamped = Math.min(sorted.length - 1, Math.max(0, index));
    setActiveIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * slideWidth, animated: true });
  };

  if (sorted.length === 0) {
    return (
      <View onLayout={onLayout} style={[styles.empty, { width: '100%', height: slideHeight + topInset, paddingTop: topInset }]}>
        <Feather name="image" size={48} color={colors.ink3} accessibilityElementsHidden importantForAccessibility="no" />
      </View>
    );
  }

  return (
    <View onLayout={onLayout} style={[styles.wrap, { paddingTop: topInset }]}>
      <View style={styles.stage}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          showsHorizontalScrollIndicator={false}
          onScroll={syncIndex}
          onMomentumScrollEnd={syncIndex}
          scrollEventThrottle={16}
        >
          {sorted.map((image) => (
            <ZoomableImage
              key={image.id}
              uri={image.imageUrl}
              width={slideWidth}
              height={slideHeight}
              zoomed={zoomed}
              onZoomChange={setZoomed}
            />
          ))}
        </ScrollView>

        {sorted.length > 1 && activeIndex > 0 && !zoomed && (
          <Pressable
            onPress={() => goToIndex(activeIndex - 1)}
            accessibilityRole="button"
            accessibilityLabel="Previous image"
            style={({ pressed }) => [styles.arrow, styles.arrowLeft, pressed && styles.arrowPressed]}
          >
            <Feather name="chevron-left" size={20} color={colors.ink} />
          </Pressable>
        )}
        {sorted.length > 1 && activeIndex < sorted.length - 1 && !zoomed && (
          <Pressable
            onPress={() => goToIndex(activeIndex + 1)}
            accessibilityRole="button"
            accessibilityLabel="Next image"
            style={({ pressed }) => [styles.arrow, styles.arrowRight, pressed && styles.arrowPressed]}
          >
            <Feather name="chevron-right" size={20} color={colors.ink} />
          </Pressable>
        )}
      </View>

      {sorted.length > 1 && (
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Image ${activeIndex + 1} of ${sorted.length}`}
          style={styles.dots}
        >
          {sorted.map((image, i) => (
            <Pressable
              key={image.id}
              onPress={() => goToIndex(i)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`View image ${i + 1} of ${sorted.length}`}
              style={styles.dotHit}
            >
              <View style={[styles.dot, i === activeIndex && styles.dotActive]} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  wrap: { backgroundColor: colors.white, paddingBottom: 12, gap: 12 },
  stage: { position: 'relative' },
  empty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: alpha(colors.white, 0.88),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  arrowLeft: { left: 12 },
  arrowRight: { right: 12 },
  arrowPressed: { opacity: 0.65 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, minHeight: 16 },
  dotHit: { paddingVertical: 4, paddingHorizontal: 2 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.line },
  dotActive: { width: 18, backgroundColor: colors.ink },
});
