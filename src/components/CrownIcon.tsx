import React from 'react';
import { Box } from '@mui/material';

/** Minimalist crown icon indicating a user-designated core school course. */
export const CrownIcon: React.FC<{
  filled?: boolean;
  size?: number;
  title?: string;
}> = ({ filled = false, size = 15, title }) => (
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
      <path
        fill="currentColor"
        d="M3.5 18.5a1 1 0 0 1-1-1V8.6a.75.75 0 0 1 1.24-.57L7.9 11.6l3.42-5.7a.8.8 0 0 1 1.36 0l3.42 5.7 4.16-3.57A.75.75 0 0 1 21.5 8.6v8.9a1 1 0 0 1-1 1h-17Z"
      />
    ) : (
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3.5 18h17V8.8l-4.4 3.7L12 6l-4.1 6.5-4.4-3.7V18Z"
      />
    )}
  </Box>
);
