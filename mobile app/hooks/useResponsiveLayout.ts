import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { getResponsiveMetrics, type ResponsiveMetrics } from '../utils/responsive';

export function useResponsiveLayout(): ResponsiveMetrics {
  const { width, height, fontScale } = useWindowDimensions();
  return useMemo(
    () => getResponsiveMetrics(width, height, fontScale),
    [width, height, fontScale]
  );
}
