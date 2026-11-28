import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdvisorProvider, useAdvisor } from './AdvisorContext';

const Harness: React.FC = () => {
  const { state, dispatch } = useAdvisor();
  return (
    <div>
      <span data-testid="status">{state.cloud.status}</span>
      <span data-testid="rev">{state.cloud.revision ?? 'none'}</span>
      <span data-testid="thesis">{state.plan.thesisCredits}</span>
      <button type="button" onClick={() => dispatch({ type: 'SET_THESIS_CREDITS', credits: 13 })}>
        set-13
      </button>
      <button type="button" onClick={() => dispatch({ type: 'SET_THESIS_CREDITS', credits: 10 })}>
        set-10
      </button>
    </div>
  );
};

describe('AdvisorContext cloud synchronization resilience', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('preserves pre-hydration edits, retries dirty offline writes on online recovery, and pulls on focus', async () => {
    let resolveInitialGet!: (res: Response) => void;
    const initialGetPromise = new Promise<Response>((resolve) => {
      resolveInitialGet = resolve;
    });

    let serverRev = 3;
    let failPut = true;
    const putThesisValues: number[] = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('/api/state')) {
        if (init?.method === 'PUT') {
          const parsed = JSON.parse(String(init.body)) as { plan: { thesisCredits: number } };
          putThesisValues.push(parsed.plan.thesisCredits);
          if (failPut) {
            return new Response(JSON.stringify({ error: 'network' }), { status: 503 });
          }
          serverRev += 1;
          return new Response(
            JSON.stringify({ ok: true, revision: serverRev, updatedAt: '2026-11-27T09:00:00Z' }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }

        // First GET stalls so user can edit BEFORE hydration finishes
        if (fetchMock.mock.calls.filter(([u, opt]) => String(u).startsWith('/api/state') && !opt?.method).length === 1) {
          return initialGetPromise;
        }

        // Subsequent GET returns a newer remote state (simulating another device edit)
        return new Response(
          JSON.stringify({
            exists: true,
            realtime: false,
            data: {
              revision: serverRev + 1,
              updatedAt: '2026-11-27T09:05:00Z',
              plan: { thesisCredits: 10, selectedCoreIds: [] },
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 200 });
    });

    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(
      <AdvisorProvider>
        <Harness />
      </AdvisorProvider>,
    );

    // 1. User edits BEFORE initial cloud fetch resolves -> pre-hydration edit sets dirty=true
    await user.click(screen.getByRole('button', { name: 'set-13' }));
    expect(screen.getByTestId('thesis')).toHaveTextContent('13');

    // Initial cloud GET resolves with older snapshot (thesisCredits: 10, revision: 3)
    resolveInitialGet(
      new Response(
        JSON.stringify({
          exists: true,
          realtime: false,
          data: {
            revision: 3,
            updatedAt: '2026-11-27T08:50:00Z',
            plan: { thesisCredits: 10, selectedCoreIds: [] },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    // Because failPut=true initially, dirty edit isn't overwritten by remote 10cr and transitions to offline
    await waitFor(() => {
      expect(putThesisValues).toEqual([13]);
      expect(screen.getByTestId('thesis')).toHaveTextContent('13');
      expect(screen.getByTestId('status')).toHaveTextContent('offline');
    });

    // 2. Network returns ('online' event) with failPut=false -> automatically flushes dirty edit!
    failPut = false;
    window.dispatchEvent(new Event('online'));

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('synced');
      expect(screen.getByTestId('rev')).toHaveTextContent('4');
    });

    // 3. When clean, window focus pulls latest state from server (revision 5 -> thesisCredits 10)
    window.dispatchEvent(new Event('focus'));

    await waitFor(() => {
      expect(screen.getByTestId('rev')).toHaveTextContent('5');
      expect(screen.getByTestId('thesis')).toHaveTextContent('10');
    });
  });
});
