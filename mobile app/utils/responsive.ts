/**
 * Responsive layout utilities for KrishiGuard React Native + Expo screens.
 * Supports narrow Android phones (320px–360px), standard phones (375px–430px),
 * large phones (480px), and tablets/foldables (600px–768px+).
 */

export type BreakpointTier = 'xs' | 'sm' | 'md' | 'lg' | 'tablet';

export interface ResponsiveMetrics {
  width: number;
  height: number;
  fontScale: number;
  tier: BreakpointTier;
  isNarrow: boolean;
  isCompact: boolean;
  isTablet: boolean;
  horizontalPadding: number;
  cardGap: number;
  contentMaxWidth: number;
  gridColumns: number;
  minTouchTarget: number;
}

export function getBreakpointTier(width: number): BreakpointTier {
  if (width < 360) return 'xs';
  if (width < 390) return 'sm';
  if (width < 480) return 'md';
  if (width < 600) return 'lg';
  return 'tablet';
}

export function getResponsiveMetrics(
  width: number,
  height: number,
  fontScale = 1
): ResponsiveMetrics {
  const safeW = Math.max(280, Math.round(width || 390));
  const safeH = Math.max(480, Math.round(height || 844));
  const tier = getBreakpointTier(safeW);
  const isNarrow = safeW < 360;
  const isCompact = safeW < 390;
  const isTablet = safeW >= 600;

  const horizontalPadding = isNarrow ? 12 : isTablet ? 24 : 16;
  const cardGap = isNarrow ? 10 : isTablet ? 16 : 12;
  const contentMaxWidth = isTablet ? Math.min(720, safeW - horizontalPadding * 2) : safeW;
  const gridColumns = safeW >= 680 ? 3 : safeW >= 340 ? 2 : 1;

  return {
    width: safeW,
    height: safeH,
    fontScale,
    tier,
    isNarrow,
    isCompact,
    isTablet,
    horizontalPadding,
    cardGap,
    contentMaxWidth,
    gridColumns,
    minTouchTarget: 48,
  };
}

export function computeCardColumnWidth(
  containerWidth: number,
  columns: number,
  gap: number
): number {
  const safeCols = Math.max(1, columns);
  const totalGap = gap * (safeCols - 1);
  return Math.max(120, Math.floor((containerWidth - totalGap) / safeCols));
}
