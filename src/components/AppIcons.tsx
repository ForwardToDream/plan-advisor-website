import React from 'react';
import { Box, type SxProps, type Theme } from '@mui/material';

export interface AppIconProps {
  fontSize?: 'small' | 'medium' | 'inherit';
  size?: number;
  color?: 'inherit' | 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'action' | 'disabled';
  title?: string;
  sx?: SxProps<Theme>;
}

const FONT_SIZE_MAP: Record<NonNullable<AppIconProps['fontSize']>, number | string> = {
  small: 18,
  medium: 22,
  inherit: '1em',
};

const COLOR_MAP: Record<NonNullable<AppIconProps['color']>, string> = {
  inherit: 'inherit',
  primary: 'primary.main',
  secondary: 'secondary.main',
  success: 'success.main',
  warning: 'warning.main',
  error: 'error.main',
  action: 'action.active',
  disabled: 'action.disabled',
};

const SvgIconBase: React.FC<AppIconProps & { children: React.ReactNode }> = ({
  fontSize = 'medium',
  size,
  color = 'inherit',
  title,
  sx,
  children,
}) => (
  <Box
    component="svg"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden={title ? undefined : true}
    role={title ? 'img' : undefined}
    aria-label={title}
    sx={[
      {
        width: size ?? '1em',
        height: size ?? '1em',
        fontSize: size ?? FONT_SIZE_MAP[fontSize],
        display: 'block',
        flexShrink: 0,
        color: COLOR_MAP[color],
      },
      ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
    ]}
  >
    {title && <title>{title}</title>}
    {children}
  </Box>
);

const S = {
  stroke: 'currentColor',
  strokeWidth: 1.65,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

/** Refined academic cap with tassel and subtle duotone crown fill. */
export const GraduationCapIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M12 4 3 8.6l9 4.6 9-4.6L12 4Z" fill="currentColor" fillOpacity={0.16} {...S} />
    <path d="M6.5 10.6v4.6c0 1.45 2.46 2.8 5.5 2.8s5.5-1.35 5.5-2.8v-4.6" {...S} />
    <path d="M20.2 9.2v5.4" {...S} />
    <circle cx="20.2" cy="15.8" r="1.05" fill="currentColor" />
  </SvgIconBase>
);

/** Refined cloud with verified check mark. */
export const CloudSyncedIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path
      d="M7.2 18.2h9.8a3.8 3.8 0 0 0 .55-7.56A5.6 5.6 0 0 0 6.8 9.2a4.3 4.3 0 0 0 .4 9Z"
      fill="currentColor"
      fillOpacity={0.12}
      {...S}
    />
    <path d="m9.4 13.7 1.85 1.85 3.6-3.7" {...S} />
  </SvgIconBase>
);

/** Refined cloud with circular sync arrows. */
export const CloudSyncingIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path
      d="M7.2 18.2h9.8a3.8 3.8 0 0 0 .55-7.56A5.6 5.6 0 0 0 6.8 9.2a4.3 4.3 0 0 0 .4 9Z"
      fill="currentColor"
      fillOpacity={0.12}
      {...S}
    />
    <path d="M9.6 12.6a2.7 2.7 0 0 1 4.4-.9l.5.5M14.4 14.8a2.7 2.7 0 0 1-4.4.9l-.5-.5" {...S} />
    <path d="M14.6 10.7v1.7h-1.7M9.4 16.7V15h1.7" {...S} />
  </SvgIconBase>
);

/** Refined cloud with clean diagonal offline slash. */
export const CloudOfflineIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path
      d="M17.6 18.2a3.8 3.8 0 0 0-.05-7.56A5.6 5.6 0 0 0 7.7 7.8M5 10.6a4.3 4.3 0 0 0 2.2 7.6h7.2"
      {...S}
    />
    <path d="M4.2 4.2 19.8 19.8" {...S} />
  </SvgIconBase>
);

const GEAR_OUTLINE =
  'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z';

/** Contoured 6-tooth mechanical gear icon with duotone hollow core. */
export const SettingsGearIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path
      d={`${GEAR_OUTLINE}M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z`}
      fill="currentColor"
      fillOpacity={0.12}
      fillRule="evenodd"
    />
    <path d={GEAR_OUTLINE} {...S} />
    <circle cx="12" cy="12" r="3" {...S} />
  </SvgIconBase>
);

/** Refined crescent moon with star glint. */
export const MoonIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path
      d="M19.2 14.3A7.3 7.3 0 0 1 9.7 4.8a7.5 7.5 0 1 0 9.5 9.5Z"
      fill="currentColor"
      fillOpacity={0.14}
      {...S}
    />
    <path d="M17.2 5.4v2M16.2 6.4h2" {...S} />
  </SvgIconBase>
);

/** Refined sun core with 8 balanced rays. */
export const SunIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="12" cy="12" r="4.1" fill="currentColor" fillOpacity={0.15} {...S} />
    <path
      d="M12 3.2v1.8M12 19v1.8M3.2 12H5M19 12h1.8M5.8 5.8l1.25 1.25M16.95 16.95l1.25 1.25M18.2 5.8l-1.25 1.25M7.05 16.95 5.8 18.2"
      {...S}
    />
  </SvgIconBase>
);

/** Precision wand and twin four-point stars for quick auto-balance actions. */
export const SparkleWandIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M4.5 19.5 14.2 9.8" {...S} />
    <path d="M12.3 11.7 14.2 9.8" strokeWidth={2.2} stroke="currentColor" strokeLinecap="round" />
    <path
      d="M16.5 3.6c.35 1.85 1.25 2.75 3.1 3.1-1.85.35-2.75 1.25-3.1 3.1-.35-1.85-1.25-2.75-3.1-3.1 1.85-.35 2.75-1.25 3.1-3.1Z"
      fill="currentColor"
      fillOpacity={0.18}
      {...S}
    />
    <path d="M7.5 5v2.2M6.4 6.1h2.2M18.8 14.8v2.2M17.7 15.9h2.2" {...S} />
  </SvgIconBase>
);

/** Refined three-track slider tune icon. */
export const SlidersTuneIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M4 6.5h16M4 12h16M4 17.5h16" {...S} />
    <circle cx="8.5" cy="6.5" r="2" fill="currentColor" fillOpacity={0.2} {...S} />
    <circle cx="15.5" cy="12" r="2" fill="currentColor" fillOpacity={0.2} {...S} />
    <circle cx="10" cy="17.5" r="2" fill="currentColor" fillOpacity={0.2} {...S} />
  </SvgIconBase>
);

/** Security padlock with keyhole detail. */
export const PadlockIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.6" fill="currentColor" fillOpacity={0.12} {...S} />
    <path d="M8.3 10.5V7.9a3.7 3.7 0 0 1 7.4 0v2.6" {...S} />
    <circle cx="12" cy="14.7" r="1.1" fill="currentColor" />
    <path d="M12 15.8v1.5" {...S} />
  </SvgIconBase>
);

/** Crisp counter-clockwise reset arrow with center dot. */
export const ResetCycleIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M5.6 9.1A7.4 7.4 0 1 1 5.2 15" {...S} />
    <path d="M5 5.3v3.9h3.9" {...S} />
    <circle cx="12" cy="12" r="1.35" fill="currentColor" fillOpacity={0.25} {...S} />
  </SvgIconBase>
);

/** Preference-guided full-plan rebuild icon combining dual orbit and star spark. */
export const RebuildSparkIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M6.2 7.6A7.5 7.5 0 0 1 19 10.2M17.8 16.4A7.5 7.5 0 0 1 5 13.8" {...S} />
    <path d="M16.5 10.5h2.9V7.6M7.5 13.5H4.6v2.9" {...S} />
    <path
      d="M12 8.7c.25 1.8.95 2.5 2.75 2.75-1.8.25-2.5.95-2.75 2.75-.25-1.8-.95-2.5-2.75-2.75 1.8-.25 2.5-.95 2.75-2.75Z"
      fill="currentColor"
      fillOpacity={0.22}
      {...S}
    />
  </SvgIconBase>
);

export const PlusIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M12 5.5v13M5.5 12h13" {...S} />
  </SvgIconBase>
);

export const MinusIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M5.5 12h13" {...S} />
  </SvgIconBase>
);

export const CloseXIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" {...S} />
  </SvgIconBase>
);

/** Refined trash bin with subtle container fill. */
export const TrashIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M4.8 7h14.4" {...S} />
    <path d="M9.4 7V5.3a1.1 1.1 0 0 1 1.1-1.1h3a1.1 1.1 0 0 1 1.1 1.1V7" {...S} />
    <path
      d="M6.8 7l.85 11.4a1.6 1.6 0 0 0 1.6 1.5h5.5a1.6 1.6 0 0 0 1.6-1.5L17.2 7"
      fill="currentColor"
      fillOpacity={0.1}
      {...S}
    />
    <path d="M10.2 10.6v5.2M13.8 10.6v5.2" {...S} />
  </SvgIconBase>
);

export const BackArrowIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M19 12H5.5M11 6.5 5.5 12l5.5 5.5" {...S} />
  </SvgIconBase>
);

export const ChevronLeftIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="m14.8 6.2-5.8 5.8 5.8 5.8" {...S} />
  </SvgIconBase>
);

export const ChevronRightIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="m9.2 6.2 5.8 5.8-5.8 5.8" {...S} />
  </SvgIconBase>
);

/** Magnifying glass with optical highlight. */
export const SearchLensIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="10.7" cy="10.7" r="6.2" fill="currentColor" fillOpacity={0.08} {...S} />
    <path d="m15.3 15.3 4.3 4.3" {...S} />
  </SvgIconBase>
);

export const InfoCircleIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity={0.1} {...S} />
    <path d="M12 11.2v4.6" {...S} />
    <circle cx="12" cy="8.2" r="0.95" fill="currentColor" />
  </SvgIconBase>
);

export const ExclamationCircleIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity={0.1} {...S} />
    <path d="M12 7.8v5.1" {...S} />
    <circle cx="12" cy="15.9" r="0.95" fill="currentColor" />
  </SvgIconBase>
);

export const CheckCircleIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity={0.14} {...S} />
    <path d="m8.6 12.1 2.3 2.3 4.7-4.8" {...S} />
  </SvgIconBase>
);

export const WarningTriangleIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path
      d="M10.75 4.7a1.45 1.45 0 0 1 2.5 0l7.15 12.6a1.45 1.45 0 0 1-1.26 2.17H4.86a1.45 1.45 0 0 1-1.26-2.17L10.75 4.7Z"
      fill="currentColor"
      fillOpacity={0.14}
      {...S}
    />
    <path d="M12 9.4v4.1" {...S} />
    <circle cx="12" cy="16.2" r="0.95" fill="currentColor" />
  </SvgIconBase>
);

export const ErrorCircleIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity={0.15} {...S} />
    <path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6" {...S} />
  </SvgIconBase>
);

export const DownloadIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M12 4.5v10.2M8.2 11.2 12 15l3.8-3.8" {...S} />
    <path d="M4.8 16.5v1.6a1.6 1.6 0 0 0 1.6 1.6h11.2a1.6 1.6 0 0 0 1.6-1.6v-1.6" {...S} />
  </SvgIconBase>
);

export const BlockSlashIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="12" cy="12" r="8.2" {...S} />
    <path d="m6.4 6.4 11.2 11.2" {...S} />
  </SvgIconBase>
);

export const ExternalLinkIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path d="M14.5 4.8h4.7v4.7M19 5l-7.5 7.5" {...S} />
    <path
      d="M11.2 5.6H6.8a2 2 0 0 0-2 2v9.6a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2v-4.4"
      {...S}
    />
  </SvgIconBase>
);

/** Official syllabus document icon for foreign courses. */
export const SyllabusDocIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <path
      d="M7 4.2h6.8l3.7 3.7v11a1.6 1.6 0 0 1-1.6 1.6H7a1.6 1.6 0 0 1-1.6-1.6V5.8A1.6 1.6 0 0 1 7 4.2Z"
      fill="currentColor"
      fillOpacity={0.1}
      {...S}
    />
    <path d="M13.5 4.2v4h4M8.6 12.2h6.8M8.6 15.6h4.6" {...S} />
  </SvgIconBase>
);

/** Original English title globe/language icon. */
export const TranslateTitleIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity={0.08} {...S} />
    <ellipse cx="12" cy="12" rx="3.4" ry="8.2" {...S} />
    <path d="M4.2 12h15.6" {...S} />
  </SvgIconBase>
);

/** Course instructor user icon. */
export const InstructorIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="12" cy="8.2" r="3.2" fill="currentColor" fillOpacity={0.14} {...S} />
    <path d="M5.4 19.2c.9-3.1 3.45-4.7 6.6-4.7s5.7 1.6 6.6 4.7" {...S} />
  </SvgIconBase>
);

/** Course hours clock icon. */
export const ClockHoursIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity={0.1} {...S} />
    <path d="M12 7.8v4.4l2.9 1.8" {...S} />
  </SvgIconBase>
);

/** Learning platform / website layers icon. */
export const PlatformIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <rect x="3.8" y="4.8" width="16.4" height="11.4" rx="2" fill="currentColor" fillOpacity={0.1} {...S} />
    <path d="M8.5 19.4h7M12 16.2v3.2" {...S} />
  </SvgIconBase>
);

/** Assessment & grading checklist icon. */
export const AssessmentIcon: React.FC<AppIconProps> = (props) => (
  <SvgIconBase {...props}>
    <rect x="5" y="4.5" width="14" height="15.5" rx="2.2" fill="currentColor" fillOpacity={0.1} {...S} />
    <path d="m8.4 9.6 1.3 1.3 2.5-2.5M8.4 14.8l1.3 1.3 2.5-2.5M14 10h2.4M14 15.2h2.4" {...S} />
  </SvgIconBase>
);
