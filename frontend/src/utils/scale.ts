import { Dimensions, PixelRatio } from 'react-native';

const { height } = Dimensions.get('window');
const guidelineBaseHeight = 915; // pixel a9 기준

export const scale = (size: number) =>
  PixelRatio.roundToNearestPixel(size * (height / guidelineBaseHeight));

/** moderateScale: 과하게 커지지 않도록 완만하게 보정 */
export const ms = (size: number, factor = 0.5) =>
  size + (scale(size) - size) * factor;
