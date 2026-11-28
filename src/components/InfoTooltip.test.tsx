import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { InfoTooltip } from './InfoTooltip';

describe('InfoTooltip', () => {
  it('opens immediately on single tap and dismisses cleanly when clicking outside', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <InfoTooltip title="严格实践 ≥ 37.5 学分（25%）">
          <button type="button">实践门禁</button>
        </InfoTooltip>
        <button type="button">空白处</button>
      </div>,
    );

    expect(screen.queryByText('严格实践 ≥ 37.5 学分（25%）')).not.toBeInTheDocument();

    // Tap/click opens immediately without requiring 700ms touch hold
    await user.click(screen.getByText('实践门禁'));
    expect(await screen.findByText('严格实践 ≥ 37.5 学分（25%）')).toBeInTheDocument();

    // Tapping outside dismisses tooltip
    await user.click(screen.getByRole('button', { name: '空白处' }));
    await waitFor(() => {
      expect(screen.queryByText('严格实践 ≥ 37.5 学分（25%）')).not.toBeInTheDocument();
    });
  });

  it('shows tooltip on desktop hover and hides on mouse leave', async () => {
    const user = userEvent.setup();
    render(
      <InfoTooltip title="建议 ≥ 80 学分">
        <span>智造重合</span>
      </InfoTooltip>,
    );

    await user.hover(screen.getByText('智造重合'));
    expect(await screen.findByText('建议 ≥ 80 学分')).toBeInTheDocument();

    await user.unhover(screen.getByText('智造重合'));
    await waitFor(() => {
      expect(screen.queryByText('建议 ≥ 80 学分')).not.toBeInTheDocument();
    });
  });
});
