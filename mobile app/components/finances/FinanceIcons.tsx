import React from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

export function BackArrowIcon({ size = 18, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M19 12H5M12 19l-7-7 7-7" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PlusIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 5v14M5 12h14" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

export function ChevronDownIcon({ size = 14, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 9l6 6 6-6" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ChevronRightIcon({ size = 16, color = '#7A8777' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 6l6 6-6 6" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function SearchIcon({ size = 17, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="7" stroke={color} strokeWidth={2} />
      <Path d="M20 20l-3.5-3.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function CalendarIcon({ size = 16, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4" width="18" height="17" rx="3" stroke={color} strokeWidth={2} />
      <Path d="M3 10h18M8 2v4M16 2v4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function ShareIcon({ size = 16, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="18" cy="5" r="3" stroke={color} strokeWidth={2} />
      <Circle cx="6" cy="12" r="3" stroke={color} strokeWidth={2} />
      <Circle cx="18" cy="19" r="3" stroke={color} strokeWidth={2} />
      <Path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function DownloadIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function OverviewTabIcon({ size = 18, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="3" width="8" height="8" rx="2" stroke={color} strokeWidth={2} />
      <Rect x="13" y="3" width="8" height="8" rx="2" stroke={color} strokeWidth={2} />
      <Rect x="3" y="13" width="8" height="8" rx="2" stroke={color} strokeWidth={2} />
      <Rect x="13" y="13" width="8" height="8" rx="2" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function TransactionsTabIcon({ size = 18, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 7h16M4 12h16M4 17h10" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function LabourTabIcon({ size = 18, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="9" cy="8" r="3.5" stroke={color} strokeWidth={2} />
      <Path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="17" cy="9" r="2.5" stroke={color} strokeWidth={1.8} />
      <Path d="M16.5 14.8c2.4.4 4.5 2 4.5 5.2" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function CropsTabIcon({ size = 18, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 21V9" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M12 13c-4.5 0-7-2.8-7-7 4.2 0 7 2.5 7 7zM12 11c4.5 0 7-2.8 7-7-4.2 0-7 2.5-7 7z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

export function ReportsTabIcon({ size = 18, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M14 3v5h5M9 13h6M9 17h4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function ReportDocIcon({ size = 26, color = '#2879C7' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z" fill={color} fillOpacity={0.14} stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M14 3v5h5M9 13h6M9 17h4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function CoinStackIcon({ size = 26, color = '#16803C' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="8" r="5" fill={color} fillOpacity={0.18} stroke={color} strokeWidth={2} />
      <Path d="M7 13.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5M7 17.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function WalletExpenseIcon({ size = 26, color = '#E87924' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="6" width="18" height="13" rx="3" fill={color} fillOpacity={0.16} stroke={color} strokeWidth={2} />
      <Path d="M15 12h6v3h-6a1.5 1.5 0 010-3z" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function GrowthTrendIcon({ size = 26, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 19h16M5 15l4-4 4 3 6-7" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M15 7h4v4" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PercentBadgeIcon({ size = 26, color = '#B87B00' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" fill={color} fillOpacity={0.14} stroke={color} strokeWidth={2} />
      <Path d="M9 15l6-6" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="9" cy="9" r="1.2" fill={color} />
      <Circle cx="15" cy="15" r="1.2" fill={color} />
    </Svg>
  );
}

export function ReceiptActionIcon({ size = 26, color = '#E87924' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" fill={color} fillOpacity={0.15} stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M9 8h6M9 12h6M9 16h3" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function SparkleAiIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z" fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

export function ChartOutlineIllustration({ size = 54, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Rect x="6" y="8" width="36" height="32" rx="6" fill="#EDF6E5" stroke="#CFE4BE" strokeWidth={1.5} />
      <Line x1="13" y1="33" x2="35" y2="33" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Rect x="15" y="23" width="4" height="10" rx="1.5" fill="#16803C" />
      <Rect x="22" y="18" width="4" height="15" rx="1.5" fill="#E87924" />
      <Rect x="29" y="14" width="4" height="19" rx="1.5" fill="#164521" />
    </Svg>
  );
}

export function CategoryVectorIcon({ category, size = 18 }: { category: string; size?: number }) {
  switch (category) {
    case 'harvest_sale':
      return <CoinStackIcon size={size} color="#16803C" />;
    case 'labour':
      return <LabourTabIcon size={size} color="#7955C7" />;
    case 'irrigation':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M12 3s6 6.8 6 11a6 6 0 11-12 0c0-4.2 6-11 6-11z" fill="#2879C7" fillOpacity={0.16} stroke="#2879C7" strokeWidth={2} />
        </Svg>
      );
    case 'seeds':
      return <CropsTabIcon size={size} color="#16803C" />;
    case 'fertilizer':
    case 'pesticide':
      return <ReceiptActionIcon size={size} color="#E87924" />;
    case 'equipment':
      return <GrowthTrendIcon size={size} color="#4E7D5B" />;
    default:
      return <ReceiptActionIcon size={size} color="#536052" />;
  }
}
