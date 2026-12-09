import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function NavHomeIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}>
      <Path d="M4 11l8-7 8 7" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M6 10v9a1 1 0 001 1h10a1 1 0 001-1v-9" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function NavEarningsIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}>
      <Path d="M4 20V10M11 20V4M18 20v-7" strokeLinecap="round" />
    </Svg>
  );
}

export function NavProfileIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}>
      <Circle cx={12} cy={8.2} r={3.2} />
      <Path d="M5 20c0-3.6 3.1-6.2 7-6.2s7 2.6 7 6.2" />
    </Svg>
  );
}

export function NavigateIcon({ size = 15, color = '#6423C9', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}>
      <Path d="M3 11l18-8-8 18-2-8-8-2z" strokeLinejoin="round" />
    </Svg>
  );
}

export function OfflineIcon({ size = 24, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M9 9l6 6M15 9l-6 6" strokeLinecap="round" />
    </Svg>
  );
}

export function BackIcon({ size = 16, color = '#251C21', strokeWidth = 2.4 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}>
      <Path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PinIcon({ size = 16, color = '#251C21', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}>
      <Rect x={5} y={4} width={14} height={16} rx={2} opacity={0} />
      <Circle cx={12} cy={11} r={3} />
      <Path d="M12 21c-4-4.5-7-8-7-11a7 7 0 0114 0c0 3-3 6.5-7 11z" strokeLinejoin="round" />
    </Svg>
  );
}

export function WalletIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={3} y={6} width={18} height={13} rx={2.5} />
      <Path d="M3 10h18M16 14.5h2" />
      <Path d="M6 6l10-3v3" />
    </Svg>
  );
}

export function MoreIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={4} y={4} width={6.5} height={6.5} rx={2} />
      <Rect x={13.5} y={4} width={6.5} height={6.5} rx={2} />
      <Rect x={4} y={13.5} width={6.5} height={6.5} rx={2} />
      <Rect x={13.5} y={13.5} width={6.5} height={6.5} rx={2} />
    </Svg>
  );
}

export function CheckIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 13l4 4L19 7" />
    </Svg>
  );
}

export function BellIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 16V11a6 6 0 0112 0v5l2 2H4l2-2z" />
      <Path d="M10 21h4" />
    </Svg>
  );
}

export function PhoneIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" />
    </Svg>
  );
}

export function ShopIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 9l1.5-5h13L20 9" />
      <Path d="M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9" />
      <Path d="M5.5 12v8h13v-8M10 20v-5h4v5" />
    </Svg>
  );
}

export function BankIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 9l9-5 9 5H3z" />
      <Path d="M6 12v6M12 12v6M18 12v6M3 20h18" />
    </Svg>
  );
}

export function DocIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M7 3h7l4 4v14H7a1 1 0 01-1-1V4a1 1 0 011-1z" />
      <Path d="M14 3v4h4M9.5 12h5M9.5 16h5" />
    </Svg>
  );
}

export function ChartIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />
    </Svg>
  );
}

export function ReceiptIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
      <Path d="M9.5 8h5M9.5 12h5" />
    </Svg>
  );
}

export function HelpIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={12} r={9} />
      <Path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17.5v.1" />
    </Svg>
  );
}

export function ShieldIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z" />
      <Path d="M9 12l2 2 4-4" />
    </Svg>
  );
}

export function LogoutIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M10 4H5v16h5" />
      <Path d="M14 8l4 4-4 4M18 12H9" />
    </Svg>
  );
}

export function BuildingIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={6} y={3} width={12} height={18} rx={1.5} />
      <Path d="M9.5 7h1M13.5 7h1M9.5 11h1M13.5 11h1M10.5 21v-4h3v4" />
    </Svg>
  );
}

export function LandmarkIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 20l6-10 4 6 2-3 6 7H3z" />
      <Circle cx={16.5} cy={6.5} r={2} />
    </Svg>
  );
}

export function NoteIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 4h14v12l-4 4H5V4z" />
      <Path d="M15 20v-4h4M8.5 9h7M8.5 13h4" />
    </Svg>
  );
}

export function CardIcon({ size = 20, color = '#9B8D93', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={3} y={6} width={18} height={12} rx={2} />
      <Path d="M3 10h18M7 15h3" />
    </Svg>
  );
}
