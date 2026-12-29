import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { WeatherConditionIcon } from '../../types/weather';

interface IconProps {
  size?: number;
  color?: string;
}

export function BellIcon({ size = 19, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M13.73 21a2 2 0 01-3.46 0"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function LocationPinIcon({ size = 16, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21s7-6.2 7-11.5A7 7 0 105 9.5C5 14.8 12 21 12 21z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="9.5" r="2.5" stroke={color} strokeWidth="2" />
    </Svg>
  );
}

export function ChevronDownIcon({ size = 15, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 9l6 6 6-6"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function LayersIcon({ size = 14, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3l9 4.5-9 4.5-9-4.5L12 3z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <Path
        d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PlusIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5v14M5 12h14"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function CloseIcon({ size = 18, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 6L6 18M6 6l12 12"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function CheckCircleIcon({ size = 16, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
      <Path
        d="M8.5 12.5l2.5 2.5 4.5-5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function RefreshIcon({ size = 14, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 12a9 9 0 11-2.64-6.36"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <Path
        d="M21 3v6h-6"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ClockIcon({ size = 13, color = '#52634D' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
      <Path
        d="M12 7v5l3 2"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function OfflineCloudIcon({ size = 16, color = '#825B0C' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 19h11a4 4 0 00.5-7.97A5.5 5.5 0 007.2 9.4 4.2 4.2 0 006.5 19z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <Path d="M4 4l16 16" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function DropletIcon({ size = 14, color = '#2563EB' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3s6 6.7 6 11a6 6 0 11-12 0c0-4.3 6-11 6-11z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function HumidityIcon({ size = 14, color = '#0D9488' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3s5.5 6.2 5.5 10.5a5.5 5.5 0 11-11 0C6.5 9.2 12 3 12 3z"
        stroke={color}
        strokeWidth="2"
      />
      <Path d="M9.5 15.5l5-4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

export function WindIcon({ size = 14, color = '#0891B2' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 9h12.5a2.5 2.5 0 10-2.5-2.5M3 13h16a2 2 0 11-2 2M3 17h9.5a2 2 0 11-2 2"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ElevationIcon({ size = 14, color = '#16A34A' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 19l6.5-10 4.5 6 3-4 4 8H3z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function LeafAccentIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 19V11M12 12.5C12 8.5 15.2 5.5 19.5 5.5C19.5 9.8 16.2 12.5 12 12.5Z"
        fill="#A3D95C"
        stroke="#164521"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <Path
        d="M12 14.5C12 11 9.2 8.5 5.5 8.5C5.5 12 8.2 14.5 12 14.5Z"
        fill="#7BC143"
        stroke="#164521"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function WeatherConditionSvg({
  icon,
  size = 46,
}: {
  icon: WeatherConditionIcon;
  size?: number;
}) {
  if (icon === 'sunny') {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <Circle cx="24" cy="24" r="11" fill="#FDB813" />
        <Circle cx="24" cy="24" r="8" fill="#FFD147" />
        <Path
          d="M24 5v5M24 38v5M5 24h5M38 24h5M10.5 10.5l3.6 3.6M33.9 33.9l3.6 3.6M37.5 10.5l-3.6 3.6M14.1 33.9l-3.6 3.6"
          stroke="#FDB813"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  if (icon === 'partly_cloudy') {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <Circle cx="18" cy="17" r="8" fill="#FDB813" />
        <Path
          d="M18 5v3M8 17H5M10.8 9.8l2.1 2.1M25.2 9.8l-2.1 2.1"
          stroke="#FDB813"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <Path
          d="M14 36h20.5a6 6 0 00.8-11.94A8.5 8.5 0 0018.8 21.6 6.2 6.2 0 0014 36z"
          fill="#FFFFFF"
          stroke="#89A6BA"
          strokeWidth="2"
        />
      </Svg>
    );
  }

  if (icon === 'rain' || icon === 'storm') {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <Path
          d="M13 30h22a6 6 0 00.8-11.94A8.5 8.5 0 0019.3 15.6 6.2 6.2 0 0013 30z"
          fill="#DCE7F0"
          stroke="#648299"
          strokeWidth="2"
        />
        {icon === 'storm' ? (
          <Path
            d="M25 31l-4 7h4l-2 6 7-9h-4l3-4h-4z"
            fill="#F59E0B"
          />
        ) : (
          <Path
            d="M18 34l-2.2 6M25 34l-2.2 6M32 34l-2.2 6"
            stroke="#2563EB"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        )}
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Path
        d="M12 34h24a6.2 6.2 0 00.8-12.34A8.8 8.8 0 0019.4 19 6.5 6.5 0 0012 34z"
        fill="#FFFFFF"
        stroke="#89A6BA"
        strokeWidth="2"
      />
    </Svg>
  );
}

export function TabBarIconSvg({
  id,
  active,
}: {
  id: 'home' | 'my-farm' | 'tasks' | 'market' | 'livestock' | 'tools';
  active: boolean;
}) {
  const color = active ? '#FFFFFF' : '#164521';
  switch (id) {
    case 'home':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-6h-5v6H4a1 1 0 01-1-1v-9.5z"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'my-farm':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 20V10M12 12c0-4 3.5-7 7.5-7 0 4-3.5 7-7.5 7zM12 14c0-3.5-3-6-6.5-6 0 3.5 3 6 6.5 6z"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'tasks':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Rect x="5" y="4" width="14" height="17" rx="2" stroke={color} strokeWidth="2" />
          <Path
            d="M9 4h6v3H9V4zM8.5 12l2 2 4.5-4.5M8.5 17h7"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'market':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 19h16M7 16v-5M12 16V7M17 16v-8"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'livestock':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M6 9c0-2.5 2-4 6-4s6 1.5 6 4v5.5a4.5 4.5 0 01-4.5 4.5h-3A4.5 4.5 0 016 14.5V9z"
            stroke={color}
            strokeWidth="2"
          />
          <Path
            d="M6 8L3.5 6M18 8l2.5-2M9.5 12h.01M14.5 12h.01M10 15.5h4"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'tools':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Rect x="4" y="4" width="6.5" height="6.5" rx="1.5" stroke={color} strokeWidth="2" />
          <Rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" stroke={color} strokeWidth="2" />
          <Rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" stroke={color} strokeWidth="2" />
          <Rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" stroke={color} strokeWidth="2" />
        </Svg>
      );
  }
}
