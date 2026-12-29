import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

export function TotalLandIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 18h18M5 14l3-6h8l3 6M8.5 14l1.5-6M15.5 14L14 8M12 14V8"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function CultivatedSproutIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 20V10M12 12c0-4 3.5-7 7.5-7 0 4-3.5 7-7.5 7z"
        fill="#A3D95C"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Path
        d="M12 14c0-3.5-3-6-6.5-6 0 3.5 3 6 6.5 6z"
        fill="#C8EE8B"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function AvailableLayersIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4l8.5 4.2L12 12.4 3.5 8.2 12 4z"
        fill="#A3D95C"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Path
        d="M3.5 12.2l8.5 4.2 8.5-4.2M3.5 16.2l8.5 4.2 8.5-4.2"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function CropCycleRefreshIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M20 11a8 8 0 00-14.6-4.6M4 4v4h4M4 13a8 8 0 0014.6 4.6M20 20v-4h-4"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ChevronRightIcon({ size = 16, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 6l6 6-6 6"
        stroke={color}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function MapPinOutlineIcon({ size = 16, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5V6.5zM9 4v13.5M15 6.5V20"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function WaterDropIcon({ size = 18, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.5C8.5 8 6 11.3 6 14.5a6 6 0 0012 0c0-3.2-2.5-6.5-6-11z"
        fill="#A3D95C"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PassportCardIcon({ size = 18, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5" width="18" height="14" rx="2.5" stroke={color} strokeWidth="1.8" />
      <Circle cx="8.5" cy="11" r="2" fill="#A3D95C" stroke={color} strokeWidth="1.5" />
      <Path d="M13 10h5M13 14h4M6.5 15.5c.8-1 3.2-1 4 0" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </Svg>
  );
}

export function FinanceCoinIcon({ size = 18, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8.5" fill="#EDF6E5" stroke={color} strokeWidth="1.8" />
      <Path d="M9 8.5h6M9 11.5h6M10.5 8.5c1.8 0 2.8.8 2.8 2.2 0 1.3-1 2.1-2.8 2.1l3.2 3.7" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function InventoryBoxIcon({ size = 18, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3l8 4.2v9.6L12 21l-8-4.2V7.2L12 3z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
      <Path d="M4 7.2L12 11.5l8-4.3M12 11.5V21" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
    </Svg>
  );
}

export function DiaryBookIcon({ size = 18, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="5" y="3.5" width="14" height="17" rx="2" stroke={color} strokeWidth="1.8" />
      <Path d="M9 8h6M9 12h6M9 16h4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}
