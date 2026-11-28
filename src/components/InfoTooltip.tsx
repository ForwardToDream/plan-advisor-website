import React, { useState } from 'react';
import { ClickAwayListener, Tooltip, type TooltipProps } from '@mui/material';

interface InfoTooltipProps {
  title: React.ReactNode;
  placement?: TooltipProps['placement'];
  arrow?: boolean;
  children: React.ReactElement<Record<string, unknown>>;
}

/**
 * Tooltip supporting both desktop hover and single-tap toggle on touch devices,
 * closing cleanly when tapping outside via ClickAwayListener without extra wrapper DOM.
 */
export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  title,
  placement = 'top',
  arrow = true,
  children,
}) => {
  const [hoverOpen, setHoverOpen] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);

  const open = hoverOpen || pinnedOpen;

  const closeAll = () => {
    setHoverOpen(false);
    setPinnedOpen(false);
  };

  return (
    <ClickAwayListener onClickAway={closeAll}>
      <Tooltip
        describeChild
        title={title}
        arrow={arrow}
        placement={placement}
        open={open}
        onClose={closeAll}
        disableFocusListener
        disableHoverListener
        disableTouchListener
      >
        {React.cloneElement(children, {
          onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
            const orig = children.props.onMouseEnter as ((ev: React.MouseEvent<HTMLElement>) => void) | undefined;
            orig?.(e);
            setHoverOpen(true);
          },
          onMouseLeave: (e: React.MouseEvent<HTMLElement>) => {
            const orig = children.props.onMouseLeave as ((ev: React.MouseEvent<HTMLElement>) => void) | undefined;
            orig?.(e);
            setHoverOpen(false);
          },
          onClick: (e: React.MouseEvent<HTMLElement>) => {
            const orig = children.props.onClick as ((ev: React.MouseEvent<HTMLElement>) => void) | undefined;
            orig?.(e);
            setPinnedOpen((prev) => !prev);
          },
        })}
      </Tooltip>
    </ClickAwayListener>
  );
};
