import { Dimensions, PixelRatio } from 'react-native';

const { width } = Dimensions.get('window');
const guidelineBaseWidth = 411; // pixel a9 기준

export const scale = (size: number) =>
  PixelRatio.roundToNearestPixel(size * (width / guidelineBaseWidth));

/** moderateScale: 과하게 커지지 않도록 완만하게 보정 */
export const ms = (size: number, factor = 0.5) =>
  size + (scale(size) - size) * factor;
