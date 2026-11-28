import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Slider, type SliderProps } from '@mui/material';

export const SLIDER_AXIS_LOCK_PX = 6;
export const SLIDER_THUMB_HIT_RADIUS_PX = 24;

type GesturePhase = 'idle' | 'pending' | 'dragging';

interface CommitSliderProps extends Omit<SliderProps, 'value' | 'onChange' | 'onChangeCommitted'> {
  value: number;
  onCommit: (value: number) => void;
  onDraftChange?: (value: number) => void;
}

function getStepPrecision(step: number): number {
  const s = String(step);
  const dot = s.indexOf('.');
  return dot === -1 ? 0 : s.length - dot - 1;
}

function snapValueFromClientX(
  clientX: number,
  railEl: HTMLElement,
  min: number,
  max: number,
  step: number,
): number | null {
  const rect = railEl.getBoundingClientRect();
  if (!rect || rect.width <= 0 || max <= min) return null;
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const raw = min + ratio * (max - min);
  const safeStep = step > 0 ? step : 1;
  const snapped = min + Math.round((raw - min) / safeStep) * safeStep;
  const clamped = Math.min(max, Math.max(min, snapped));
  const precision = getStepPrecision(safeStep);
  return Number(clamped.toFixed(precision));
}

function isNearThumb(
  clientX: number,
  target: EventTarget | null,
  railEl: HTMLElement,
  value: number,
  min: number,
  max: number,
): boolean {
  if (target instanceof Element && target.closest('.MuiSlider-thumb')) {
    return true;
  }
  const rect = railEl.getBoundingClientRect();
  if (!rect || rect.width <= 0 || max <= min) return false;
  const ratio = Math.min(1, Math.max(0, (value - min) / (max - min)));
  const thumbCenterX = rect.left + ratio * rect.width;
  return Math.abs(clientX - thumbCenterX) <= SLIDER_THUMB_HIT_RADIUS_PX;
}

/**
 * Slider with zero-delay Thumb-Only + Horizontal Axis-Lock anti-accidental-drag guard:
 * - Tapping empty track does not jump the value.
 * - Swiping vertically aborts immediately and yields cleanly to page scroll.
 * - Dragging horizontally from the thumb (>= 6px) arms immediately and commits once on release.
 */
export const CommitSlider: React.FC<CommitSliderProps> = ({
  value,
  min = 0,
  max = 100,
  step = 1,
  onCommit,
  onDraftChange,
  sx,
  ...rest
}) => {
  const [draft, setDraft] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<GesturePhase>('idle');
  const pointerIdRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const latestDraftRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const onDraftChangeRef = useRef(onDraftChange);
  onDraftChangeRef.current = onDraftChange;

  const getRailEl = useCallback((): HTMLElement | null => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return null;
    return (wrapper.querySelector('.MuiSlider-rail') as HTMLElement | null) ?? wrapper;
  }, []);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const rail = getRailEl();
      if (!rail) return;
      const next = snapValueFromClientX(clientX, rail, min, max, typeof step === 'number' ? step : 1);
      if (next === null) return;
      if (next !== latestDraftRef.current) {
        latestDraftRef.current = next;
        setDraft(next);
        onDraftChangeRef.current?.(next);
      }
    },
    [getRailEl, max, min, step],
  );

  const resetGesture = useCallback((commit: boolean) => {
    const wasDragging = phaseRef.current === 'dragging';
    const pointerId = pointerIdRef.current;
    phaseRef.current = 'idle';
    pointerIdRef.current = null;
    setDragging(false);

    if (pointerId !== null) {
      try {
        wrapperRef.current?.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore if capture was never acquired or already released
      }
    }

    const finalVal = latestDraftRef.current;
    latestDraftRef.current = null;
    setDraft(null);

    if (commit && wasDragging && finalVal !== null && finalVal !== valueRef.current) {
      onCommitRef.current(finalVal);
    } else if (wasDragging) {
      onDraftChangeRef.current?.(valueRef.current);
    }
  }, []);

  useEffect(() => {
    if (phaseRef.current !== 'dragging') {
      setDraft(null);
      latestDraftRef.current = null;
    }
  }, [value]);

  useEffect(() => {
    if (!dragging) return;

    const handleWindowMove = (e: PointerEvent) => {
      if (pointerIdRef.current !== e.pointerId) return;
      updateFromClientX(e.clientX);
    };
    const handleWindowUp = (e: PointerEvent) => {
      if (pointerIdRef.current !== e.pointerId) return;
      resetGesture(true);
    };
    const handleWindowCancel = (e: PointerEvent) => {
      if (pointerIdRef.current !== e.pointerId) return;
      resetGesture(false);
    };

    window.addEventListener('pointermove', handleWindowMove);
    window.addEventListener('pointerup', handleWindowUp);
    window.addEventListener('pointercancel', handleWindowCancel);
    return () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', handleWindowUp);
      window.removeEventListener('pointercancel', handleWindowCancel);
    };
  }, [dragging, resetGesture, updateFromClientX]);

  const current = draft ?? value;

  return (
    <Box
      ref={wrapperRef}
      data-slider-armed={dragging ? 'true' : 'false'}
      onContextMenu={(e) => e.preventDefault()}
      onMouseDownCapture={(e) => {
        if (phaseRef.current !== 'dragging') e.stopPropagation();
      }}
      onTouchStartCapture={(e) => {
        if (phaseRef.current !== 'dragging') e.stopPropagation();
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const rail = getRailEl();
        if (!rail || !isNearThumb(e.clientX, e.target, rail, valueRef.current, min, max)) {
          return;
        }
        if (e.pointerType === 'mouse') {
          e.preventDefault();
        }
        phaseRef.current = 'pending';
        pointerIdRef.current = e.pointerId;
        startPosRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;

        if (phaseRef.current === 'pending') {
          const dx = Math.abs(e.clientX - startPosRef.current.x);
          const dy = Math.abs(e.clientY - startPosRef.current.y);
          if (dy >= SLIDER_AXIS_LOCK_PX && dy >= dx) {
            resetGesture(false);
            return;
          }
          if (dx >= SLIDER_AXIS_LOCK_PX && dx > dy * 1.15) {
            phaseRef.current = 'dragging';
            setDragging(true);
            try {
              e.currentTarget.setPointerCapture?.(e.pointerId);
            } catch {
              // Window fallback handles tracking cleanly
            }
            if (e.cancelable) e.preventDefault();
            updateFromClientX(e.clientX);
          }
          return;
        }

        if (phaseRef.current === 'dragging') {
          if (e.cancelable) e.preventDefault();
          updateFromClientX(e.clientX);
        }
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetGesture(true);
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetGesture(false);
      }}
      sx={{
        flex: 1,
        minWidth: 0,
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        touchAction: dragging ? 'none' : 'pan-y',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        cursor: dragging ? 'grabbing' : 'default',
      }}
    >
      <Slider
        {...rest}
        min={min}
        max={max}
        step={step}
        value={current}
        valueLabelDisplay={dragging ? 'on' : rest.valueLabelDisplay ?? 'auto'}
        onChange={(_, next) => {
          // Only commit non-pointer input events (e.g. keyboard Left/Right arrows)
          if (phaseRef.current !== 'idle' || pointerIdRef.current !== null) return;
          const num = Array.isArray(next) ? next[0] : next;
          if (num !== value) {
            onDraftChange?.(num);
            onCommit(num);
          }
        }}
        sx={[
          {
            touchAction: dragging ? 'none' : 'pan-y',
            '& .MuiSlider-thumb': {
              cursor: dragging ? 'grabbing' : 'grab',
              '&::after': {
                width: 36,
                height: 36,
              },
              ...(dragging && {
                transform: 'translate(-50%, -50%) scale(1.22)',
                boxShadow: '0 0 0 8px rgba(30, 58, 138, 0.16)',
              }),
            },
          },
          ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
        ]}
      />
    </Box>
  );
};
