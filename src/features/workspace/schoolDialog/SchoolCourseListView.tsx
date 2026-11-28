import type { ReactNode } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  InfoCircleIcon,
  SearchLensIcon,
} from '../../../components/AppIcons';
import { AdvisorRepository } from '../../../services/advisorRepository';
import type { CourseSource } from '../../../services/courseCatalog';
import { preloadSchoolDetail } from '../../../services/prefetchManager';
import { getFutureImTagStyles } from '../../../theme/advisorTheme';
import { SEMESTER_LABELS } from '../../../types/advisor';
import type { SemesterCode } from '../../../types/advisor';
import { ForeignCourseListView } from '../foreignDialog/ForeignCourseListView';
import { PAGE_SIZE, PLAN_SEMESTERS } from './schoolCatalogHelpers';
import type { SchoolCourseListItem, SchoolDialogView } from './schoolCatalogHelpers';
import { SourceDetails } from './SchoolCourseDetailView';

interface SchoolCourseListViewProps {
  view: SchoolDialogView;
  query: string;
  semester: SemesterCode | '';
  page: number;
  listError: boolean;
  listReady: boolean;
  results: SchoolCourseListItem[];
  unlinkedResults: CourseSource[];
  themeMode: 'light' | 'dark';
  retryButton: ReactNode;
  onViewChange: (view: SchoolDialogView) => void;
  onQueryChange: (query: string) => void;
  onSemesterChange: (semester: SemesterCode | '') => void;
  onPageChange: (page: number) => void;
  onSelectDetail: (code: string) => void;
  onSelectForeignDetail: (catalogId: string) => void;
  draftForeignCredits: Record<string, number>;
  onChangeDraftForeignCredits: (catalogId: string, credits: number) => void;
  onClose: () => void;
  renderAction: (code: string) => ReactNode;
}

/** Unified course browser across recommended school list, foreign courses, full catalog, and unlinked sources. */
export function SchoolCourseListView({
  view,
  query,
  semester,
  page,
  listError,
  listReady,
  results,
  unlinkedResults,
  themeMode,
  retryButton,
  onViewChange,
  onQueryChange,
  onSemesterChange,
  onPageChange,
  onSelectDetail,
  onSelectForeignDetail,
  draftForeignCredits,
  onChangeDraftForeignCredits,
  onClose,
  renderAction,
}: SchoolCourseListViewProps) {
  const count = view === 'unlinked' ? unlinkedResults.length : results.length;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);

  return (
    <>
      <Tabs
        value={view}
        onChange={(_, value: SchoolDialogView) => onViewChange(value)}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ mb: 1.5 }}
      >
        <Tab value="plan" label="推荐校内课程" />
        <Tab value="foreign" label="国外课" />
        <Tab value="catalog" label="全校课库" />
        <Tab value="unlinked" label="未关联" />
      </Tabs>

      {view === 'foreign' ? (
        <ForeignCourseListView
          selectedSemester={semester}
          draftCreditsById={draftForeignCredits}
          onChangeDraftCredits={onChangeDraftForeignCredits}
          onSelectDetail={onSelectForeignDetail}
          onClose={onClose}
        />
      ) : (
        <>
          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
            <TextField
              size="small"
              fullWidth
              placeholder="搜索课名 / 课号 / 学院"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchLensIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            {(view === 'plan' || view === 'catalog') && (
              <TextField
                id="school-course-semester"
                size="small"
                label="学期"
                select
                slotProps={{ inputLabel: { shrink: true } }}
                value={semester}
                onChange={(event) => onSemesterChange(event.target.value as SemesterCode | '')}
                sx={{ minWidth: { sm: 132 } }}
              >
                <MenuItem value="">全部学期</MenuItem>
                {PLAN_SEMESTERS.map((code) => (
                  <MenuItem key={code} value={code}>{SEMESTER_LABELS[code]}</MenuItem>
                ))}
              </TextField>
            )}
          </Stack>
          {view === 'unlinked' && (
            <Typography display="block" variant="caption" color="text.secondary" sx={{ mt: 1 }}>
              缺课号原始记录
            </Typography>
          )}
          {listError && <Alert severity="error" action={retryButton} sx={{ mt: 1.5 }}>加载失败</Alert>}
          {!listError && !listReady && (
            <Stack spacing={0.75} role="status" aria-label="加载课程列表" sx={{ mt: 1.5 }}>
              <Skeleton variant="rounded" height={54} />
              <Skeleton variant="rounded" height={54} />
              <Skeleton variant="rounded" height={54} />
            </Stack>
          )}
          {listReady && (
            <>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ my: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  {count ? `${count.toLocaleString('zh-CN')} 条` : '无匹配记录'}
                </Typography>
                {view === 'catalog' && semester !== '' && (
                  <Button
                    size="small"
                    sx={{ minHeight: 0, py: 0, px: 0.75, fontSize: 12 }}
                    onClick={() => onSemesterChange('')}
                  >
                    全部学期
                  </Button>
                )}
              </Stack>
              {view === 'unlinked' ? (
                unlinkedResults.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE).map((source, index) => (
                  <SourceDetails key={safePage * PAGE_SIZE + index} source={source} showCourseName />
                ))
              ) : (
                <Stack spacing={0.75}>
                  {results.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE).map((item) => {
                    const imTagStyle = getFutureImTagStyles(
                      AdvisorRepository.getFutureImCurriculumTag(item.code),
                      themeMode,
                    );
                    return (
                      <Paper
                        key={item.code}
                        variant="outlined"
                        sx={{
                          p: 1.1,
                          ...(imTagStyle && {
                            bgcolor: imTagStyle.bgcolor,
                            borderColor: imTagStyle.borderColor,
                            borderWidth: 1.5,
                          }),
                        }}
                      >
                        <Stack direction="row" alignItems="center" gap={0.8}>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
                              <Typography
                                variant="body2"
                                fontWeight={700}
                                noWrap
                                title={item.name}
                                sx={{
                                  maxWidth: '100%',
                                  color: imTagStyle ? imTagStyle.textColor : 'text.primary',
                                }}
                              >
                                {item.name}
                              </Typography>
                              {imTagStyle && (
                                <Chip
                                  size="small"
                                  label={imTagStyle.label}
                                  sx={{
                                    height: 18,
                                    fontSize: 10,
                                    bgcolor: imTagStyle.badgeBg,
                                    color: imTagStyle.badgeText,
                                    flexShrink: 0,
                                  }}
                                />
                              )}
                            </Stack>
                            <Typography
                              display="block"
                              noWrap
                              variant="caption"
                              title={item.summary}
                              sx={{
                                color: imTagStyle ? imTagStyle.textColor : 'text.secondary',
                                opacity: imTagStyle ? 0.88 : 1,
                              }}
                            >
                              {item.summary}
                            </Typography>
                          </Box>
                          <Stack direction="row" alignItems="center" spacing={0.6} sx={{ flexShrink: 0 }}>
                            <Tooltip title="详情">
                              <IconButton
                                size="small"
                                onClick={() => onSelectDetail(item.code)}
                                onPointerEnter={() => preloadSchoolDetail(item.code)}
                                onFocus={() => preloadSchoolDetail(item.code)}
                                aria-label={`查看 ${item.name} ${item.code}`}
                                sx={imTagStyle ? { color: imTagStyle.textColor } : undefined}
                              >
                                <InfoCircleIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            {renderAction(item.code)}
                          </Stack>
                        </Stack>
                      </Paper>
                    );
                  })}
                </Stack>
              )}
              {count > PAGE_SIZE && (
                <Stack direction="row" alignItems="center" justifyContent="center" gap={1} sx={{ mt: 1.5 }}>
                  <Tooltip title="上一页">
                    <span>
                      <IconButton size="small" aria-label="上一页" disabled={safePage === 0} onClick={() => onPageChange(safePage - 1)}>
                        <ChevronLeftIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Chip size="small" label={`${safePage + 1} / ${totalPages}`} />
                  <Tooltip title="下一页">
                    <span>
                      <IconButton size="small" aria-label="下一页" disabled={safePage + 1 >= totalPages} onClick={() => onPageChange(safePage + 1)}>
                        <ChevronRightIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
