import {
  Box,
  Chip,
  IconButton,
  Link,
  MenuItem,
  Select,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { resolveForeignSyllabus } from '../../../services/foreignSyllabus';
import { SELECTABLE_SEMESTERS, SEMESTER_LABELS } from '../../../types/advisor';
import type { ForeignEntry, ForeignTrackCourse, SemesterCode } from '../../../types/advisor';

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
        fontSize: 14,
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

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'contents' }}>
      <Typography component="dt" variant="caption" color="text.secondary" sx={{ alignSelf: 'start' }}>
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
        {value}
      </Typography>
    </Box>
  );
}

export function ForeignCourseDetails({
  course,
  customEntry,
  planCredits,
  planSem,
  onChangeSem,
}: {
  course?: ForeignTrackCourse;
  customEntry?: ForeignEntry;
  planCredits?: number;
  planSem?: SemesterCode;
  onChangeSem?: (sem: SemesterCode) => void;
}) {
  if (!course && customEntry) {
    return (
      <Stack spacing={1.25}>
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
          <Chip size="small" color="secondary" variant="outlined" label={customEntry.university || '国外高校'} />
          <Typography variant="body2" color="text.secondary">
            本地拟认定 {customEntry.credits} 学分 · {Math.round(customEntry.credits * 16)} 学时
          </Typography>
          {onChangeSem && (
            <>
              <Typography variant="body2" color="text.secondary">·</Typography>
              <SemesterSelectInline value={planSem ?? '3-1'} onChange={onChangeSem} />
            </>
          )}
        </Stack>
        <Typography variant="body2" color="text.secondary">
          自定义国外新建课（需按附件 4 附课程大纲）。
        </Typography>
      </Stack>
    );
  }
  if (!course) return null;
  const syllabus = resolveForeignSyllabus(course);

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
        <Chip size="small" color="secondary" variant="outlined" label={course.university} />
        {course.organization !== course.university && (
          <Typography variant="body2" color="text.secondary">
            {course.organization}
          </Typography>
        )}
        <Chip size="small" label={course.category} />
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Typography variant="body2" color="text.secondary">
            本地拟认定 {planCredits ?? course.credits} 学分 ·
          </Typography>
          {onChangeSem ? (
            <SemesterSelectInline value={planSem ?? course.recommendedSem} onChange={onChangeSem} />
          ) : (
            <Typography variant="body2" color="text.secondary">
              {SEMESTER_LABELS[course.recommendedSem]}
            </Typography>
          )}
        </Stack>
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
              <OpenInNewRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>

      {syllabus.sourceUrl && (
        <Typography variant="caption" color="text.secondary">
          <Link href={syllabus.sourceUrl} target="_blank" rel="noreferrer">官方资料</Link>
          {syllabus.term && ` · ${syllabus.term}`}
        </Typography>
      )}
      <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
        {syllabus.summary.source === 'localDraft' && '本地拟定简介 · '}
        {syllabus.summary.value}
      </Typography>

      {syllabus.topics.value.length > 0 && (
        <Stack spacing={0.5}>
          {syllabus.topics.source === 'localDraft' && (
            <Typography variant="caption" color="text.secondary">本地拟定主题</Typography>
          )}
          <Stack direction="row" flexWrap="wrap" gap={0.75}>
            {syllabus.topics.value.map((topic) => (
              <Chip key={topic} size="small" variant="outlined" label={topic} />
            ))}
          </Stack>
        </Stack>
      )}

      <Box
        component="dl"
        sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '6px 14px', m: 0 }}
      >
        <DetailRow label="英文原名" value={course.originalTitle} />
        <DetailRow label={syllabus.instructor.source === 'official' ? '主讲教师' : '主讲教师（本地拟定）'} value={syllabus.instructor.value} />
        <DetailRow label={syllabus.hours.source === 'official' ? '原课学时安排' : '学时构成（本地拟定）'} value={syllabus.hours.value} />
        <DetailRow label="开课平台" value={course.platform} />
        <DetailRow label={syllabus.assessment.source === 'official' ? '考核方式' : '考核方式（本地拟定）'} value={syllabus.assessment.value} />
      </Box>
    </Stack>
  );
}
