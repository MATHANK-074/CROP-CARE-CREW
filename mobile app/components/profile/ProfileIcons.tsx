import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

export function BackArrowIcon({ size = 20, color = '#142A10' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18l-6-6 6-6"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ChevronRightIcon({ size = 18, color = '#164521' }: IconProps) {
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

export function CameraIcon({ size = 13, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 8a2 2 0 012-2h2l1.5-2h5L16 6h2a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V8z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="13" r="3" stroke={color} strokeWidth="2" />
    </Svg>
  );
}

export function EditPencilIcon({ size = 14, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14.5 5.5l4 4L8 20H4v-4L14.5 5.5z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PhoneIcon({ size = 14, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.6 10.8a15.2 15.2 0 006.6 6.6l2.2-2.2a1 1 0 011-.24 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.6a1 1 0 01-.25 1l-2.22 2.2z"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function MailIcon({ size = 14, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5" width="18" height="14" rx="2" stroke={color} strokeWidth="1.9" />
      <Path d="M4 7l8 6 8-6" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
    </Svg>
  );
}

export function SproutBadgeIcon({ size = 20, color = '#164521' }: IconProps) {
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

export function CalendarIcon({ size = 18, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="5" width="16" height="15" rx="2" stroke={color} strokeWidth="2" />
      <Path d="M8 3v4M16 3v4M4 10h16" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function FarmFieldIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 18h18M4 14c3-2.5 6-2.5 8 0 2-2.5 5-2.5 8 0M12 11V5M9 7l3-2 3 2"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SlidersIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 7h16M4 12h16M4 17h16"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <Circle cx="9" cy="7" r="2" fill="#A3D95C" stroke={color} strokeWidth="1.8" />
      <Circle cx="15" cy="12" r="2" fill="#A3D95C" stroke={color} strokeWidth="1.8" />
      <Circle cx="10" cy="17" r="2" fill="#A3D95C" stroke={color} strokeWidth="1.8" />
    </Svg>
  );
}

export function GlobeLanguageIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
      <Path
        d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 010 18M12 3a13 13 0 000 18"
        stroke={color}
        strokeWidth="1.8"
      />
    </Svg>
  );
}

export function MicVoiceIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="9" y="3" width="6" height="11" rx="3" stroke={color} strokeWidth="2" />
      <Path
        d="M5 11a7 7 0 0014 0M12 18v3M9 21h6"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function UnitsRulerIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="7" width="16" height="10" rx="2" stroke={color} strokeWidth="2" />
      <Path d="M8 7v4M12 7v3M16 7v4" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function CloudSyncIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 18h10a4 4 0 00.5-7.96A5.5 5.5 0 006.8 8.8 4 4 0 007 18z"
        stroke={color}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <Path
        d="M10 13.5l2-2 2 2M12 11.5v4"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function DatabaseStorageIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="5" width="16" height="5" rx="2" stroke={color} strokeWidth="2" />
      <Rect x="4" y="14" width="16" height="5" rx="2" stroke={color} strokeWidth="2" />
      <Circle cx="8" cy="7.5" r="1" fill={color} />
      <Circle cx="8" cy="16.5" r="1" fill={color} />
    </Svg>
  );
}

export function WifiUsageIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 9a13.5 13.5 0 0118 0M6.5 12.8a8.5 8.5 0 0111 0M10 16.5a3.5 3.5 0 014 0"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <Circle cx="12" cy="19.5" r="1.2" fill={color} />
    </Svg>
  );
}

export function ShieldSecurityIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3l7 3v5c0 4.8-3 8.4-7 10-4-1.6-7-5.2-7-10V6l7-3z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <Path d="M9.5 12l2 2 3.5-3.5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function LockPrivacyIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="5" y="10" width="14" height="10" rx="2" stroke={color} strokeWidth="2" />
      <Path
        d="M8 10V7a4 4 0 018 0v3"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function HelpCircleIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
      <Path
        d="M9.5 9.5a2.5 2.5 0 014.6 1.3c0 1.7-2.1 2.2-2.1 3.7M12 17.5h.01"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function FeedbackMessageIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 5h16v11H8l-4 4V5z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function InfoCircleIcon({ size = 20, color = '#164521' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
      <Path d="M12 11v5M12 8h.01" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function LogoutIcon({ size = 20, color = '#C62828' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 4H6a2 2 0 00-2 2v12a2 2 0 002 2h9M10 12h10m-3-3l3 3-3 3"
        stroke={color}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
