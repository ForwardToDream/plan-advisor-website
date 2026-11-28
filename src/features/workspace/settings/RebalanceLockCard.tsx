import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Divider,
  IconButton,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import SlidersRoundedIcon from '@mui/icons-material/TuneRounded';

import { useAdvisor } from '../../../store/AdvisorContext';
import { CARD_CONTENT_SX } from '../../../theme/layout';

const UNLOCK_HOLD_MS = 5000;
const LOCK_RING_RADIUS = 23;
const LOCK_RING_CIRCUMFERENCE = 2 * Math.PI * LOCK_RING_RADIUS;

const LockableActionRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  action: React.ReactNode;
}> = ({ icon, title, subtitle, action }) => (
  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
    <Stack direction="row" alignItems="center" spacing={1.2} sx={{ minWidth: 0 }}>
      {icon}
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle1" sx={{ fontSize: 15, lineHeight: 1.25 }}>
          {title}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          {subtitle}
        </Typography>
      </Box>
    </Stack>
    {action}
  </Stack>
);

/** Lock-protected rebalance and reset controls requiring a 5-second hold to unlock. */
export const RebalanceLockCard: React.FC = () => {
  const { state, dispatch } = useAdvisor();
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
    holdStartRef.current = Date.now();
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
  const isLight = state.themeMode === 'light';

  return (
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
        <LockableActionRow
          icon={<SlidersRoundedIcon color="primary" fontSize="small" />}
          title="自动配平"
          subtitle="优先模块变更时，校内课自动配平至 60 cr"
          action={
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
          }
        />

        <Divider sx={{ my: 1.5 }} />

        <LockableActionRow
          icon={<AutoFixHighRoundedIcon color="primary" fontSize="small" />}
          title="重排校内课"
          subtitle="按偏好重排当前校内课"
          action={
            <IconButton
              disabled={!rebalanceUnlocked}
              tabIndex={rebalanceUnlocked ? 0 : -1}
              color="primary"
              aria-label="重排校内课"
              onClick={() => dispatch({ type: 'REBALANCE_SCHOOL_BY_PREFERENCE' })}
            >
              <AutoFixHighRoundedIcon fontSize="small" />
            </IconButton>
          }
        />

        <Divider sx={{ my: 1.5 }} />

        <LockableActionRow
          icon={<RestartAltRoundedIcon color="warning" fontSize="small" />}
          title="恢复默认"
          subtitle="按偏好重置全方案"
          action={
            <IconButton
              disabled={!rebalanceUnlocked}
              tabIndex={rebalanceUnlocked ? 0 : -1}
              color="warning"
              aria-label="恢复默认"
              onClick={() => dispatch({ type: 'RESET_TO_DEFAULT_PRESET' })}
            >
              <RestartAltRoundedIcon fontSize="small" />
            </IconButton>
          }
        />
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
            bgcolor: isLight ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.25)',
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
              bgcolor: isLight ? 'rgba(255, 255, 255, 0.90)' : 'rgba(30, 41, 59, 0.94)',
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
  );
};
