import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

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

export function SearchIcon({ size = 17, color = '#536052' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="7" stroke={color} strokeWidth={2} />
      <Path d="M20 20l-3.5-3.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function OverviewIcon({ size = 18, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="3" width="8" height="8" rx="2" stroke={color} strokeWidth={2} />
      <Rect x="13" y="3" width="8" height="8" rx="2" stroke={color} strokeWidth={2} />
      <Rect x="3" y="13" width="8" height="8" rx="2" stroke={color} strokeWidth={2} />
      <Rect x="13" y="13" width="8" height="8" rx="2" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function BoxIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M3 8l9 5 9-5M12 13v8" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

export function HarvestCrateIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 21V11" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M12 14c-4.5 0-7-2.6-7-6.5 4 0 7 2.2 7 6.5zM12 12c4.5 0 7-2.6 7-6.5-4 0-7 2.2-7 6.5z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M6 21h12" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function HistoryIcon({ size = 18, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={2} />
      <Path d="M12 7v5l3.5 2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function StockInIcon({ size = 22, color = '#08752B' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 4v12m0 0l-4.5-4.5M12 16l4.5-4.5M4 19h16" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function UsageOutIcon({ size = 22, color = '#E87924' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 20V8m0 0l-4.5 4.5M12 8l4.5 4.5M4 5h16" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function AlertTriangleIcon({ size = 20, color = '#B87B00' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3L2.5 20h19L12 3z" fill={color} fillOpacity={0.14} stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M12 9v5M12 17h.01" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

export function CalendarAlertIcon({ size = 20, color = '#C83D3D' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4" width="18" height="17" rx="3" fill={color} fillOpacity={0.12} stroke={color} strokeWidth={2} />
      <Path d="M3 10h18M8 2v4M16 2v4M12 14v3" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function ValueCoinIcon({ size = 20, color = '#16803C' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" fill={color} fillOpacity={0.14} stroke={color} strokeWidth={2} />
      <Path d="M9 8h6M9 11h6M12 11l3 5M9 11c2.5 0 3.5 1 3.5 2.5S11 16 9 16" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CheckCircleIcon({ size = 18, color = '#08752B' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" fill={color} fillOpacity={0.14} stroke={color} strokeWidth={2} />
      <Path d="M8.5 12.2l2.3 2.3 4.7-5" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function OtherSuppliesIcon({ size = 34, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4" width="8" height="8" rx="2" fill={color} fillOpacity={0.12} stroke={color} strokeWidth={1.8} />
      <Rect x="13" y="4" width="8" height="8" rx="2" fill={color} fillOpacity={0.12} stroke={color} strokeWidth={1.8} />
      <Rect x="3" y="14" width="8" height="6" rx="2" fill={color} fillOpacity={0.12} stroke={color} strokeWidth={1.8} />
      <Circle cx="17" cy="17" r="3" fill={color} fillOpacity={0.12} stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export function MoreDotsIcon({ size = 18, color = '#465742' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="6" cy="12" r="1.8" fill={color} />
      <Circle cx="12" cy="12" r="1.8" fill={color} />
      <Circle cx="18" cy="12" r="1.8" fill={color} />
    </Svg>
  );
}

export function EditPencilIcon({ size = 16, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 20h4L19 9l-4-4L4 16v4z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M13.5 6.5l4 4" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function ArchiveIcon({ size = 16, color = '#B42318' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4" width="18" height="4" rx="1" stroke={color} strokeWidth={2} />
      <Path d="M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
