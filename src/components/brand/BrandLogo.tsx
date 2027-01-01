"use client";

import React, { useId } from "react";

interface BrandLogoProps {
  size?: number;
  variant?: "badge" | "light";
  className?: string;
}

/**
 * Custom hand-authored geometric vector mark for Amar Dokan.
 * Combines a Bangladeshi dokan awning canopy, a 5-bar voice wave
 * (sunlit gold center), and a grounded spatial counter line.
 */
export function BrandLogo({ size = 32, variant = "badge", className = "" }: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `ad-sky-${uid}`;
  const goldId = `ad-gold-${uid}`;

  if (variant === "light") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
      >
        <defs>
          <linearGradient id={gradId} x1="12" y1="8" x2="54" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1A82CC" />
            <stop offset="100%" stopColor="#0C568F" />
          </linearGradient>
          <linearGradient id={goldId} x1="32" y1="30" x2="32" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5BA45" />
            <stop offset="100%" stopColor="#DE8F1D" />
          </linearGradient>
        </defs>

        <rect x="2" y="2" width="60" height="60" rx="16" fill="#FFFFFF" />
        <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke="#D2E4F2" strokeWidth="1.5" />

        {/* Sculpted Dokan Awning */}
        <path
          d="M15 21.5L19.2 13.5C19.8 12.4 21 11.7 22.3 11.7H41.7C43 11.7 44.2 12.4 44.8 13.5L49 21.5V23.2C49 26.2 46.6 28.5 43.7 28.5C41.7 28.5 40 27.4 39.1 25.8C38.2 27.4 36.5 28.5 34.5 28.5H29.5C27.5 28.5 25.8 27.4 24.9 25.8C24 27.4 22.3 28.5 20.3 28.5C17.4 28.5 15 26.2 15 23.2V21.5Z"
          fill={`url(#${gradId})`}
        />
        <path d="M26 12.2L24.8 21.8M38 12.2L39.2 21.8" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.6" strokeLinecap="round" />

        {/* Symmetrical Acoustic Voice Wave */}
        <rect x="17" y="38.5" width="4.2" height="7.5" rx="2.1" fill="#7AB8E3" />
        <rect x="23.5" y="34.5" width="4.2" height="14" rx="2.1" fill={`url(#${gradId})`} />
        <rect x="29.9" y="31.5" width="4.2" height="18.5" rx="2.1" fill={`url(#${goldId})`} />
        <rect x="36.3" y="34.5" width="4.2" height="14" rx="2.1" fill={`url(#${gradId})`} />
        <rect x="42.8" y="38.5" width="4.2" height="7.5" rx="2.1" fill="#7AB8E3" />

        {/* Grounded Spatial Shelf Line */}
        <rect x="15" y="53" width="34" height="3.2" rx="1.6" fill="#0F5F9D" fillOpacity="0.85" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B86D1" />
          <stop offset="55%" stopColor="#1169A8" />
          <stop offset="100%" stopColor="#0A4C80" />
        </linearGradient>
        <linearGradient id={goldId} x1="32" y1="30" x2="32" y2="51" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FAD275" />
          <stop offset="100%" stopColor="#EDA932" />
        </linearGradient>
      </defs>

      {/* Cerulean Squircle Badge */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${gradId})`} />
      <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.5" />

      {/* Sculpted Dokan Awning Canopy */}
      <path
        d="M14.5 21.5L18.8 13.5C19.4 12.4 20.6 11.7 21.9 11.7H42.1C43.4 11.7 44.6 12.4 45.2 13.5L49.5 21.5V23.2C49.5 26.2 47.1 28.5 44.1 28.5C42.1 28.5 40.3 27.4 39.4 25.7C38.5 27.4 36.7 28.5 34.7 28.5H29.3C27.3 28.5 25.5 27.4 24.6 25.7C23.7 27.4 21.9 28.5 19.9 28.5C16.9 28.5 14.5 26.2 14.5 23.2V21.5Z"
        fill="#FFFFFF"
      />
      {/* Subtle Awning Ribs */}
      <path d="M25.8 12.3L24.5 22M38.2 12.3L39.5 22" stroke="#1169A8" strokeOpacity="0.28" strokeWidth="1.8" strokeLinecap="round" />

      {/* 5-Bar Voice Wave (Gold Focal Center) */}
      <rect x="16.5" y="38.5" width="4.2" height="7.5" rx="2.1" fill="#A9D8F7" />
      <rect x="23.2" y="34.5" width="4.2" height="14" rx="2.1" fill="#FFFFFF" />
      <rect x="29.9" y="31.5" width="4.2" height="18.5" rx="2.1" fill={`url(#${goldId})`} />
      <rect x="36.6" y="34.5" width="4.2" height="14" rx="2.1" fill="#FFFFFF" />
      <rect x="43.3" y="38.5" width="4.2" height="7.5" rx="2.1" fill="#A9D8F7" />

      {/* Spatial Counter / Shelf Baseline */}
      <rect x="15" y="53" width="34" height="3.2" rx="1.6" fill="#FFFFFF" fillOpacity="0.88" />
    </svg>
  );
}
