import { Chip, CircularProgress, IconButton, Stack, Tooltip } from '@mui/material';
import {
  BlockSlashIcon,
  MinusIcon,
  PadlockIcon,
  PlusIcon,
} from '../../../components/AppIcons';
import { CrownIcon } from '../../../components/CrownIcon';
import { InfoTooltip } from '../../../components/InfoTooltip';
import { SEMESTER_LABELS } from '../../../types/advisor';
import type { SemesterCode } from '../../../types/advisor';

export function SchoolCourseAddButtons({
  code,
  semester,
  isSelected,
  hasConflict,
  missingCredits,
  isAdding,
  onSelect,
}: {
  code: string;
  semester: SemesterCode | '';
  isSelected: boolean;
  hasConflict: boolean;
  missingCredits: boolean;
  isAdding: boolean;
  onSelect: (code: string, asCore: boolean) => void;
}) {
  const addLabel = semester ? `加入${SEMESTER_LABELS[semester]}` : '加入';
  const crownLabel = semester ? `加入${SEMESTER_LABELS[semester]}并设为核心课` : '加入并设为核心课';

  if (!isSelected && hasConflict) {
    return (
      <InfoTooltip title="已选同名互斥课程">
        <span>
          <IconButton size="small" disabled aria-label="已选同名互斥课程">
            <PadlockIcon fontSize="small" />
          </IconButton>
        </span>
      </InfoTooltip>
    );
  }

  if (missingCredits) {
    return (
      <InfoTooltip title="缺学分">
        <span>
          <IconButton size="small" disabled aria-label="缺学分">
            <BlockSlashIcon fontSize="small" />
          </IconButton>
        </span>
      </InfoTooltip>
    );
  }

  return (
    <>
      <Tooltip title={crownLabel}>
        <span>
          <IconButton
            size="small"
            aria-label={crownLabel}
            disabled={isAdding}
            onClick={() => onSelect(code, true)}
            sx={(theme) => ({
              border: 1,
              borderColor: 'success.main',
              bgcolor: theme.palette.mode === 'dark' ? 'rgba(52, 211, 153, 0.14)' : 'rgba(4, 120, 87, 0.10)',
              borderRadius: 2,
              '&:hover': {
                bgcolor: theme.palette.mode === 'dark' ? 'rgba(52, 211, 153, 0.24)' : 'rgba(4, 120, 87, 0.18)',
              },
              '&.Mui-disabled': { bgcolor: 'action.disabledBackground', borderColor: 'divider' },
            })}
          >
            <CrownIcon filled size={16} />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title={addLabel}>
        <span>
          <IconButton
            size="small"
            aria-label={addLabel}
            disabled={isAdding}
            onClick={() => onSelect(code, false)}
            sx={{
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              borderRadius: 2,
              '&:hover': { bgcolor: 'primary.dark' },
              '&.Mui-disabled': { bgcolor: 'action.disabledBackground' },
            }}
          >
            {isAdding ? <CircularProgress size={16} color="inherit" /> : <PlusIcon fontSize="small" />}
          </IconButton>
        </span>
      </Tooltip>
    </>
  );
}

export function SchoolCoreToggleActions({
  isCore,
  isFixed,
  onToggleCore,
}: {
  isCore: boolean;
  isFixed: boolean;
  onToggleCore: () => void;
}) {
  const crownToggleLabel = isCore ? '取消核心课' : '指定为核心课';
  return (
    <Stack direction="row" alignItems="center" spacing={0.6}>
      <Tooltip title={crownToggleLabel}>
        <IconButton
          size="small"
          aria-label={crownToggleLabel}
          aria-pressed={isCore}
          onClick={onToggleCore}
          sx={(theme) => ({
            border: 1,
            borderColor: isCore ? 'success.main' : 'divider',
            bgcolor: isCore
              ? (theme.palette.mode === 'dark' ? 'rgba(52, 211, 153, 0.14)' : 'rgba(4, 120, 87, 0.10)')
              : 'transparent',
            borderRadius: 2,
            '&:hover': {
              bgcolor: isCore
                ? (theme.palette.mode === 'dark' ? 'rgba(52, 211, 153, 0.24)' : 'rgba(4, 120, 87, 0.18)')
                : 'action.hover',
            },
          })}
        >
          <CrownIcon filled={isCore} size={17} />
        </IconButton>
      </Tooltip>
      {isFixed && (
        <Chip size="small" label="已完成" color="primary" variant="outlined" sx={{ height: 22, fontSize: 11 }} />
      )}
    </Stack>
  );
}

export function ForeignAddHeaderButton({
  courseName,
  semester,
  onAdd,
}: {
  courseName: string;
  semester: SemesterCode | '';
  onAdd: () => void;
}) {
  return (
    <Tooltip title={semester ? `加入${SEMESTER_LABELS[semester]}` : '加入'}>
      <IconButton
        size="small"
        aria-label={`加入 ${courseName}`}
        onClick={onAdd}
        sx={{
          bgcolor: 'secondary.main',
          color: 'secondary.contrastText',
          borderRadius: 2,
          '&:hover': { bgcolor: 'secondary.dark' },
        }}
      >
        <PlusIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}

export function RemoveCourseActionButton({
  ariaLabel,
  onRemove,
}: {
  ariaLabel: string;
  onRemove: () => void;
}) {
  return (
    <Tooltip title="移出方案">
      <IconButton
        size="small"
        color="error"
        aria-label={ariaLabel}
        onClick={onRemove}
        sx={{ border: 1, borderColor: 'error.main', borderRadius: 2 }}
      >
        <MinusIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
