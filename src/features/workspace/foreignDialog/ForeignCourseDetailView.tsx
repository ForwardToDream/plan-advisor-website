import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Box,
  Chip,
  IconButton,
  MenuItem,
  Select,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  AssessmentIcon,
  ClockHoursIcon,
  ExternalLinkIcon,
  InstructorIcon,
  PlatformIcon,
  SyllabusDocIcon,
  TranslateTitleIcon,
} from '../../../components/AppIcons';
import { InfoTooltip } from '../../../components/InfoTooltip';
import { resolveForeignSyllabus } from '../../../services/foreignSyllabus';
import { SELECTABLE_SEMESTERS, SEMESTER_LABELS } from '../../../types/advisor';
import type { ForeignEntry, ForeignTrackCourse, SemesterCode } from '../../../types/advisor';
import { ForeignCreditSlider, normalizeForeignCreditStep } from './ForeignCreditSlider';

function SemesterSelectInline({
  value,
  onChange,
}: {
  value: SemesterCode;
  onChange: (sem: SemesterCode) => void;
}) {
  return (
    <Select
      size="small"
      variant="standard"
      disableUnderline
      value={value}
      inputProps={{ 'aria-label': '授课学期' }}
      onChange={(e) => onChange(e.target.value as SemesterCode)}
      sx={{
        fontSize: 13.5,
        color: 'text.secondary',
        '& .MuiSelect-select': { py: 0, pr: '20px !important' },
      }}
    >
      {SELECTABLE_SEMESTERS.map((sem) => (
        <MenuItem key={sem} value={sem} sx={{ fontSize: 13 }}>
          {SEMESTER_LABELS[sem]}
        </MenuItem>
      ))}
    </Select>
  );
}

const DraftMark: React.FC = () => (
  <Box component="sup" sx={{ ml: 0.25, color: 'text.secondary', fontWeight: 700, fontSize: 11 }}>
    *
  </Box>
);

function MetaIconRow({
  icon,
  tooltip,
  value,
  isDraft = false,
  fullWidth = false,
}: {
  icon: ReactNode;
  tooltip: string;
  value: string;
  isDraft?: boolean;
  fullWidth?: boolean;
}) {
  return (
    <Stack
      direction="row"
      alignItems="flex-start"
      spacing={0.85}
      sx={{ minWidth: 0, ...(fullWidth && { gridColumn: { xs: '1', sm: '1 / -1' } }) }}
    >
      <InfoTooltip title={tooltip} arrow placement="top">
        <Box
          component="span"
          aria-label={tooltip}
          sx={{
            color: 'text.secondary',
            display: 'inline-flex',
            alignItems: 'center',
            mt: '2px',
            flexShrink: 0,
            cursor: 'help',
          }}
        >
          {icon}
        </Box>
      </InfoTooltip>
      <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.45 }}>
        {value}
        {isDraft && <DraftMark />}
      </Typography>
    </Stack>
  );
}

export function ForeignCourseDetails({
  course,
  customEntry,
  planCredits,
  planSem,
  onChangeCredits,
  onChangeSem,
  removeAction,
}: {
  course?: ForeignTrackCourse;
  customEntry?: ForeignEntry;
  planCredits?: number;
  planSem?: SemesterCode;
  onChangeCredits?: (credits: number) => void;
  onChangeSem?: (sem: SemesterCode) => void;
  removeAction?: ReactNode;
}) {
  const baseCredits = normalizeForeignCreditStep(planCredits ?? course?.credits ?? customEntry?.credits ?? 3);
  const [draftCredits, setDraftCredits] = useState<number | null>(null);

  useEffect(() => {
    setDraftCredits(null);
  }, [course?.id, customEntry?.id, planCredits]);

  const shownCredits = draftCredits ?? baseCredits;

  if (!course && customEntry) {
    return (
      <Stack spacing={1.35}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <Chip size="small" color="secondary" variant="outlined" label={customEntry.university || '国外高校'} />
            <Chip
              size="small"
              color="secondary"
              variant="outlined"
              label={
                <>
                  {shownCredits} cr
                  <DraftMark />
                </>
              }
              title={`认定学分 · ${Math.round(shownCredits * 16)} 学时`}
              sx={{ fontFamily: 'monospace', fontWeight: 700, height: 22 }}
            />
            {onChangeSem && (
              <SemesterSelectInline value={planSem ?? '3-1'} onChange={onChangeSem} />
            )}
          </Stack>
          {onChangeCredits && (
            <ForeignCreditSlider
              ariaLabel="认定学分"
              value={shownCredits}
              onDraftChange={setDraftCredits}
              onCommit={(next) => {
                setDraftCredits(null);
                onChangeCredits(next);
              }}
              width={104}
            />
          )}
        </Stack>
        <Typography variant="body2" color="text.secondary">
          自定义国外新建课（需按附件 4 附课程大纲，约 {Math.round(shownCredits * 16)} 学时）。
        </Typography>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={1}
          sx={{ pt: 0.75, borderTop: 1, borderColor: 'divider' }}
        >
          <Typography variant="caption" color="text.secondary">
            * 本地拟定
          </Typography>
          {removeAction && <Box sx={{ flexShrink: 0 }}>{removeAction}</Box>}
        </Stack>
      </Stack>
    );
  }
  if (!course) return null;
  const syllabus = resolveForeignSyllabus(course);

  return (
    <Stack spacing={1.45}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.85} sx={{ minWidth: 0 }}>
          <Chip size="small" color="secondary" variant="outlined" label={course.university} />
          {course.organization !== course.university && (
            <Typography variant="body2" color="text.secondary">
              {course.organization}
            </Typography>
          )}
          <Chip size="small" label={course.category} />
          {onChangeSem ? (
            <SemesterSelectInline value={planSem ?? course.recommendedSem} onChange={onChangeSem} />
          ) : (
            <Typography variant="body2" color="text.secondary">
              {SEMESTER_LABELS[course.recommendedSem]}
            </Typography>
          )}
          {course.url && (
            <Tooltip title="课程主页">
              <IconButton
                component="a"
                href={course.url}
                target="_blank"
                rel="noreferrer"
                size="small"
                aria-label="课程主页"
              >
                <ExternalLinkIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {syllabus.sourceUrl && (
            <Tooltip title={syllabus.term ? `官方资料 · ${syllabus.term}` : '官方资料'}>
              <IconButton
                component="a"
                href={syllabus.sourceUrl}
                target="_blank"
                rel="noreferrer"
                size="small"
                aria-label="官方资料"
              >
                <SyllabusDocIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>

        <Stack direction="row" alignItems="center" spacing={0.85} sx={{ flexShrink: 0 }}>
          {onChangeCredits && (
            <ForeignCreditSlider
              ariaLabel="认定学分"
              value={shownCredits}
              onDraftChange={setDraftCredits}
              onCommit={(next) => {
                setDraftCredits(null);
                onChangeCredits(next);
              }}
              width={100}
            />
          )}
          <Chip
            size="small"
            color="secondary"
            variant="outlined"
            label={
              <>
                {shownCredits} cr
                <DraftMark />
              </>
            }
            title="本地拟认定学分"
            sx={{ fontFamily: 'monospace', fontWeight: 700, height: 22 }}
          />
        </Stack>
      </Stack>

      <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
        {syllabus.summary.value}
        {syllabus.summary.source === 'localDraft' && <DraftMark />}
      </Typography>

      {syllabus.topics.value.length > 0 && (
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75}>
          {syllabus.topics.value.map((topic) => (
            <Chip key={topic} size="small" variant="outlined" label={topic} />
          ))}
          {syllabus.topics.source === 'localDraft' && (
            <Typography component="sup" variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              *
            </Typography>
          )}
        </Stack>
      )}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: '8px 16px',
        }}
      >
        <MetaIconRow
          icon={<TranslateTitleIcon fontSize="small" />}
          tooltip="英文原名"
          value={course.originalTitle}
          fullWidth
        />
        <MetaIconRow
          icon={<InstructorIcon fontSize="small" />}
          tooltip={syllabus.instructor.source === 'official' ? '主讲教师' : '主讲教师*'}
          value={syllabus.instructor.value}
          isDraft={syllabus.instructor.source === 'localDraft'}
        />
        <MetaIconRow
          icon={<PlatformIcon fontSize="small" />}
          tooltip="开课平台"
          value={course.platform}
        />
        <MetaIconRow
          icon={<ClockHoursIcon fontSize="small" />}
          tooltip={syllabus.hours.source === 'official' ? '原课学时安排' : '学时构成*'}
          value={syllabus.hours.value}
          isDraft={syllabus.hours.source === 'localDraft'}
        />
        <MetaIconRow
          icon={<AssessmentIcon fontSize="small" />}
          tooltip={syllabus.assessment.source === 'official' ? '考核方式' : '考核方式*'}
          value={syllabus.assessment.value}
          isDraft={syllabus.assessment.source === 'localDraft'}
        />
      </Box>

      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        sx={{ pt: 0.75, borderTop: 1, borderColor: 'divider' }}
      >
        <Typography variant="caption" color="text.secondary">
          * 本地拟定{syllabus.term ? ` · ${syllabus.term}` : ''}
        </Typography>
        {removeAction && <Box sx={{ flexShrink: 0 }}>{removeAction}</Box>}
      </Stack>
    </Stack>
  );
}
