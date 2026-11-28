import { useDeferredValue, useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  Link,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import { AdvisorRepository, getForeignCourseWeight } from '../../services/advisorRepository';
import { resolveForeignSyllabus } from '../../services/foreignSyllabus';
import { useAdvisor } from '../../store/AdvisorContext';
import { useCompactViewport } from '../../theme/layout';
import { SELECTABLE_SEMESTERS, SEMESTER_LABELS } from '../../types/advisor';
import type { ForeignEntry, ForeignTrackCourse, SemesterCode } from '../../types/advisor';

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

function ForeignCourseDetails({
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

export function ForeignCourseDialog({
  initialCourseId,
  initialCustomEntry,
  onClose,
}: {
  initialCourseId?: string;
  initialCustomEntry?: ForeignEntry;
  onClose: () => void;
}) {
  const { state, dispatch } = useAdvisor();
  const isCompact = useCompactViewport();
  const [query, setQuery] = useState('');
  const [customName, setCustomName] = useState('');
  const [customUni, setCustomUni] = useState('MIT / Stanford');
  const [customSem, setCustomSem] = useState<SemesterCode>('3-1');
  const [detailId, setDetailId] = useState<string | undefined>(initialCourseId);
  const [customEntry, setCustomEntry] = useState<ForeignEntry | undefined>(initialCustomEntry);

  const deferredQuery = useDeferredValue(query);
  const foreignPool = AdvisorRepository.getForeignTrackPool();
  const selectedByCatalogId = useMemo(
    () =>
      new Map(
        state.plan.foreignCourses
          .filter((f) => f.catalogId)
          .map((f) => [f.catalogId!, f]),
      ),
    [state.plan.foreignCourses],
  );

  const activeCatalogCourse = detailId ? AdvisorRepository.getForeignCourseById(detailId) : undefined;
  const activeCustom = !activeCatalogCourse && customEntry
    ? state.plan.foreignCourses.find((f) => f.id === customEntry.id)
    : undefined;
  const inDetail = Boolean(activeCatalogCourse || activeCustom);
  const openedDirectlyToDetail = Boolean(initialCourseId || initialCustomEntry);

  const availableCourses = useMemo(() => {
    const text = deferredQuery.trim().toLowerCase();
    return [...foreignPool]
      .filter((c) => !selectedByCatalogId.has(c.id))
      .filter((c) => {
        if (!text) return true;
        return [c.name, c.originalTitle, c.university, c.organization, c.category, c.instructor, ...c.topics]
          .some((v) => v.toLowerCase().includes(text));
      })
      .sort(
        (a, b) =>
          getForeignCourseWeight(state.preferences, b.id) -
          getForeignCourseWeight(state.preferences, a.id),
      );
  }, [deferredQuery, foreignPool, selectedByCatalogId, state.preferences]);

  const handleAddCatalogCourse = (course: ForeignTrackCourse) => {
    dispatch({
      type: 'ADD_FOREIGN',
      entry: {
        catalogId: course.id,
        name: course.name,
        university: course.university,
        credits: course.credits,
      },
    });
  };

  const handleAddCustomForeign = () => {
    if (!customName.trim()) return;
    dispatch({
      type: 'ADD_FOREIGN',
      entry: {
        name: customName.trim(),
        university: customUni.trim() || '国外高校',
        credits: 3,
        sem: customSem,
      },
    });
    setCustomName('');
    onClose();
  };

  const renderDetailAction = () => {
    if (activeCatalogCourse) {
      const existing = selectedByCatalogId.get(activeCatalogCourse.id);
      if (existing) {
        return (
          <Tooltip title="移出">
            <IconButton
              size="small"
              color="error"
              aria-label="移出国外课"
              onClick={() => dispatch({ type: 'REMOVE_FOREIGN', id: existing.id })}
              sx={{ border: 1, borderColor: 'error.main', borderRadius: 2 }}
            >
              <RemoveRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        );
      }
      return (
        <Tooltip title="加入">
          <IconButton
            size="small"
            aria-label={`加入 ${activeCatalogCourse.name}`}
            onClick={() => handleAddCatalogCourse(activeCatalogCourse)}
            sx={{
              bgcolor: 'secondary.main',
              color: 'secondary.contrastText',
              borderRadius: 2,
              '&:hover': { bgcolor: 'secondary.dark' },
            }}
          >
            <AddRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      );
    }
    if (activeCustom) {
      return (
        <Tooltip title="移出">
          <IconButton
            size="small"
            color="error"
            aria-label="移出国外课"
            onClick={() => {
              dispatch({ type: 'REMOVE_FOREIGN', id: activeCustom.id });
              setCustomEntry(undefined);
            }}
            sx={{ border: 1, borderColor: 'error.main', borderRadius: 2 }}
          >
            <RemoveRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      );
    }
    return null;
  };

  const title = activeCatalogCourse?.name ?? activeCustom?.name ?? '国外课程';

  return (
    <Dialog open onClose={onClose} fullScreen={isCompact} fullWidth maxWidth="md" scroll="paper">
      <DialogTitle
        component="div"
        sx={{ py: 1.35, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0, flex: 1 }}>
          {inDetail && !openedDirectlyToDetail && (
            <Tooltip title="返回">
              <IconButton
                size="small"
                aria-label="返回列表"
                onClick={() => {
                  setDetailId(undefined);
                  setCustomEntry(undefined);
                }}
              >
                <ArrowBackRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Typography variant="h6" noWrap title={title} sx={{ minWidth: 0 }}>
            {title}
          </Typography>
          {inDetail && <Box sx={{ flexShrink: 0 }}>{renderDetailAction()}</Box>}
        </Stack>
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flexShrink: 0 }}>
          <Tooltip title="关闭">
            <IconButton size="small" aria-label="关闭" onClick={onClose}>
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </DialogTitle>

      <DialogContent dividers sx={{ overflowX: 'hidden' }}>
        {inDetail ? (() => {
          const selectedEntry = activeCatalogCourse ? selectedByCatalogId.get(activeCatalogCourse.id) : undefined;
          const activeEntry = selectedEntry ?? activeCustom;
          return (
            <ForeignCourseDetails
              course={activeCatalogCourse}
              customEntry={activeCustom}
              planCredits={selectedEntry?.credits}
              planSem={activeEntry ? (activeEntry.sem ?? activeCatalogCourse?.recommendedSem ?? '3-1') : undefined}
              onChangeSem={
                activeEntry
                  ? (sem) => dispatch({ type: 'UPDATE_FOREIGN', id: activeEntry.id, patch: { sem } })
                  : undefined
              }
            />
          );
        })() : (
          <>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              sx={{ mb: 1.5 }}
            >
              <TextField
                size="small"
                label="高校"
                value={customUni}
                onChange={(e) => setCustomUni(e.target.value)}
                sx={{ width: { xs: '100%', sm: 155 }, flexShrink: 0 }}
              />
              <TextField
                size="small"
                select
                label="学期"
                value={customSem}
                onChange={(e) => setCustomSem(e.target.value as SemesterCode)}
                sx={{ width: { xs: '100%', sm: 112 }, flexShrink: 0 }}
              >
                {SELECTABLE_SEMESTERS.map((sem) => (
                  <MenuItem key={sem} value={sem}>{SEMESTER_LABELS[sem]}</MenuItem>
                ))}
              </TextField>
              <Stack direction="row" spacing={1} sx={{ flex: 1, minWidth: 0 }}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="自定义课程名称"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                />
                <Tooltip title="自定义添加">
                  <span>
                    <IconButton
                      color="secondary"
                      aria-label="自定义添加"
                      onClick={handleAddCustomForeign}
                      disabled={!customName.trim()}
                      sx={{
                        border: 1,
                        borderColor: customName.trim() ? 'secondary.main' : 'divider',
                        borderRadius: 2,
                        minWidth: 40,
                        minHeight: 40,
                        flexShrink: 0,
                      }}
                    >
                      <AddRoundedIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </Stack>

            <Divider sx={{ mb: 1.25 }} />

            <Typography display="block" variant="caption" color="text.secondary" sx={{ mb: 0.75 }}>
              {availableCourses.length > 0 ? `${availableCourses.length} 门可选` : '无匹配课程'}
            </Typography>

            <TextField
              size="small"
              fullWidth
              placeholder="搜索课名 / 院校 / 方向"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              sx={{ mb: 1.25 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                },
              }}
            />

            {availableCourses.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
                {foreignPool.every((c) => selectedByCatalogId.has(c.id))
                  ? '已全部添加，可在上方自定义输入。'
                  : '无符合条件的课程。'}
              </Typography>
            ) : (
              <Stack spacing={0.75}>
                {availableCourses.map((c) => {
                  const summary = [
                    c.university,
                    c.organization !== c.university ? c.organization : null,
                    `${c.credits} cr`,
                    SEMESTER_LABELS[c.recommendedSem],
                  ].filter(Boolean).join(' · ');
                  return (
                  <Paper key={c.id} variant="outlined" sx={{ p: 1.1 }}>
                    <Stack direction="row" alignItems="center" gap={0.8}>
                      <Box
                        onClick={() => setDetailId(c.id)}
                        sx={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                      >
                        <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
                          <Typography variant="body2" fontWeight={700} noWrap title={c.name} sx={{ maxWidth: '100%' }}>
                            {c.name}
                          </Typography>
                          <Chip
                            size="small"
                            label={c.category}
                            sx={{ height: 18, fontSize: 10, flexShrink: 0 }}
                          />
                        </Stack>
                        <Typography display="block" noWrap variant="caption" color="text.secondary">
                          {summary}
                        </Typography>
                      </Box>
                      <Stack direction="row" alignItems="center" spacing={0.6} sx={{ flexShrink: 0 }}>
                        <Tooltip title="详情">
                          <IconButton
                            size="small"
                            aria-label={`查看 ${c.name}`}
                            onClick={() => setDetailId(c.id)}
                          >
                            <InfoOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="加入">
                          <IconButton
                            size="small"
                            aria-label={`加入 ${c.name}`}
                            onClick={() => handleAddCatalogCourse(c)}
                            sx={{
                              bgcolor: 'secondary.main',
                              color: 'secondary.contrastText',
                              borderRadius: 2,
                              '&:hover': { bgcolor: 'secondary.dark' },
                            }}
                          >
                            <AddRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </Stack>
                  </Paper>
                  );
                })}
              </Stack>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
