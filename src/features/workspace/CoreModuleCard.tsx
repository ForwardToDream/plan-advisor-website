import React, { lazy, Suspense, useMemo, useState } from 'react';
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
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useAdvisor } from '../../store/AdvisorContext';
import { AdvisorRepository } from '../../services/advisorRepository';
import { loadSchoolCourseDialog, preloadSchoolDetail } from '../../services/prefetchManager';
import { InfoTooltip } from '../../components/InfoTooltip';
import { CARD_CONTENT_SX, useCompactViewport } from '../../theme/layout';
import { SEMESTER_LABELS } from '../../types/advisor';
import {
  computeCoreCredits,
  CORE_CREDIT_CAP,
  FIXED_CORE_COURSES,
  normalizeSelectedCoreIds,
} from '../../services/smartSolver';

const SchoolCourseDialog = lazy(() =>
  loadSchoolCourseDialog().then((m) => ({ default: m.SchoolCourseDialog })),
);

/** Major core course selector including fixed completed courses and PDF core electives. */
export const CoreModuleCard: React.FC = React.memo(() => {
  const { state, dispatch } = useAdvisor();
  const isCompact = useCompactViewport();
  const [expanded, setExpanded] = useState(false);
  const [detailCode, setDetailCode] = useState<string | null>(null);

  const cores = AdvisorRepository.getImCoreCourses();
  const normalizedSelected = useMemo(
    () => new Set(normalizeSelectedCoreIds(state.plan.selectedCoreIds)),
    [state.plan.selectedCoreIds],
  );
  const visibleCores = useMemo(() => {
    if (expanded) return cores;
    const minSlots = isCompact ? 1 : 3;
    const selectedIds = new Set(cores.filter((c) => normalizedSelected.has(c.id)).map((c) => c.id));
    const targetCount = Math.max(minSlots, selectedIds.size);
    let remainingUnselectedSlots = Math.max(0, targetCount - selectedIds.size);
    return cores.filter((core) => {
      if (selectedIds.has(core.id)) return true;
      if (remainingUnselectedSlots > 0) {
        remainingUnselectedSlots -= 1;
        return true;
      }
      return false;
    });
  }, [cores, expanded, isCompact, normalizedSelected]);
  const selectedSchoolCodes = useMemo(
    () => new Set(state.plan.schoolCourseCodes),
    [state.plan.schoolCourseCodes],
  );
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
          {FIXED_CORE_COURSES.map((fixed) => (
            <Box
              key={fixed.code}
              sx={{
                px: { xs: 1.25, sm: 1.4 },
                py: { xs: 1.1, sm: 1.2 },
                borderRadius: 2,
                border: 1.5,
                borderColor: 'primary.main',
                bgcolor: 'action.selected',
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
                    color="primary.main"
                    sx={{ lineHeight: 1.3, fontSize: { xs: 13, sm: 13.5 }, wordBreak: 'break-word' }}
                  >
                    {fixed.name}
                  </Typography>
                  <Chip
                    size="small"
                    label="已完成"
                    color="primary"
                    variant="outlined"
                    sx={{ height: 18, fontSize: 10, flexShrink: 0 }}
                  />
                </Stack>

                <Stack direction="row" alignItems="center" spacing={0.65} flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    label={`${fixed.credits} cr`}
                    color="primary"
                    variant="filled"
                    sx={{ height: 20, fontSize: 10.5, fontFamily: 'monospace', fontWeight: 800 }}
                  />
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: 11 }}>
                    {fixed.termLabel} · {fixed.lecHrs}h
                  </Typography>
                </Stack>
              </Stack>

              <Stack direction="row" alignItems="center" spacing={0.25} sx={{ flexShrink: 0 }}>
                <Tooltip title="详情">
                  <IconButton
                    size="small"
                    aria-label={`查看 ${fixed.name} 详情`}
                    onClick={() => setDetailCode(fixed.code)}
                    onPointerEnter={() => preloadSchoolDetail(fixed.code)}
                    onFocus={() => preloadSchoolDetail(fixed.code)}
                  >
                    <InfoOutlinedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <InfoTooltip title={`已完成核心课，固定计入 ${fixed.credits} 学分`}>
                  <span>
                    <Checkbox
                      size="small"
                      checked
                      disabled
                      inputProps={{ 'aria-label': `已完成 ${fixed.name}（固定计入）` }}
                      sx={{ p: 0.5 }}
                    />
                  </span>
                </InfoTooltip>
              </Stack>
            </Box>
          ))}

          {visibleCores.map((core) => {
            const selected = normalizedSelected.has(core.id);
            const inSchoolPlan = !selected && selectedSchoolCodes.has(core.code);
            const wouldExceed =
              !selected && Number((coreCredits + core.credits).toFixed(2)) > CORE_CREDIT_CAP;
            const isDisabled = inSchoolPlan || wouldExceed;
            const semText = (core.sems ?? [core.sem]).map((s) => SEMESTER_LABELS[s]).join('/');

            const checkboxControl = (
              <Checkbox
                size="small"
                checked={selected}
                disabled={isDisabled}
                onChange={() => {
                  if (!isDisabled || selected) {
                    dispatch({ type: 'TOGGLE_CORE', coreId: core.id });
                  }
                }}
                inputProps={{ 'aria-label': `选择 ${core.name}` }}
                sx={{ p: 0.5 }}
              />
            );

            const disabledReason = inSchoolPlan
              ? '已在校内课中选中，移出后可选为核心课'
              : `已达 ${CORE_CREDIT_CAP} 学分上限（当前 ${coreCredits} cr，余 ${remainingCap} cr）`;

            return (
              <Box
                key={core.id}
                sx={{
                  px: { xs: 1.25, sm: 1.4 },
                  py: { xs: 1.1, sm: 1.2 },
                  borderRadius: 2,
                  border: 1.5,
                  borderStyle: isDisabled ? 'dashed' : 'solid',
                  borderColor: selected ? 'primary.main' : 'divider',
                  bgcolor: selected ? 'action.selected' : 'background.default',
                  opacity: isDisabled ? 0.56 : 1,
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
                      {core.name}
                    </Typography>
                    {core.isGradBridging && (
                      <Chip
                        size="small"
                        label="本研衔接"
                        color={selected ? 'primary' : 'default'}
                        variant="outlined"
                        sx={{ height: 18, fontSize: 10, flexShrink: 0 }}
                      />
                    )}
                    {inSchoolPlan && (
                      <Chip
                        size="small"
                        label="已选校内课"
                        color="info"
                        variant="outlined"
                        sx={{ height: 18, fontSize: 10, flexShrink: 0 }}
                      />
                    )}
                  </Stack>

                  <Stack direction="row" alignItems="center" spacing={0.65} flexWrap="wrap" useFlexGap>
                    <Chip
                      size="small"
                      label={`${core.credits} cr`}
                      color={selected ? 'primary' : 'default'}
                      variant={selected ? 'filled' : 'outlined'}
                      sx={{ height: 20, fontSize: 10.5, fontFamily: 'monospace', fontWeight: 800 }}
                    />
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: 11 }}>
                      {semText}
                      {core.lecHrs !== null ? ` · ${core.lecHrs}h` : ''}
                    </Typography>
                  </Stack>
                </Stack>

                <Stack direction="row" alignItems="center" spacing={0.25} sx={{ flexShrink: 0 }}>
                  <Tooltip title="详情">
                    <IconButton
                      size="small"
                      aria-label={`查看 ${core.name} 详情`}
                      onClick={() => setDetailCode(core.code)}
                      onPointerEnter={() => preloadSchoolDetail(core.code)}
                      onFocus={() => preloadSchoolDetail(core.code)}
                    >
                      <InfoOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {isDisabled ? (
                    <InfoTooltip title={disabledReason}>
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

        {(cores.length > visibleCores.length || expanded) && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 0.75 }}>
            <Tooltip title={expanded ? '收起' : '展开全部'}>
              <IconButton
                size="small"
                aria-label={expanded ? '收起核心课列表' : '展开全部核心课'}
                aria-expanded={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                sx={{ color: 'text.secondary' }}
              >
                <ExpandMoreRoundedIcon
                  fontSize="small"
                  sx={{
                    transition: 'transform 0.18s ease',
                    transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                  }}
                />
              </IconButton>
            </Tooltip>
          </Box>
        )}

        {detailCode && (
          <Suspense fallback={null}>
            <SchoolCourseDialog
              initialCode={detailCode}
              onClose={() => setDetailCode(null)}
            />
          </Suspense>
        )}
      </CardContent>
    </Card>
  );
});
