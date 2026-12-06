import { MenuItem, Select } from '@mui/material';
import { SEMESTER_LABELS } from '../types/advisor';
import type { SemesterCode } from '../types/advisor';

interface InlineSemesterSelectProps<T extends SemesterCode> {
  value: T;
  options: readonly T[];
  ariaLabel: string;
  onChange: (sem: T) => void;
  fontSize?: number;
}

/** Compact borderless inline semester selector shared by foreign course detail and project rows. */
export function InlineSemesterSelect<T extends SemesterCode>({
  value,
  options,
  ariaLabel,
  onChange,
  fontSize = 13,
}: InlineSemesterSelectProps<T>) {
  return (
    <Select
      size="small"
      variant="standard"
      disableUnderline
      value={value}
      inputProps={{ 'aria-label': ariaLabel }}
      onChange={(e) => onChange(e.target.value as T)}
      sx={{
        fontSize,
        color: 'text.secondary',
        flexShrink: 0,
        '& .MuiSelect-select': { py: 0.1, pr: '20px !important' },
      }}
    >
      {options.map((sem) => (
        <MenuItem key={sem} value={sem} sx={{ fontSize }}>
          {SEMESTER_LABELS[sem]}
        </MenuItem>
      ))}
    </Select>
  );
}
