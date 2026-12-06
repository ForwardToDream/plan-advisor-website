import React from 'react';
import { gzipSync } from 'node:zlib';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdvisorProvider } from '../../store/AdvisorContext';
import { STORAGE_KEY } from '../../store/localPersistence';
import { buildDefaultPresetPlan } from '../../services/smartSolver';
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

  it('keeps thesis switch un-rebalanced by default, updates target foreign count via Settings, and opens unified CourseModule', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    // Initial 60 / 60 badge appears (in both AppBar chip and SummaryPanel gate), and 3-module structure renders
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);
    expect(screen.getByText('项目制训练')).toBeInTheDocument();
    expect(screen.getByText('课程模块')).toBeInTheDocument();
    expect(screen.queryByText('专业核心课')).not.toBeInTheDocument();
    expect(screen.queryByText('个性化')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '重置' })).not.toBeInTheDocument();
    expect(screen.getByText(/数据非官方来源，.*使用时请一定自行核对/)).toBeInTheDocument();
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

    expect(screen.queryByRole('button', { name: '按偏好重算整套方案' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '恢复默认偏好' })).toBeInTheDocument();

    fireEvent.change(projSlider, { target: { value: 3 } });
    fireEvent.change(foreignSlider, { target: { value: 3 } });

    const lockBtn = screen.getByRole('button', { name: '长按 3 秒解锁配平操作' });
    vi.useFakeTimers();
    try {
      fireEvent.pointerDown(lockBtn, { pointerType: 'mouse', button: 0 });
      act(() => {
        vi.advanceTimersByTime(3000);
      });
    } finally {
      vi.useRealTimers();
    }

    await user.click(screen.getByRole('button', { name: '重排全方案' }));
    await user.click(screen.getByRole('button', { name: '返回' }));

    await waitFor(() => {
      expect(screen.getAllByText('60 / 60').length).toBeGreaterThan(0);
      expect(screen.getAllByRole('button', { name: '删除项目' })).toHaveLength(3);
      const courseTable = screen.getByRole('table', { name: '按学期排列的课程模块' });
      expect(courseTable.querySelectorAll('[data-course-bucket="foreign_new"]')).toHaveLength(3);
    });

    // Tap policy gate card to verify InfoTooltip works on single tap/click
    await user.click(screen.getByText('实践'));
    expect(await screen.findByText('严格实践 ≥ 37.5 学分（25%）')).toBeInTheDocument();
  }, 15000);

  it('hides back arrow when opening foreign detail from CourseModule table, and opens foreign tab from add dialog', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);

    // Clicking a foreign course chip directly from CourseModule opens detail WITHOUT 返回列表 arrow,
    // puts 移出国外课 button at bottom-right (not in title bar), uses icon metadata + 2~3 slider
    await user.click(screen.getByText(/机器人操作/));
    const closeBtn = await screen.findByRole('button', { name: '关闭' }, { timeout: 4000 });
    const removeBtn = screen.getByRole('button', { name: '移出国外课' });
    const heading = screen.getByRole('heading', { name: '机器人操作' });
    expect(heading.parentElement).not.toContainElement(removeBtn);
    expect(closeBtn.parentElement).not.toContainElement(removeBtn);
    expect(screen.queryByRole('button', { name: '返回列表' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /核心课/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/随方案导出/)).not.toBeInTheDocument();
    expect(screen.getByText(/聚焦机械臂灵巧操作/)).toBeInTheDocument();
    expect(screen.queryByText(/本地拟定/)).not.toBeInTheDocument();
    expect(screen.queryByText(/项目提案 10%/)).not.toBeInTheDocument();

    const detailCreditSlider = screen.getByRole('slider', { name: '认定学分' });
    expect(detailCreditSlider).toHaveAttribute('aria-valuemin', '2');
    expect(detailCreditSlider).toHaveAttribute('aria-valuemax', '3');
    fireEvent.change(detailCreditSlider, { target: { value: 2.5 } });

    // Update semester inside unified dialog and verify chip moves to 大三暑期 row with 2.5 cr
    await user.click(screen.getByRole('combobox', { name: '授课学期' }));
    await user.click(await screen.findByRole('option', { name: '大三暑期' }));
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: '授课学期' })).toHaveTextContent('大三暑期');
    });

    await user.click(closeBtn);
    await waitFor(() => {
      const courseTable = screen.getByRole('table', { name: '按学期排列的课程模块' });
      const summer3Row = Array.from(courseTable.querySelectorAll('tbody tr')).find(
        (tr) => tr.querySelector('th')?.textContent === '大三暑期',
      );
      expect(summer3Row?.textContent).toContain('机器人操作 · 2.5');
    });

    // Open unified dialog via 大三上 +, verify tab order & foreign tab credit sliders without crown buttons
    await user.click(screen.getByRole('button', { name: '大三上添加课程' }));
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['推荐校内课程', '国外课', '全校课库', '未关联']);

    await user.click(screen.getByRole('tab', { name: '国外课' }));
    expect(await screen.findByPlaceholderText('自定义课名')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('搜索课名 / 院校 / 方向')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: '自定义国外课学分' })).toBeInTheDocument();
    expect(screen.getAllByRole('slider', { name: /学分$/ }).length).toBeGreaterThan(2);
    expect(screen.queryByRole('button', { name: /设为?核心课/ })).not.toBeInTheDocument();
    const detailButtons = screen.getAllByRole('button', { name: /^查看 / });
    await user.click(detailButtons[0]);
    expect(await screen.findByRole('button', { name: '返回列表' })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: '认定学分' })).toBeInTheDocument();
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
    const schoolTable = screen.getByRole('table', { name: '按学期排列的课程模块' });
    const schoolChip = schoolTable.querySelector('.MuiChip-clickable');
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

  it('renders fixed 理论力学C in 已完成 row, adds courses with crown as core, toggles crown in detail header, and places remove button at bottom-right above raw sources', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);

    const courseTable = screen.getByRole('table', { name: '按学期排列的课程模块' });
    const rowHeaders = Array.from(courseTable.querySelectorAll('tbody th')).map((th) => th.textContent);
    expect(rowHeaders[0]).toBe('已完成');
    expect(rowHeaders[1]).toBe('大二下');

    const completedRow = courseTable.querySelector('tbody tr')!;
    expect(completedRow.textContent).toContain('理论力学C · 3');
    expect(completedRow.textContent).not.toContain('cr');
    expect(completedRow.textContent).not.toContain(' · 3 力');
    expect(completedRow.querySelector('.MuiChip-deleteIcon')).toBeNull();
    expect(completedRow.querySelector('button[aria-label*="添加"]')).toBeNull();
    expect(screen.getByText('通用必修')).toBeInTheDocument();
    expect(screen.getByText('通用选修')).toBeInTheDocument();
    expect(screen.getByText('国外课')).toBeInTheDocument();
    expect(screen.getByText('核心课')).toBeInTheDocument();

    // Fixed 理论力学C detail shows crown toggle in header and NO remove button
    await user.click(screen.getByText(/理论力学C/));
    expect(await screen.findByRole('heading', { name: '理论力学C' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '移出方案' })).not.toBeInTheDocument();
    const fixedCrownBtn = screen.getByRole('button', { name: '指定为核心课' });
    expect(fixedCrownBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(fixedCrownBtn);
    expect(screen.getByRole('button', { name: '取消核心课' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '关闭' }));
    expect(completedRow.querySelector('[aria-label="核心课"]')).not.toBeNull();

    // Open add dialog from 大三上, add a course directly as core via crown button left of +
    await user.click(screen.getByRole('button', { name: '大三上添加课程' }));
    const crownAddButtons = await screen.findAllByRole('button', { name: '加入大三上并设为核心课' });
    const firstRowPaper = crownAddButtons[0].closest('.MuiPaper-root')!;
    const addedCourseName = firstRowPaper.querySelector('p')?.textContent ?? '';
    expect(addedCourseName.length).toBeGreaterThan(0);
    await user.click(crownAddButtons[0]);
    await user.click(screen.getByRole('button', { name: '关闭' }));

    // Verify added course appears in 大三上 row with crown icon and open its detail
    const fall3Row = Array.from(courseTable.querySelectorAll('tbody tr')).find(
      (tr) => tr.querySelector('th')?.textContent === '大三上',
    )!;
    await waitFor(() => {
      expect(fall3Row.textContent).toContain(addedCourseName);
    });
    const addedChip = Array.from(fall3Row.querySelectorAll('.MuiChip-root')).find((el) =>
      el.textContent?.includes(addedCourseName),
    )!;
    expect(addedChip.querySelector('[aria-label="核心课"]')).not.toBeNull();

    await user.click(addedChip);
    const detailCrownBtn = await screen.findByRole('button', { name: '取消核心课' });
    const heading = screen.getByRole('heading', { name: addedCourseName });
    // Crown toggle sits next to dialog title; red remove button sits outside heading header above divider
    expect(heading.parentElement).toContainElement(detailCrownBtn);
    const detailRemoveBtn = screen.getByRole('button', { name: '移出方案' });
    expect(heading.parentElement).not.toContainElement(detailRemoveBtn);

    await user.click(detailCrownBtn);
    expect(screen.getByRole('button', { name: '指定为核心课' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(detailRemoveBtn);
    await waitFor(() => {
      expect(fall3Row.textContent).not.toContain(addedCourseName);
    });
  }, 45000);

  it('unlocks Settings rebalance card only after holding the lock button for 3 seconds', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: '设置' }));
    const lockBtn = await screen.findByRole('button', { name: '长按 3 秒解锁配平操作' });
    expect(screen.getByRole('region', { name: '配平操作已锁定' })).toBeInTheDocument();

    vi.useFakeTimers();
    try {
      // Holding < 3s and releasing stays locked
      fireEvent.pointerDown(lockBtn, { pointerType: 'mouse', button: 0 });
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      fireEvent.pointerUp(lockBtn);
      expect(screen.getByRole('region', { name: '配平操作已锁定' })).toBeInTheDocument();

      // Holding full 3s unlocks and enables inner controls
      fireEvent.pointerDown(lockBtn, { pointerType: 'mouse', button: 0 });
      act(() => {
        vi.advanceTimersByTime(3000);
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

  it('selects non-summer semesters for projects, edits Attachment 3 dossier, and opens lazy ExportDialog', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    expect((await screen.findAllByText('60 / 60')).length).toBeGreaterThan(0);

    // Project semester selector allows only 2-2, 3-1, 3-2, 4-1 (excluding summer -3 and thesis 4-2)
    await user.click(screen.getByRole('combobox', { name: '课题 1 学期' }));
    const semOptions = await screen.findAllByRole('option');
    expect(semOptions.map((o) => o.textContent)).toEqual(['大二下', '大三上', '大三下', '大四上']);
    await user.click(screen.getByRole('option', { name: '大二下' }));

    // Edit Attachment 3 dossier dialog, verify clickable 待填 badge jump, inline highlighted marks & live trackType switch
    await user.click(screen.getByRole('button', { name: '编辑课题 1 任务书' }));
    expect(await screen.findByRole('heading', { name: /课题1.*待填/ }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText('2027年2月 — 2027年7月')).toBeInTheDocument();
    const pendingBadge = screen.getByRole('button', { name: /跳至下一处待填/ });
    expect(pendingBadge).toHaveTextContent(/^待填 \d+$/);
    await user.click(pendingBadge);
    const contentArea = screen.getByLabelText('项目内容') as HTMLTextAreaElement;
    expect(contentArea.value.slice(contentArea.selectionStart, contentArea.selectionEnd)).toBe(
      '「待填：依托科研项目名称及编号」',
    );
    const inlineMarks = document.querySelectorAll('mark[data-placeholder-highlight="true"]');
    expect(inlineMarks.length).toBeGreaterThan(0);
    expect(Array.from(inlineMarks).some((el) => el.textContent === '「待填：依托科研项目名称及编号」')).toBe(true);
    expect((screen.getByLabelText('成果提交') as HTMLTextAreaElement).value).toContain(
      '软件系统或工程设计文档',
    );
    await user.click(screen.getByRole('button', { name: '科研论文' }));
    await waitFor(() => {
      expect((screen.getByLabelText('预期成果') as HTMLTextAreaElement).value).toContain(
        '论文或研究报告题目',
      );
      expect((screen.getByLabelText('成果提交') as HTMLTextAreaElement).value).toContain(
        '学术论文初稿',
      );
    });
    await user.click(screen.getByRole('button', { name: '关闭' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Open lazy ExportDialog and verify default-expanded ephemeral identity fields stay strictly in memory
    await user.click(screen.getByRole('button', { name: '导出' }));
    expect(await screen.findByText('导出材料')).toBeInTheDocument();
    expect(screen.getByText('临时信息')).toBeInTheDocument();
    const studentNameInput = screen.getByLabelText('学生姓名');
    const fetchMock = vi.mocked(globalThis.fetch);
    const putCallsBefore = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').length;
    await user.type(studentNameInput, '隐私测试姓名');
    expect(studentNameInput).toHaveValue('隐私测试姓名');
    expect(localStorage.getItem(STORAGE_KEY) ?? '').not.toContain('隐私测试姓名');
    const putCallsAfter = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').length;
    expect(putCallsAfter).toBe(putCallsBefore);

    expect(screen.getByRole('button', { name: '全部打包（ZIP）' })).toBeInTheDocument();
    expect(screen.getByText('附件 1 · 培养方案')).toBeInTheDocument();
    expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === '附件 3 · 课题1——「待填」')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'JSON 备份' })).toBeInTheDocument();
  }, 30000);

  it('opens foreign course detail cleanly for retired-catalog and custom foreign chips and closes dialog on remove', async () => {
    const legacyPlan = buildDefaultPresetPlan();
    legacyPlan.foreignCourses = [
      {
        id: 'fc-legacy-isaac',
        catalogId: 'FC-ISAAC-SIM2REAL',
        name: '仿真与实机迁移',
        university: 'NVIDIA / MIT / ETH',
        credits: 3,
        sem: '3-1',
      },
      ...legacyPlan.foreignCourses.slice(0, 1),
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ plan: legacyPlan }));

    const user = userEvent.setup();
    renderWorkspace();
    expect(await screen.findByText(/仿真与实机迁移/)).toBeInTheDocument();

    // Clicking the retired-catalog foreign chip MUST open its detail view, NOT the "选择课程" picker
    await user.click(screen.getByText(/仿真与实机迁移/));
    expect(await screen.findByRole('heading', { name: '仿真与实机迁移' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '选择课程' })).not.toBeInTheDocument();
    expect(screen.getByRole('slider', { name: '认定学分' })).toBeInTheDocument();
    expect(screen.getByText('自定义')).toBeInTheDocument();
    expect(screen.queryByText(/随方案导出/)).not.toBeInTheDocument();

    // Removing a directly-opened custom foreign course cleanly closes the dialog instead of falling through to list view
    await user.click(screen.getByRole('button', { name: '移出国外课' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.queryByText(/仿真与实机迁移/)).not.toBeInTheDocument();
    });
  }, 15000);
});
