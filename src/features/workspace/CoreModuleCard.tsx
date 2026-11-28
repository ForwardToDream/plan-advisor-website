import React, { lazy, Suspense, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Checkbox,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useAdvisor } from '../../store/AdvisorContext';
import { AdvisorRepository } from '../../services/advisorRepository';
import { loadSchoolCourseDialog, preloadSchoolDetail } from '../../services/prefetchManager';
import { InfoTooltip } from '../../components/InfoTooltip';
import { CARD_CONTENT_SX } from '../../theme/layout';
import { SEMESTER_LABELS } from '../../types/advisor';
import type { ImCoreCourse } from '../../types/advisor';
import {
  computeCoreCredits,
  CORE_CREDIT_CAP,
  normalizeSelectedCoreIds,
  resolveCoreCourse,
} from '../../services/smartSolver';

const SchoolCourseDialog = lazy(() =>
  loadSchoolCourseDialog().then((m) => ({ default: m.SchoolCourseDialog })),
);

export const CoreModuleCard: React.FC = React.memo(() => {
  const { state, dispatch } = useAdvisor();
  const [detailCore, setDetailCore] = useState<ImCoreCourse | null>(null);

  const cores = AdvisorRepository.getImCoreCourses();
  const normalizedSelected = new Set(normalizeSelectedCoreIds(state.plan.selectedCoreIds));
  const coreCredits = computeCoreCredits(state.plan.selectedCoreIds);
  const remainingCap = Number((CORE_CREDIT_CAP - coreCredits).toFixed(2));

  return (
    <Card sx={{ minWidth: 0, width: '100%' }}>
      <CardContent sx={CARD_CONTENT_SX}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={1}
          sx={{ mb: 1.5 }}
        >
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <Typography variant="subtitle1" sx={{ fontSize: { xs: 15, sm: 16 } }}>
              专业核心课
            </Typography>
            <Chip
              size="small"
              label={`${coreCredits} / ${CORE_CREDIT_CAP}`}
              color={coreCredits > CORE_CREDIT_CAP ? 'error' : 'primary'}
              sx={{ fontFamily: 'monospace', fontWeight: 800, height: 24 }}
            />
          </Stack>
        </Stack>

        {/* All 8 core entries preserved with explicit detail icon + checkbox and dual identity */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(2, minmax(0, 1fr))',
            },
            gap: { xs: 1, sm: 1.2 },
          }}
        >
          {cores.map((core) => {
            const selected = normalizedSelected.has(core.id);
            const resolved = resolveCoreCourse(core);
            const wouldExceed =
              !selected && Number((coreCredits + resolved.credits).toFixed(2)) > CORE_CREDIT_CAP;

            const checkboxControl = (
              <Checkbox
                size="small"
                checked={selected}
                disabled={wouldExceed}
                onChange={() => {
                  if (!wouldExceed || selected) {
                    dispatch({ type: 'TOGGLE_CORE', coreId: core.id });
                  }
                }}
                inputProps={{ 'aria-label': `选择 ${core.name}` }}
                sx={{ p: 0.5 }}
              />
            );

            return (
              <Box
                key={core.id}
                sx={{
                  px: { xs: 1.25, sm: 1.4 },
                  py: { xs: 1.1, sm: 1.2 },
                  borderRadius: 2,
                  border: 1.5,
                  borderStyle: wouldExceed ? 'dashed' : 'solid',
                  borderColor: selected ? 'primary.main' : 'divider',
                  bgcolor: selected ? 'action.selected' : 'background.default',
                  opacity: wouldExceed ? 0.56 : 1,
                  transition: 'border-color 0.14s ease, background-color 0.14s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 0.75,
                  minWidth: 0,
                }}
              >
                <Stack spacing={0.45} sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={0.55} rowGap={0.25}>
                    <Typography
                      variant="body2"
                      fontWeight={700}
                      color={selected ? 'primary.main' : 'text.primary'}
                      sx={{ lineHeight: 1.3, fontSize: { xs: 13, sm: 13.5 }, wordBreak: 'break-word' }}
                    >
                      {resolved.name}
                    </Typography>
                    <Typography variant="caption" color="text.disabled" sx={{ lineHeight: 1.3 }}>
                      ·
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ lineHeight: 1.3, wordBreak: 'break-word' }}
                    >
                      {core.name}
                    </Typography>
                    {resolved.mergedGroupId && (
                      <Chip
                        size="small"
                        label="合修"
                        color={selected ? 'primary' : 'default'}
                        variant="outlined"
                        sx={{ height: 18, fontSize: 10, flexShrink: 0 }}
                      />
                    )}
                  </Stack>

                  <Stack direction="row" alignItems="center" spacing={0.65} flexWrap="wrap" useFlexGap>
                    <Chip
                      size="small"
                      label={`${resolved.credits} cr`}
                      color={selected ? 'primary' : 'default'}
                      variant={selected ? 'filled' : 'outlined'}
                      sx={{ height: 20, fontSize: 10.5, fontFamily: 'monospace', fontWeight: 800 }}
                    />
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: 11 }}>
                      {SEMESTER_LABELS[resolved.sem]}
                      {resolved.lecHrs !== null ? ` · ${resolved.lecHrs}h` : ''}
                    </Typography>
                  </Stack>
                </Stack>

                <Stack direction="row" alignItems="center" spacing={0.25} sx={{ flexShrink: 0 }}>
                  <Tooltip title="详情">
                    <IconButton
                      size="small"
                      aria-label={`查看 ${resolved.name} 详情`}
                      onClick={() => setDetailCore(core)}
                      onPointerEnter={() => preloadSchoolDetail(resolved.code)}
                      onFocus={() => preloadSchoolDetail(resolved.code)}
                    >
                      <InfoOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {wouldExceed ? (
                    <InfoTooltip
                      title={`已达 ${CORE_CREDIT_CAP} 学分上限（当前 ${coreCredits} cr，余 ${remainingCap} cr）`}
                    >
                      <span>{checkboxControl}</span>
                    </InfoTooltip>
                  ) : (
                    checkboxControl
                  )}
                </Stack>
              </Box>
            );
          })}
        </Box>

        {detailCore && (
          <Suspense fallback={null}>
            <SchoolCourseDialog
              initialCode={resolveCoreCourse(detailCore).code}
              coreCourse={detailCore}
              onClose={() => setDetailCore(null)}
            />
          </Suspense>
        )}
      </CardContent>
    </Card>
  );
});
