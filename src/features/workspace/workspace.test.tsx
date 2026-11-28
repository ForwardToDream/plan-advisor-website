import React from 'react';
import { gzipSync } from 'node:zlib';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdvisorProvider } from '../../store/AdvisorContext';
import { __resetCourseCatalogCachesForTest } from '../../services/courseCatalog';
import { createAdvisorTheme } from '../../theme/advisorTheme';
import { MinimalAdvisorPage } from './MinimalAdvisorPage';

function renderWorkspace() {
  const theme = createAdvisorTheme('light');
  return render(
    <AdvisorProvider>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <MinimalAdvisorPage />
      </ThemeProvider>
    </AdvisorProvider>,
  );
}

describe('MinimalAdvisorPage integration workflows', () => {
  beforeEach(() => {
    __resetCourseCatalogCachesForTest();
    let revision = 1;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.startsWith('/api/state')) {
          if (init?.method === 'PUT') {
            revision += 1;
            return new Response(
              JSON.stringify({ ok: true, revision, updatedAt: '2026-11-27T04:30:00Z' }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }
          return new Response(
            JSON.stringify({ exists: false, data: null, realtime: false }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }),
    );
  });

  it('keeps thesis switch un-rebalanced by default, updates target foreign count via Settings, and opens ForeignCourseDialog', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    // Initial 60 / 60 badge appears (in both AppBar chip and SummaryPanel gate), and main reset button is removed
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: '重置' })).not.toBeInTheDocument();
    expect(screen.getByText(/课程数据非官方来源/)).toBeInTheDocument();
    expect(screen.getByText('Google Gemini · Antigravity')).toBeInTheDocument();
    expect(screen.getByText('OpenAI ChatGPT · CodeX')).toBeInTheDocument();

    // Open thesis 10 / 13 cr explanation dialog via the exclamation icon
    await user.click(screen.getByRole('button', { name: '毕业设计学分说明' }));
    expect(await screen.findByText('分流专业标准')).toBeInTheDocument();
    expect(screen.getByText('大师班原模板')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '关闭' }));
    await waitFor(() => {
      expect(screen.queryByText('分流专业标准')).not.toBeInTheDocument();
    });

    // Toggle thesis 10 cr -> 13 cr: with default auto-balance OFF, badge updates to 63 / 60
    await user.click(screen.getByRole('button', { name: '13 cr' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '13 cr' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getAllByText('63 / 60').length).toBeGreaterThan(0);
    });

    // Open lazy SettingsPage, verify rebalance card is locked, inspect 项目制 (1-5) & 国外课 (0-6) sliders
    await user.click(screen.getByRole('button', { name: '设置' }));
    expect(await screen.findByText('个人偏好')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '配平操作已锁定' })).toBeInTheDocument();

    const projSlider = screen.getByRole('slider', { name: '项目制数量' });
    const foreignSlider = screen.getByRole('slider', { name: '国外课数量' });
    expect(projSlider).toHaveAttribute('aria-valuemin', '1');
    expect(projSlider).toHaveAttribute('aria-valuemax', '5');
    expect(projSlider).toHaveAttribute('aria-valuenow', '2');
    expect(foreignSlider).toHaveAttribute('aria-valuemin', '0');
    expect(foreignSlider).toHaveAttribute('aria-valuemax', '6');
    expect(foreignSlider).toHaveAttribute('aria-valuenow', '2');

    fireEvent.change(projSlider, { target: { value: 3 } });
    fireEvent.change(foreignSlider, { target: { value: 3 } });
    await user.click(screen.getByRole('button', { name: '按偏好重算整套方案' }));
    await user.click(screen.getByRole('button', { name: '返回' }));

    await waitFor(() => {
      expect(screen.getAllByText('60 / 60').length).toBeGreaterThan(0);
      expect(screen.getAllByRole('button', { name: '删除项目' })).toHaveLength(3);
      const foreignSection = screen.getByLabelText('国外课');
      expect(foreignSection.querySelectorAll('button[aria-label^="移除"]')).toHaveLength(3);
    });

    // Tap policy gate card to verify InfoTooltip works on single tap/click
    await user.click(screen.getByText('实践'));
    expect(await screen.findByText('严格实践 ≥ 37.5 学分（25%）')).toBeInTheDocument();
  }, 15000);

  it('hides back arrow when opening foreign detail from main page, but shows it from list', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);

    // Clicking a foreign course card directly from main page opens detail WITHOUT 返回列表 arrow
    await user.click(screen.getByText('机器人操作'));
    const closeBtn = await screen.findByRole('button', { name: '关闭' }, { timeout: 4000 });
    const removeBtn = screen.getByRole('button', { name: '移出国外课' });
    const heading = screen.getByRole('heading', { name: '机器人操作' });
    expect(removeBtn.parentElement?.parentElement).toBe(heading.parentElement);
    expect(closeBtn.parentElement).not.toBe(removeBtn.parentElement?.parentElement);
    expect(screen.queryByRole('button', { name: '返回列表' })).not.toBeInTheDocument();

    // Update semester inside ForeignCourseDialog detail and verify it syncs back to the main card
    await user.click(screen.getByRole('combobox', { name: '授课学期' }));
    await user.click(await screen.findByRole('option', { name: '大三暑期' }));
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: '授课学期' })).toHaveTextContent('大三暑期');
    });

    await user.click(closeBtn);
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: '机器人操作学期' })).toHaveTextContent('大三暑期');
    });

    // Open lazy ForeignCourseDialog list, inspect detail from list -> DOES show 返回列表 arrow
    await user.click(screen.getByRole('button', { name: '添加国外课' }));
    expect(await screen.findByPlaceholderText('自定义课程名称')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('搜索课名 / 院校 / 方向')).toBeInTheDocument();
    const detailButtons = screen.getAllByRole('button', { name: /^查看 / });
    await user.click(detailButtons[0]);
    expect(await screen.findByRole('button', { name: '返回列表' })).toBeInTheDocument();
  }, 25000);

  it('progressively renders local school course preview before catalog bundle finishes loading', async () => {
    let resolveCatalog!: (res: Response) => void;
    const pendingCatalogPromise = new Promise<Response>((resolve) => {
      resolveCatalog = resolve;
    });
    const baseFetch = vi.mocked(globalThis.fetch);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('courseCatalogRecords')) {
          return pendingCatalogPromise;
        }
        return baseFetch(input, init);
      }),
    );

    const user = userEvent.setup();
    renderWorkspace();
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);

    // Click first school course chip on the main workspace while catalog fetch is still unresolved
    const schoolChip = document.querySelector('.MuiChip-clickable');
    expect(schoolChip).not.toBeNull();
    await user.click(schoolChip!);

    // Progressive partial-start: immediately shows course metadata + extended skeleton without blocking on gzip bundle
    expect(await screen.findByLabelText('课程信息')).toBeInTheDocument();
    expect(screen.getByLabelText('加载详细资料')).toBeInTheDocument();

    const targetCode = '1000305410050';
    const gzipPayload = gzipSync(
      Buffer.from(
        JSON.stringify({
          [targetCode]: {
            code: targetCode,
            name: '智能制造执行系统',
            aliases: [],
            semesters: ['3-2'],
            level: '本科',
            credits: 2,
            offeringColleges: ['机械工程学院'],
            curriculumColleges: [],
            summary: { lecture_hours: 32 },
            sources: [
              {
                kind: 'curriculum',
                file: '培养方案.pdf',
                page: 12,
                fields: { course_name: '智能制造执行系统', program: '智能制造工程' },
              },
            ],
          },
        }),
        'utf8',
      ),
    );

    // Note: determine actual clicked course code from preview text or inspect catalog record generically
    const infoSection = screen.getByLabelText('课程信息').parentElement!;
    const codeMatch = infoSection.textContent?.match(/\b[0-9]{8,14}[A-Za-z]?\b/);
    const clickedCode = codeMatch?.[0] ?? targetCode;
    const resolvedGz = gzipSync(
      Buffer.from(
        JSON.stringify({
          [clickedCode]: {
            code: clickedCode,
            name: '已加载课程全称',
            aliases: [],
            semesters: ['3-2'],
            level: '本科',
            credits: 2,
            offeringColleges: ['机械工程学院'],
            curriculumColleges: [],
            summary: { lecture_hours: 32 },
            sources: [
              {
                kind: 'curriculum',
                file: '培养方案.pdf',
                page: 12,
                fields: { course_name: '已加载课程全称', program: '智能制造工程' },
              },
            ],
          },
        }),
        'utf8',
      ),
    );
    void gzipPayload;

    resolveCatalog({
      ok: true,
      status: 200,
      body: null,
      arrayBuffer: async () =>
        resolvedGz.buffer.slice(resolvedGz.byteOffset, resolvedGz.byteOffset + resolvedGz.byteLength),
    } as unknown as Response);

    expect(await screen.findByText('原始资料（1）')).toBeInTheDocument();
    expect(screen.queryByLabelText('加载详细资料')).not.toBeInTheDocument();
  }, 15000);

  it('uses explicit checkbox & detail icon on CoreModuleCard and links ctrl+sens merged pair', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);

    // Clicking card title text directly does NOT toggle selection
    const fluidTitle = screen.getByText('流体力学与热工学');
    const fluidCheckbox = screen.getByRole('checkbox', { name: '选择 流体力学与热工学' });
    expect(fluidCheckbox).not.toBeChecked();
    await user.click(fluidTitle);
    expect(fluidCheckbox).not.toBeChecked();

    // Toggling 智能控制系统 keeps 智能控制系统 and 智能检测技术 linked in lockstep
    const ctrlCheckbox = screen.getByRole('checkbox', { name: '选择 智能控制系统' }) as HTMLInputElement;
    const sensCheckbox = screen.getByRole('checkbox', { name: '选择 智能检测技术' }) as HTMLInputElement;
    const initialChecked = ctrlCheckbox.checked;
    expect(sensCheckbox.checked).toBe(initialChecked);
    await user.click(ctrlCheckbox);
    expect(ctrlCheckbox.checked).toBe(!initialChecked);
    expect(sensCheckbox.checked).toBe(!initialChecked);
    await user.click(ctrlCheckbox);
    expect(ctrlCheckbox.checked).toBe(initialChecked);
    expect(sensCheckbox.checked).toBe(initialChecked);

    // Clicking detail icon opens SchoolCourseDialog showing authoritative (未) mapping banner
    await user.click(screen.getByRole('button', { name: '查看 数字化设计及实践（未） 详情' }));
    expect(await screen.findByRole('heading', { name: '数字化设计及实践（未）' })).toBeInTheDocument();
    expect(screen.getByText('对应原课：数字化设计 · 1000305410060 · 3cr · 大二下')).toBeInTheDocument();
  }, 15000);

  it('renders fixed completed 理论力学C in 已完成 row above 大二下 as read-only and clickable for detail', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);

    const schoolTable = screen.getByRole('table', { name: '按学期排列的校内课程' });
    const rowHeaders = Array.from(schoolTable.querySelectorAll('tbody th')).map((th) => th.textContent);
    expect(rowHeaders[0]).toBe('已完成');
    expect(rowHeaders[1]).toBe('大二下');

    const completedRow = schoolTable.querySelector('tbody tr')!;
    expect(completedRow.textContent).toContain('理论力学C');
    expect(completedRow.textContent).toContain('3 cr');
    expect(completedRow.querySelector('.MuiChip-deleteIcon')).toBeNull();
    expect(completedRow.querySelector('button[aria-label*="添加"]')).toBeNull();

    await user.click(screen.getByText(/理论力学C/));
    expect(await screen.findByRole('heading', { name: '理论力学C' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '移出方案' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /加入/ })).not.toBeInTheDocument();
  }, 15000);

  it('unlocks Settings rebalance card only after holding the lock button for 5 seconds', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: '设置' }));
    const lockBtn = await screen.findByRole('button', { name: '长按 5 秒解锁配平操作' });
    expect(screen.getByRole('region', { name: '配平操作已锁定' })).toBeInTheDocument();

    vi.useFakeTimers();
    try {
      // Holding < 5s and releasing stays locked
      fireEvent.pointerDown(lockBtn, { pointerType: 'mouse', button: 0 });
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      fireEvent.pointerUp(lockBtn);
      expect(screen.getByRole('region', { name: '配平操作已锁定' })).toBeInTheDocument();

      // Holding full 5s unlocks and enables inner controls
      fireEvent.pointerDown(lockBtn, { pointerType: 'mouse', button: 0 });
      act(() => {
        vi.advanceTimersByTime(5000);
      });
    } finally {
      vi.useRealTimers();
    }

    expect(screen.queryByRole('region', { name: '配平操作已锁定' })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const autoBalanceSwitch = screen.getByRole('checkbox', { name: '自动配平开关' });
    expect(autoBalanceSwitch).toBeEnabled();
    expect(autoBalanceSwitch).not.toBeChecked();
    await user.click(autoBalanceSwitch);
    expect(autoBalanceSwitch).toBeChecked();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }, 15000);
});
