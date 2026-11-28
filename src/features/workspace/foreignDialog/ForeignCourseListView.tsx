import { useDeferredValue, useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import { AdvisorRepository, getForeignCourseWeight } from '../../../services/advisorRepository';
import { useAdvisor } from '../../../store/AdvisorContext';
import { SELECTABLE_SEMESTERS, SEMESTER_LABELS } from '../../../types/advisor';
import type { ForeignTrackCourse, SemesterCode } from '../../../types/advisor';

interface ForeignCourseListViewProps {
  selectedSemester: SemesterCode | '';
  onSelectDetail: (catalogId: string) => void;
  onClose: () => void;
}

/** Searchable foreign course picker & custom entry form inside the unified course dialog. */
export function ForeignCourseListView({
  selectedSemester,
  onSelectDetail,
  onClose,
}: ForeignCourseListViewProps) {
  const { state, dispatch } = useAdvisor();
  const [query, setQuery] = useState('');
  const [customName, setCustomName] = useState('');
  const [customUni, setCustomUni] = useState('MIT / Stanford');
  const [customSem, setCustomSem] = useState<SemesterCode>(selectedSemester || '3-1');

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
        ...(selectedSemester ? { sem: selectedSemester } : {}),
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

  return (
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
              SEMESTER_LABELS[selectedSemester || c.recommendedSem],
            ].filter(Boolean).join(' · ');
            return (
              <Paper key={c.id} variant="outlined" sx={{ p: 1.1 }}>
                <Stack direction="row" alignItems="center" gap={0.8}>
                  <Box
                    onClick={() => onSelectDetail(c.id)}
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
                        onClick={() => onSelectDetail(c.id)}
                      >
                        <InfoOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={selectedSemester ? `加入${SEMESTER_LABELS[selectedSemester]}` : '加入'}>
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
  );
}
