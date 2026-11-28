import React from 'react';
import { Box } from '@mui/material';

/** Vertical rainbow bar gradient indicating a user-designated core school course. */
export const CORE_RAINBOW_GRADIENT =
  'linear-gradient(180deg, #ef4444 0%, #f59e0b 25%, #10b981 50%, #3b82f6 75%, #8b5cf6 100%)';

/** Detailed royal crown icon used in add/detail controls for user-designated core courses. */
export const CrownIcon: React.FC<{
  filled?: boolean;
  size?: number;
  title?: string;
}> = ({ filled = false, size = 16, title }) => (
  <Box
    component="svg"
    viewBox="0 0 24 24"
    aria-hidden={title ? undefined : true}
    role={title ? 'img' : undefined}
    aria-label={title}
    sx={{
      width: size,
      height: size,
      display: 'block',
      flexShrink: 0,
      color: filled ? '#d97706' : 'text.secondary',
    }}
  >
    {title && <title>{title}</title>}
    {filled ? (
      <g fill="currentColor">
        {/* Pearl orbs on the five crown tips */}
        <circle cx="12" cy="4.2" r="1.25" />
        <circle cx="7.4" cy="6.6" r="1.05" />
        <circle cx="16.6" cy="6.6" r="1.05" />
        <circle cx="3.3" cy="8.2" r="1.1" />
        <circle cx="20.7" cy="8.2" r="1.1" />
        {/* Main crown silhouette with even-odd cutout jewels and band */}
        <path
          fillRule="evenodd"
          d="M4.2 16.4 3.4 9.5l3.9 2.9 0.3-4.3 2.5 3.1L12 5.7l1.9 5.5 2.5-3.1 0.3 4.3 3.9-2.9-0.8 6.9H4.2Zm7.8-4.7-1.15 1.55L12 14.8l1.15-1.55L12 11.7Zm-4.1 1a.85.85 0 1 0 0 1.7.85.85 0 0 0 0-1.7Zm8.2 0a.85.85 0 1 0 0 1.7.85.85 0 0 0 0-1.7Z"
        />
        {/* Crown base rim */}
        <rect x="4.2" y="17.5" width="15.6" height="2" rx="0.9" />
      </g>
    ) : (
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="4.2" r="1.05" />
        <circle cx="7.4" cy="6.6" r="0.9" />
        <circle cx="16.6" cy="6.6" r="0.9" />
        <circle cx="3.3" cy="8.2" r="0.95" />
        <circle cx="20.7" cy="8.2" r="0.95" />
        <path d="M4.4 16.4 3.6 9.6l3.8 2.8 0.25-4.2 2.45 3.0L12 5.8l1.9 5.4 2.45-3.0 0.25 4.2 3.8-2.8-0.8 6.8H4.4Z" />
        <path d="M12 11.6 10.95 13.1 12 14.55l1.05-1.45L12 11.6Z" />
        <rect x="4.4" y="17.6" width="15.2" height="1.9" rx="0.85" />
      </g>
    )}
  </Box>
);
