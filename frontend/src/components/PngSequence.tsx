import React from 'react';
import { StyleProp, ImageStyle } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Asset } from 'expo-asset';

export type PngSequenceProps = {
  frames: any[]; // array of static requires
  playing?: boolean; // start/stop animation
  fps?: number; // frames per second
  style?: StyleProp<ImageStyle>;
  contentFit?: 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
  placeholderIndex?: number; // which frame to use as placeholder
  transitionMs?: number; // image transition duration (ms)
  preloadCount?: number; // how many frames to preload on mount
  onError?: (e: any) => void;
};

export const PngSequence: React.FC<PngSequenceProps> = ({
  frames,
  playing = true,
  fps = 16,
  style,
  contentFit = 'contain',
  placeholderIndex = 0,
  transitionMs = 0,
  preloadCount = 24,
  onError,
}) => {
  const [frame, setFrame] = React.useState(0);
  const reqRef = React.useRef<number | null>(null);
  const startTsRef = React.useRef<number | null>(null);

  // Preload some frames to reduce initial stutter
  React.useEffect(() => {
    try {
      const subset = frames.slice(0, Math.max(0, Math.min(preloadCount, frames.length)));
      if (subset.length > 0) Asset.loadAsync(subset);
    } catch {}
  }, [frames, preloadCount]);

  // Play/stop loop via requestAnimationFrame
  React.useEffect(() => {
    const frameDuration = 1000 / Math.max(1, fps);
    if (!playing || frames.length === 0) {
      if (reqRef.current) cancelAnimationFrame(reqRef.current);
      reqRef.current = null;
      startTsRef.current = null;
      return;
    }
    // reset frame when starting
    setFrame(0);
    const loop = (ts: number) => {
      if (startTsRef.current == null) startTsRef.current = ts;
      const elapsed = ts - startTsRef.current;
      const idx = Math.floor(elapsed / frameDuration) % frames.length;
      setFrame((prev) => (prev !== idx ? idx : prev));
      reqRef.current = requestAnimationFrame(loop);
    };
    reqRef.current = requestAnimationFrame(loop);
    return () => {
      if (reqRef.current) cancelAnimationFrame(reqRef.current);
      reqRef.current = null;
      startTsRef.current = null;
    };
  }, [playing, fps, frames]);

  const source = frames.length > 0 ? frames[((frame % frames.length) + frames.length) % frames.length] : undefined;
  const placeholder = frames.length > 0 ? frames[((placeholderIndex % frames.length) + frames.length) % frames.length] : undefined;

  return (
    <ExpoImage
      source={source}
      style={style}
      contentFit={contentFit}
      transition={transitionMs}
      cachePolicy="memory-disk"
      placeholder={placeholder}
      onError={(e: any) => onError?.(e)}
    />
  );
};

export default PngSequence;
