import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Divider,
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
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import SlidersRoundedIcon from '@mui/icons-material/TuneRounded';

import { useAdvisor } from '../../store/AdvisorContext';
import {
  AdvisorRepository,
  getForeignCourseWeight,
  getSchoolCourseWeight,
} from '../../services/advisorRepository';
import {
  defaultProjectTitle,
  isCoreManagedCourseCode,
} from '../../services/smartSolver';
import { SEMESTER_LABELS } from '../../types/advisor';
import { getFutureImTagStyles } from '../../theme/advisorTheme';
import { CARD_CONTENT_SX, PAGE_CONTAINER_SX } from '../../theme/layout';
import type { UserPreferences } from '../../types/advisor';
import { CommitSlider } from '../../components/CommitSlider';
import { WeightSliderRow } from './settings/WeightSliderRow';

interface SettingsPageProps {
  onBack: () => void;
}

type PrefTab = 'goals' | 'school' | 'foreign' | 'core';
type SchoolFilter = 'all' | 'required' | 'elective';
const UNLOCK_HOLD_MS = 5000;
const LOCK_RING_RADIUS = 23;
const LOCK_RING_CIRCUMFERENCE = 2 * Math.PI * LOCK_RING_RADIUS;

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

export const SettingsPage: React.FC<SettingsPageProps> = ({ onBack }) => {
  const { state, dispatch } = useAdvisor();
  const [prefTab, setPrefTab] = useState<PrefTab>('goals');
  const [schoolQuery, setSchoolQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState<SchoolFilter>('all');
  const [foreignQuery, setForeignQuery] = useState('');
  const [rebalanceUnlocked, setRebalanceUnlocked] = useState(false);
  const [unlockProgress, setUnlockProgress] = useState(0);
  const [isHoldingUnlock, setIsHoldingUnlock] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdProgressTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);

  const cancelUnlockHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdProgressTimerRef.current !== null) {
      window.clearInterval(holdProgressTimerRef.current);
      holdProgressTimerRef.current = null;
    }
    holdStartRef.current = null;
    setIsHoldingUnlock(false);
    setUnlockProgress(0);
  }, []);

  const startUnlockHold = useCallback(() => {
    if (rebalanceUnlocked || holdTimerRef.current !== null) return;
    const startAt = Date.now();
    holdStartRef.current = startAt;
    setIsHoldingUnlock(true);
    setUnlockProgress(0);

    holdProgressTimerRef.current = window.setInterval(() => {
      if (holdStartRef.current === null) return;
      const ratio = Math.min(1, (Date.now() - holdStartRef.current) / UNLOCK_HOLD_MS);
      setUnlockProgress(ratio);
    }, 50);

    holdTimerRef.current = window.setTimeout(() => {
      cancelUnlockHold();
      setRebalanceUnlocked(true);
    }, UNLOCK_HOLD_MS);
  }, [cancelUnlockHold, rebalanceUnlocked]);

  useEffect(() => cancelUnlockHold, [cancelUnlockHold]);

  const autoBalanceEnabled = state.settings.autoBalanceSchoolOnPriorityChange;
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
    <Box sx={{ ...PAGE_CONTAINER_SX, pt: { xs: 1.8, sm: 2.5 } }}>
      <Box sx={{ maxWidth: 720, width: '100%' }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.8 }}>
          <Tooltip title="返回">
            <IconButton size="small" aria-label="返回" onClick={onBack} sx={{ minWidth: 36, minHeight: 36 }}>
              <ArrowBackRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Typography variant="h6" sx={{ fontSize: { xs: 16, sm: 18 } }}>
            设置
          </Typography>
        </Stack>

        <Stack spacing={2}>
          {/* Card 1: Auto-balance & Rebalance actions (long-press lock for 5s to unlock) */}
          <Card
            sx={{
              position: 'relative',
              minWidth: 0,
              width: '100%',
              overflow: 'hidden',
              cursor: rebalanceUnlocked ? 'auto' : 'not-allowed',
            }}
          >
            <CardContent
              sx={{
                ...CARD_CONTENT_SX,
                ...(!rebalanceUnlocked ? { pointerEvents: 'none', userSelect: 'none' } : {}),
              }}
              aria-hidden={!rebalanceUnlocked ? 'true' : undefined}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
                <Stack direction="row" alignItems="center" spacing={1.2} sx={{ minWidth: 0 }}>
                  <SlidersRoundedIcon color="primary" fontSize="small" />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle1" sx={{ fontSize: 15, lineHeight: 1.25 }}>
                      自动配平
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      优先模块变更时，校内课自动配平至 60 cr
                    </Typography>
                  </Box>
                </Stack>
                <Switch
                  disabled={!rebalanceUnlocked}
                  checked={autoBalanceEnabled}
                  inputProps={{
                    'aria-label': '自动配平开关',
                    tabIndex: rebalanceUnlocked ? 0 : -1,
                  }}
                  onChange={(_, checked) =>
                    dispatch({
                      type: 'UPDATE_SETTINGS',
                      patch: { autoBalanceSchoolOnPriorityChange: checked },
                    })
                  }
                />
              </Stack>

              <Divider sx={{ my: 1.5 }} />

              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
                <Stack direction="row" alignItems="center" spacing={1.2} sx={{ minWidth: 0 }}>
                  <AutoFixHighRoundedIcon color="primary" fontSize="small" />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle1" sx={{ fontSize: 15, lineHeight: 1.25 }}>
                      重排校内课
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      按偏好重排当前校内课
                    </Typography>
                  </Box>
                </Stack>
                <IconButton
                  disabled={!rebalanceUnlocked}
                  tabIndex={rebalanceUnlocked ? 0 : -1}
                  color="primary"
                  aria-label="重排校内课"
                  onClick={() => dispatch({ type: 'REBALANCE_SCHOOL_BY_PREFERENCE' })}
                >
                  <AutoFixHighRoundedIcon fontSize="small" />
                </IconButton>
              </Stack>

              <Divider sx={{ my: 1.5 }} />

              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
                <Stack direction="row" alignItems="center" spacing={1.2} sx={{ minWidth: 0 }}>
                  <RestartAltRoundedIcon color="warning" fontSize="small" />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle1" sx={{ fontSize: 15, lineHeight: 1.25 }}>
                      恢复默认
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      按偏好重置全方案
                    </Typography>
                  </Box>
                </Stack>
                <IconButton
                  disabled={!rebalanceUnlocked}
                  tabIndex={rebalanceUnlocked ? 0 : -1}
                  color="warning"
                  aria-label="恢复默认"
                  onClick={() => dispatch({ type: 'RESET_TO_DEFAULT_PRESET' })}
                >
                  <RestartAltRoundedIcon fontSize="small" />
                </IconButton>
              </Stack>
            </CardContent>

            {!rebalanceUnlocked && (
              <Box
                role="region"
                aria-label="配平操作已锁定"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor:
                    state.themeMode === 'light'
                      ? 'rgba(148, 163, 184, 0.25)'
                      : 'rgba(15, 23, 42, 0.25)',
                  cursor: 'not-allowed',
                }}
              >
                <Box
                  component="button"
                  type="button"
                  aria-label="长按 5 秒解锁配平操作"
                  onPointerDown={(e) => {
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    e.stopPropagation();
                    startUnlockHold();
                  }}
                  onPointerUp={cancelUnlockHold}
                  onPointerLeave={cancelUnlockHold}
                  onPointerCancel={cancelUnlockHold}
                  onContextMenu={(e) => e.preventDefault()}
                  onKeyDown={(e) => {
                    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                      e.preventDefault();
                      startUnlockHold();
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      cancelUnlockHold();
                    }
                  }}
                  onBlur={cancelUnlockHold}
                  sx={{
                    position: 'relative',
                    width: 52,
                    height: 52,
                    p: 0,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor:
                      state.themeMode === 'light'
                        ? 'rgba(255, 255, 255, 0.90)'
                        : 'rgba(30, 41, 59, 0.94)',
                    border: 1,
                    borderColor: isHoldingUnlock ? 'primary.main' : 'divider',
                    color: isHoldingUnlock ? 'primary.main' : 'text.secondary',
                    cursor: 'pointer',
                    userSelect: 'none',
                    touchAction: 'none',
                    outline: 'none',
                    transition: 'transform 0.12s ease, border-color 0.15s ease, color 0.15s ease',
                    transform: isHoldingUnlock ? 'scale(0.95)' : 'scale(1)',
                    '&:focus-visible': {
                      boxShadow: (theme) => `0 0 0 2px ${theme.palette.primary.main}`,
                    },
                  }}
                >
                  <svg
                    width="52"
                    height="52"
                    viewBox="0 0 52 52"
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      inset: -1,
                      transform: 'rotate(-90deg)',
                      pointerEvents: 'none',
                    }}
                  >
                    <circle
                      cx="26"
                      cy="26"
                      r={LOCK_RING_RADIUS}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={LOCK_RING_CIRCUMFERENCE}
                      strokeDashoffset={LOCK_RING_CIRCUMFERENCE * (1 - unlockProgress)}
                      style={{
                        opacity: isHoldingUnlock ? 1 : 0,
                        transition: isHoldingUnlock ? 'stroke-dashoffset 50ms linear' : 'opacity 120ms ease',
                      }}
                    />
                  </svg>
                  <LockOutlinedIcon />
                </Box>
              </Box>
            )}
          </Card>

          {/* Card 2: Personal Preferences Editor (cloud synced) */}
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
                  <GoalSliderRow
                    label="项目制"
                    ariaLabel="项目制数量"
                    min={1}
                    max={5}
                    step={1}
                    value={Math.min(5, Math.max(1, prefs.goals.projects.length))}
                    onCommit={(val) =>
                      updatePrefs((prev) => {
                        const targetLen = Math.min(5, Math.max(1, val));
                        const nextProjects = Array.from({ length: targetLen }, (_, idx) => {
                          const existing = prev.goals.projects[idx];
                          return existing ?? { title: defaultProjectTitle(idx + 1), credits: 6 };
                        });
                        return {
                          ...prev,
                          goals: {
                            ...prev.goals,
                            projects: nextProjects,
                          },
                        };
                      })
                    }
                  />

                  <GoalSliderRow
                    label="国外课"
                    ariaLabel="国外课数量"
                    min={0}
                    max={6}
                    step={1}
                    value={Math.min(6, Math.max(0, prefs.goals.foreignSelection.targetCount))}
                    onCommit={(val) =>
                      updatePrefs((prev) => ({
                        ...prev,
                        goals: {
                          ...prev.goals,
                          foreignSelection: { ...prev.goals.foreignSelection, targetCount: val },
                        },
                      }))
                    }
                  />

                  <GoalSliderRow
                    label="大四避让"
                    ariaLabel="大四避让惩罚"
                    min={0}
                    max={400}
                    step={20}
                    value={prefs.goals.seniorYearAvoidance.perCoursePenalty}
                    onCommit={(val) =>
                      updatePrefs((prev) => ({
                        ...prev,
                        goals: {
                          ...prev.goals,
                          seniorYearAvoidance: {
                            ...prev.goals.seniorYearAvoidance,
                            perCoursePenalty: val,
                          },
                        },
                      }))
                    }
                  />

                  <GoalSliderRow
                    label="暑期充实"
                    ariaLabel="暑期充实奖励"
                    min={0}
                    max={100}
                    step={5}
                    value={prefs.goals.summerFill.creditBonus}
                    onCommit={(val) =>
                      updatePrefs((prev) => ({
                        ...prev,
                        goals: {
                          ...prev.goals,
                          summerFill: { ...prev.goals.summerFill, creditBonus: val },
                        },
                      }))
                    }
                  />

                  <GoalSliderRow
                    label="学期均衡"
                    ariaLabel="学期均衡惩罚"
                    min={0}
                    max={60}
                    step={4}
                    value={prefs.goals.mainSemesterBalance.variancePenalty}
                    onCommit={(val) =>
                      updatePrefs((prev) => ({
                        ...prev,
                        goals: {
                          ...prev.goals,
                          mainSemesterBalance: {
                            ...prev.goals.mainSemesterBalance,
                            variancePenalty: val,
                          },
                        },
                      }))
                    }
                  />

                  <GoalSliderRow
                    label="非通用权"
                    ariaLabel="非通用默认权重"
                    min={0}
                    max={50}
                    step={1}
                    value={prefs.nonGeneralDefaultWeight}
                    onCommit={(val) =>
                      updatePrefs((prev) => ({
                        ...prev,
                        nonGeneralDefaultWeight: val,
                      }))
                    }
                  />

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
                    <TextField
                      size="small"
                      fullWidth
                      placeholder="搜索"
                      value={schoolQuery}
                      onChange={(e) => setSchoolQuery(e.target.value)}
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
                      const tagStyle = getFutureImTagStyles(AdvisorRepository.getFutureImCurriculumTag(code) ?? entry.type ?? null, state.themeMode);
                      return (
                        <WeightSliderRow
                          key={code}
                          title={entry.name}
                          badge={
                            tagStyle
                              ? {
                                  label: tagStyle.label,
                                  bgcolor: tagStyle.badgeBg,
                                  color: tagStyle.badgeText,
                                }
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
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="搜索"
                    value={foreignQuery}
                    onChange={(e) => setForeignQuery(e.target.value)}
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
                  <Box sx={{ maxHeight: 380, overflowY: 'auto', pr: 0.5 }}>
                    {filteredForeign.map((c) => {
                      const currentWeight = getForeignCourseWeight(prefs, c.id);
                      return (
                        <WeightSliderRow
                          key={c.id}
                          title={c.name}
                          subtitle={c.university}
                          value={currentWeight}
                          onCommit={(next) =>
                            updatePrefs((prev) => {
                              const existing = prev.foreignCourseWeights[c.id];
                              const nextEntry =
                                typeof existing === 'object' && existing !== null
                                  ? { ...existing, weight: next }
                                  : { name: c.name, category: c.category, weight: next };
                              return {
                                ...prev,
                                foreignCourseWeights: {
                                  ...prev.foreignCourseWeights,
                                  [c.id]: nextEntry,
                                },
                              };
                            })
                          }
                        />
                      );
                    })}
                  </Box>
                </Stack>
              )}

              {prefTab === 'core' && (
                <Box>
                  {imCores.map((core) => {
                    const entry = prefs.coreCourseWeights[core.id];
                    const weight = entry?.weight ?? 0;
                    return (
                      <WeightSliderRow
                        key={core.id}
                        title={core.name}
                        subtitle={`${core.futureName} · ${core.futureCredits}cr · ${SEMESTER_LABELS[core.futureSem]}${core.mergedGroupId ? ' · 合修' : ''}`}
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
        </Stack>
      </Box>
    </Box>
  );
};
