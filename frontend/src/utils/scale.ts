import { Dimensions, PixelRatio } from 'react-native';

const { height } = Dimensions.get('window');
const guidelineBaseHeight = 1000; // 전반적 세로 스케일 축소를 위해 기준 상향

export const scale = (size: number) =>
  PixelRatio.roundToNearestPixel(size * (height / guidelineBaseHeight));

/** moderateScale: 과하게 커지지 않도록 완만하게 보정 */
export const ms = (size: number, factor = 0.4) =>
  size + (scale(size) - size) * factor;
