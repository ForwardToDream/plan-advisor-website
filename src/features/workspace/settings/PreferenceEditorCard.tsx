import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  IconButton,
  InputAdornment,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import { useAdvisor } from '../../../store/AdvisorContext';
import {
  AdvisorRepository,
  getForeignCourseWeight,
  getSchoolCourseWeight,
} from '../../../services/advisorRepository';
import {
  defaultProjectTitle,
  isCoreManagedCourseCode,
} from '../../../services/smartSolver';
import { SEMESTER_LABELS } from '../../../types/advisor';
import type { UserPreferences } from '../../../types/advisor';
import { getFutureImTagStyles } from '../../../theme/advisorTheme';
import { CARD_CONTENT_SX } from '../../../theme/layout';
import { CommitSlider } from '../../../components/CommitSlider';
import { WeightSliderRow } from './WeightSliderRow';

type PrefTab = 'goals' | 'school' | 'foreign' | 'core';
type SchoolFilter = 'all' | 'required' | 'elective';

interface GoalSliderSpec {
  label: string;
  ariaLabel: string;
  min: number;
  max: number;
  step: number;
  getValue: (prefs: UserPreferences) => number;
  update: (prev: UserPreferences, val: number) => UserPreferences;
}

const GOAL_SLIDERS: readonly GoalSliderSpec[] = [
  {
    label: '项目制',
    ariaLabel: '项目制数量',
    min: 1,
    max: 5,
    step: 1,
    getValue: (p) => Math.min(5, Math.max(1, p.goals.projects.length)),
    update: (prev, val) => {
      const targetLen = Math.min(5, Math.max(1, val));
      const nextProjects = Array.from({ length: targetLen }, (_, idx) => {
        const existing = prev.goals.projects[idx];
        return existing ?? { title: defaultProjectTitle(idx + 1), credits: 6 };
      });
      return {
        ...prev,
        goals: { ...prev.goals, projects: nextProjects },
      };
    },
  },
  {
    label: '国外课',
    ariaLabel: '国外课数量',
    min: 0,
    max: 6,
    step: 1,
    getValue: (p) => Math.min(6, Math.max(0, p.goals.foreignSelection.targetCount)),
    update: (prev, val) => ({
      ...prev,
      goals: {
        ...prev.goals,
        foreignSelection: { ...prev.goals.foreignSelection, targetCount: val },
      },
    }),
  },
  {
    label: '大四避让',
    ariaLabel: '大四避让惩罚',
    min: 0,
    max: 400,
    step: 20,
    getValue: (p) => p.goals.seniorYearAvoidance.perCoursePenalty,
    update: (prev, val) => ({
      ...prev,
      goals: {
        ...prev.goals,
        seniorYearAvoidance: { ...prev.goals.seniorYearAvoidance, perCoursePenalty: val },
      },
    }),
  },
  {
    label: '暑期充实',
    ariaLabel: '暑期充实奖励',
    min: 0,
    max: 100,
    step: 5,
    getValue: (p) => p.goals.summerFill.creditBonus,
    update: (prev, val) => ({
      ...prev,
      goals: {
        ...prev.goals,
        summerFill: { ...prev.goals.summerFill, creditBonus: val },
      },
    }),
  },
  {
    label: '学期均衡',
    ariaLabel: '学期均衡惩罚',
    min: 0,
    max: 60,
    step: 4,
    getValue: (p) => p.goals.mainSemesterBalance.variancePenalty,
    update: (prev, val) => ({
      ...prev,
      goals: {
        ...prev.goals,
        mainSemesterBalance: { ...prev.goals.mainSemesterBalance, variancePenalty: val },
      },
    }),
  },
  {
    label: '非通用权',
    ariaLabel: '非通用默认权重',
    min: 0,
    max: 50,
    step: 1,
    getValue: (p) => p.nonGeneralDefaultWeight,
    update: (prev, val) => ({
      ...prev,
      nonGeneralDefaultWeight: val,
    }),
  },
];

const GoalSliderRow: React.FC<{
  label: string;
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onCommit: (next: number) => void;
}> = React.memo(({ label, ariaLabel, value, min, max, step, onCommit }) => {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    setDisplayValue(value);
  }, [value]);

  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
      <Typography variant="body2" fontWeight={600} sx={{ minWidth: 80 }}>
        {label}
      </Typography>
      <Stack direction="row" alignItems="center" spacing={1.2} sx={{ flex: 1, maxWidth: 320 }}>
        <CommitSlider
          size="small"
          min={min}
          max={max}
          step={step}
          aria-label={ariaLabel}
          value={value}
          onDraftChange={setDisplayValue}
          onCommit={onCommit}
        />
        <Typography variant="caption" fontFamily="monospace" sx={{ width: 32, textAlign: 'right' }}>
          {displayValue}
        </Typography>
      </Stack>
    </Stack>
  );
});

const PrefSearchField: React.FC<{
  value: string;
  onChange: (value: string) => void;
}> = ({ value, onChange }) => (
  <TextField
    size="small"
    fullWidth
    placeholder="搜索"
    value={value}
    onChange={(e) => onChange(e.target.value)}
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
);

/** Tabbed editor for solver goal targets and per-course preference weights. */
export const PreferenceEditorCard: React.FC = () => {
  const { state, dispatch } = useAdvisor();
  const [prefTab, setPrefTab] = useState<PrefTab>('goals');
  const [schoolQuery, setSchoolQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState<SchoolFilter>('all');
  const [foreignQuery, setForeignQuery] = useState('');

  const prefs = state.preferences;

  const updatePrefs = (updater: (prev: UserPreferences) => UserPreferences) => {
    dispatch({ type: 'UPDATE_PREFERENCES', preferences: updater(prefs) });
  };

  const imCores = AdvisorRepository.getImCoreCourses();
  const foreignPool = AdvisorRepository.getForeignTrackPool();

  const schoolEntries = useMemo(
    () =>
      Object.entries(prefs.futureImCourseWeights)
        .filter(([code]) => !isCoreManagedCourseCode(code))
        .filter(([code, entry]) => schoolFilter === 'all' || (AdvisorRepository.getFutureImCurriculumTag(code) ?? entry.type) === schoolFilter)
        .filter(([code, entry]) => {
          const q = schoolQuery.trim().toLowerCase();
          if (!q) return true;
          return entry.name.toLowerCase().includes(q) || code.includes(q);
        })
        .sort(([codeA], [codeB]) => getSchoolCourseWeight(prefs, codeB) - getSchoolCourseWeight(prefs, codeA)),
    [prefs, schoolFilter, schoolQuery],
  );

  const filteredForeign = useMemo(
    () =>
      [...foreignPool]
        .filter((c) => {
          const q = foreignQuery.trim().toLowerCase();
          if (!q) return true;
          return [c.name, c.university, c.category, c.originalTitle].some((v) =>
            v.toLowerCase().includes(q),
          );
        })
        .sort((a, b) => getForeignCourseWeight(prefs, b.id) - getForeignCourseWeight(prefs, a.id)),
    [foreignPool, foreignQuery, prefs],
  );

  return (
    <Card sx={{ minWidth: 0, width: '100%' }}>
      <CardContent sx={CARD_CONTENT_SX}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 1 }}>
          <Typography variant="subtitle1" sx={{ fontSize: 15 }}>
            个人偏好
          </Typography>
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <Tooltip title="按偏好重算整套方案">
              <IconButton
                size="small"
                color="primary"
                aria-label="按偏好重算整套方案"
                onClick={() => dispatch({ type: 'RESET_TO_DEFAULT_PRESET' })}
              >
                <AutoFixHighRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="恢复默认偏好">
              <IconButton
                size="small"
                color="warning"
                aria-label="恢复默认偏好"
                onClick={() => dispatch({ type: 'RESET_PREFERENCES' })}
              >
                <RestartAltRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        <Tabs
          value={prefTab}
          onChange={(_, v: PrefTab) => setPrefTab(v)}
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{ mb: 1.5, borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab value="goals" label="目标" />
          <Tab value="school" label="校内通用" />
          <Tab value="foreign" label="国外课" />
          <Tab value="core" label="核心课" />
        </Tabs>

        {prefTab === 'goals' && (
          <Stack spacing={1.6}>
            {GOAL_SLIDERS.map((spec) => (
              <GoalSliderRow
                key={spec.ariaLabel}
                label={spec.label}
                ariaLabel={spec.ariaLabel}
                min={spec.min}
                max={spec.max}
                step={spec.step}
                value={spec.getValue(prefs)}
                onCommit={(val) => updatePrefs((prev) => spec.update(prev, val))}
              />
            ))}

            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography variant="body2" fontWeight={600}>
                计入公必
              </Typography>
              <Switch
                checked={prefs.goals.mainSemesterBalance.includeFixedNonMajor}
                inputProps={{ 'aria-label': '均衡计入公共课' }}
                onChange={(_, checked) =>
                  updatePrefs((prev) => ({
                    ...prev,
                    goals: {
                      ...prev.goals,
                      mainSemesterBalance: {
                        ...prev.goals.mainSemesterBalance,
                        includeFixedNonMajor: checked,
                      },
                    },
                  }))
                }
              />
            </Stack>
          </Stack>
        )}

        {prefTab === 'school' && (
          <Stack spacing={1.2}>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ xs: 'stretch', sm: 'center' }}>
              <PrefSearchField value={schoolQuery} onChange={setSchoolQuery} />
              <ToggleButtonGroup
                size="small"
                exclusive
                value={schoolFilter}
                onChange={(_, v: SchoolFilter | null) => v && setSchoolFilter(v)}
                sx={{ flexShrink: 0 }}
              >
                <ToggleButton value="all">全部</ToggleButton>
                <ToggleButton value="required">必修</ToggleButton>
                <ToggleButton value="elective">选修</ToggleButton>
              </ToggleButtonGroup>
            </Stack>

            <Box sx={{ maxHeight: 380, overflowY: 'auto', pr: 0.5 }}>
              {schoolEntries.map(([code, entry]) => {
                const tagStyle = getFutureImTagStyles(
                  AdvisorRepository.getFutureImCurriculumTag(code) ?? entry.type ?? null,
                  state.themeMode,
                );
                return (
                  <WeightSliderRow
                    key={code}
                    title={entry.name}
                    badge={
                      tagStyle
                        ? { label: tagStyle.label, bgcolor: tagStyle.badgeBg, color: tagStyle.badgeText }
                        : undefined
                    }
                    value={entry.weight}
                    onCommit={(next) =>
                      updatePrefs((prev) => ({
                        ...prev,
                        futureImCourseWeights: {
                          ...prev.futureImCourseWeights,
                          [code]: { ...prev.futureImCourseWeights[code], weight: next },
                        },
                      }))
                    }
                  />
                );
              })}
            </Box>
          </Stack>
        )}

        {prefTab === 'foreign' && (
          <Stack spacing={1.2}>
            <PrefSearchField value={foreignQuery} onChange={setForeignQuery} />
            <Box sx={{ maxHeight: 380, overflowY: 'auto', pr: 0.5 }}>
              {filteredForeign.map((c) => (
                <WeightSliderRow
                  key={c.id}
                  title={c.name}
                  subtitle={c.university}
                  value={getForeignCourseWeight(prefs, c.id)}
                  onCommit={(next) =>
                    updatePrefs((prev) => {
                      const existing = prev.foreignCourseWeights[c.id];
                      const nextEntry =
                        typeof existing === 'object' && existing !== null
                          ? { ...existing, weight: next }
                          : { name: c.name, category: c.category, weight: next };
                      return {
                        ...prev,
                        foreignCourseWeights: { ...prev.foreignCourseWeights, [c.id]: nextEntry },
                      };
                    })
                  }
                />
              ))}
            </Box>
          </Stack>
        )}

        {prefTab === 'core' && (
          <Box>
            {imCores.map((core) => {
              const weight = prefs.coreCourseWeights[core.id]?.weight ?? 0;
              const semText = (core.sems ?? [core.sem]).map((s) => SEMESTER_LABELS[s]).join('/');
              return (
                <WeightSliderRow
                  key={core.id}
                  title={core.name}
                  subtitle={`${core.code} · ${core.credits}cr · ${semText}${core.isGradBridging ? ' · 本研衔接' : ''}${core.zeroLec ? ' · 实践' : ''}`}
                  value={weight}
                  onCommit={(next) =>
                    updatePrefs((prev) => ({
                      ...prev,
                      coreCourseWeights: {
                        ...prev.coreCourseWeights,
                        [core.id]: {
                          ...(prev.coreCourseWeights[core.id] ?? { name: core.name }),
                          weight: next,
                        },
                      },
                    }))
                  }
                />
              );
            })}
          </Box>
        )}
      </CardContent>
    </Card>
  );
};
