import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommitSlider } from './CommitSlider';

function ensurePointerEventPolyfill() {
  if (typeof window.PointerEvent === 'undefined') {
    class PolyfillPointerEvent extends MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, params: PointerEventInit = {}) {
        super(type, params);
        this.pointerId = params.pointerId ?? 1;
        this.pointerType = params.pointerType ?? 'touch';
      }
    }
    vi.stubGlobal('PointerEvent', PolyfillPointerEvent);
  }
}

describe('CommitSlider thumb-only horizontal axis-lock guard', () => {
  beforeEach(() => {
    ensurePointerEventPolyfill();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      right: 200,
      top: 0,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('ignores tapping or dragging empty track away from thumb', () => {
    const onCommit = vi.fn();
    // Value is 2 out of [2, 6] => thumb is at left edge x = 0
    const { container } = render(<CommitSlider value={2} min={2} max={6} step={1} onCommit={onCommit} />);
    const wrapper = container.querySelector('[data-slider-armed]') as HTMLElement;

    // Touch down far from thumb at x = 150
    fireEvent(wrapper, new PointerEvent('pointerdown', { bubbles: true, clientX: 150, clientY: 10, pointerId: 1, pointerType: 'touch' }));
    fireEvent(wrapper, new PointerEvent('pointermove', { bubbles: true, clientX: 170, clientY: 10, pointerId: 1, pointerType: 'touch' }));
    fireEvent(wrapper, new PointerEvent('pointerup', { bubbles: true, clientX: 170, clientY: 10, pointerId: 1, pointerType: 'touch' }));

    expect(wrapper).toHaveAttribute('data-slider-armed', 'false');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('ignores a quick single tap on the thumb (< 6px movement)', () => {
    const onCommit = vi.fn();
    const { container } = render(<CommitSlider value={2} min={2} max={6} step={1} onCommit={onCommit} />);
    const wrapper = container.querySelector('[data-slider-armed]') as HTMLElement;

    fireEvent(wrapper, new PointerEvent('pointerdown', { bubbles: true, clientX: 4, clientY: 10, pointerId: 1, pointerType: 'touch' }));
    fireEvent(wrapper, new PointerEvent('pointermove', { bubbles: true, clientX: 6, clientY: 11, pointerId: 1, pointerType: 'touch' }));
    fireEvent(wrapper, new PointerEvent('pointerup', { bubbles: true, clientX: 6, clientY: 11, pointerId: 1, pointerType: 'touch' }));

    expect(wrapper).toHaveAttribute('data-slider-armed', 'false');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('aborts gesture on vertical swipe even if started directly on the thumb', () => {
    const onCommit = vi.fn();
    const { container } = render(<CommitSlider value={2} min={2} max={6} step={1} onCommit={onCommit} />);
    const wrapper = container.querySelector('[data-slider-armed]') as HTMLElement;

    fireEvent(wrapper, new PointerEvent('pointerdown', { bubbles: true, clientX: 0, clientY: 10, pointerId: 1, pointerType: 'touch' }));
    fireEvent(wrapper, new PointerEvent('pointermove', { bubbles: true, clientX: 2, clientY: 26, pointerId: 1, pointerType: 'touch' }));
    fireEvent(wrapper, new PointerEvent('pointermove', { bubbles: true, clientX: 150, clientY: 26, pointerId: 1, pointerType: 'touch' }));
    fireEvent(wrapper, new PointerEvent('pointerup', { bubbles: true, clientX: 150, clientY: 26, pointerId: 1, pointerType: 'touch' }));

    expect(wrapper).toHaveAttribute('data-slider-armed', 'false');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('arms immediately (0ms delay) on horizontal drag from the thumb and commits once on release', () => {
    const onCommit = vi.fn();
    const onDraftChange = vi.fn();
    const { container } = render(
      <CommitSlider value={6} min={2} max={6} step={1} onDraftChange={onDraftChange} onCommit={onCommit} />,
    );
    const wrapper = container.querySelector('[data-slider-armed]') as HTMLElement;
    const thumb = container.querySelector('.MuiSlider-thumb') as HTMLElement;

    // Thumb at value 6 is at x = 200; drag left immediately with zero timer delay
    fireEvent(thumb, new PointerEvent('pointerdown', { bubbles: true, clientX: 200, clientY: 10, pointerId: 1, pointerType: 'touch' }));
    fireEvent(wrapper, new PointerEvent('pointermove', { bubbles: true, clientX: 190, clientY: 10, pointerId: 1, pointerType: 'touch' }));
    expect(wrapper).toHaveAttribute('data-slider-armed', 'true');

    // Drag to x=100 (50% of 200px across 2..6 => 4)
    fireEvent(wrapper, new PointerEvent('pointermove', { bubbles: true, clientX: 100, clientY: 11, pointerId: 1, pointerType: 'touch' }));
    expect(onDraftChange).toHaveBeenLastCalledWith(4);
    expect(onCommit).not.toHaveBeenCalled();

    fireEvent(wrapper, new PointerEvent('pointerup', { bubbles: true, clientX: 100, clientY: 11, pointerId: 1, pointerType: 'touch' }));
    expect(wrapper).toHaveAttribute('data-slider-armed', 'false');
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(4);
  });
});
