import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlaceholderInlineInput, PlaceholderTextField } from './PlaceholderTextField';

function ControlledArea({
  initial,
  onTabJump,
}: {
  initial: string;
  onTabJump?: (dir: 'next' | 'prev') => boolean;
}) {
  const [val, setVal] = useState(initial);
  return (
    <PlaceholderTextField
      label="项目内容"
      value={val}
      onChange={setVal}
      onTabJump={onTabJump}
    />
  );
}

function ControlledInline({ initial }: { initial: string }) {
  const [val, setVal] = useState(initial);
  return <PlaceholderInlineInput ariaLabel="课题名称" value={val} onChange={setVal} />;
}

describe('Atomic placeholder inputs (Plan A)', () => {
  it('selects the entire placeholder on click, deletes atomically on Backspace/Delete, and Tab-jumps through tokens', () => {
    const onTabJump = vi.fn(() => true);
    render(
      <ControlledArea
        initial="来源：「待填：项目名称」，平台：「待填：实验平台」。"
        onTabJump={onTabJump}
      />,
    );
    const area = screen.getByLabelText('项目内容') as HTMLTextAreaElement;

    // 1) Click inside first placeholder selects the whole token
    area.setSelectionRange(6, 6);
    fireEvent.click(area);
    expect(area.value.slice(area.selectionStart, area.selectionEnd)).toBe('「待填：项目名称」');

    // 2) Tab jumps to second placeholder inside same field
    fireEvent.keyDown(area, { key: 'Tab' });
    expect(area.value.slice(area.selectionStart, area.selectionEnd)).toBe('「待填：实验平台」');
    expect(onTabJump).not.toHaveBeenCalled();

    // 3) Tab past last placeholder delegates to sibling field coordinator
    fireEvent.keyDown(area, { key: 'Tab' });
    expect(onTabJump).toHaveBeenCalledWith('next');

    // 4) Shift+Tab jumps back to first placeholder
    fireEvent.keyDown(area, { key: 'Tab', shiftKey: true });
    expect(area.value.slice(area.selectionStart, area.selectionEnd)).toBe('「待填：项目名称」');

    // 5) Backspace right after closing corner bracket deletes entire token atomically
    const firstEnd = area.value.indexOf('」') + 1;
    area.setSelectionRange(firstEnd, firstEnd);
    fireEvent.keyDown(area, { key: 'Backspace' });
    expect(area.value).toBe('来源：，平台：「待填：实验平台」。');

    // 6) Delete right before opening corner bracket deletes entire token atomically
    const secondStart = area.value.indexOf('「');
    area.setSelectionRange(secondStart, secondStart);
    fireEvent.keyDown(area, { key: 'Delete' });
    expect(area.value).toBe('来源：，平台：。');
  });

  it('supports atomic click-select and Backspace delete in single-line project title input', () => {
    render(<ControlledInline initial="课题1——「待填」" />);
    const input = screen.getByLabelText('课题名称') as HTMLInputElement;

    input.setSelectionRange(7, 7);
    fireEvent.click(input);
    expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe('「待填」');

    input.setSelectionRange(input.value.length, input.value.length);
    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(input.value).toBe('课题1——');
  });
});
