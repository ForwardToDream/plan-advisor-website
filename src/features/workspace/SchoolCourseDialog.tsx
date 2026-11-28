import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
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
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { AdvisorRepository, getSchoolCourseWeight } from '../../services/advisorRepository';
import { getFutureImTagStyles } from '../../theme/advisorTheme';
import { useCompactViewport } from '../../theme/layout';
import {
  getCachedCatalogCourse,
  getCachedCourseCatalogIndex,
  readCatalogCourse,
  readCourseCatalogIndex,
  readUnlinkedCourseSources,
} from '../../services/courseCatalog';
import type { CourseCatalogRecord, CourseField, CourseSource } from '../../services/courseCatalog';
import { preloadSchoolDetail } from '../../services/prefetchManager';
import {
  getAllCoreManagedCodes,
  getAuthoritativeCoreGroups,
  getFixedMajorSchoolCodes,
  getFixedMajorSchoolCourse,
  getSchoolConflictCodes,
  isCoreManagedCourseCode,
  isFixedMajorSchoolCourseCode,
} from '../../services/smartSolver';
import type { AuthoritativeCoreGroup, FixedMajorSchoolCourse } from '../../services/smartSolver';
import { InfoTooltip } from '../../components/InfoTooltip';
import { useAdvisor } from '../../store/AdvisorContext';
import { SEMESTER_LABELS } from '../../types/advisor';
import type { CuratedSchoolCourse, ImCoreCourse, SemesterCode } from '../../types/advisor';

const PLAN_SEMESTERS: SemesterCode[] = ['2-2', '2-3', '3-1', '3-2', '3-3', '4-1', '4-2'];
const PLAN_SEMESTER_SET = new Set<string>(PLAN_SEMESTERS);
const GENERIC_SEMESTER_MAP: Record<string, SemesterCode[]> = {
  '春季(第2学期)': ['2-2', '3-2', '4-2'],
  '秋季(第1学期)': ['3-1', '4-1'],
  '夏季(第3学期)': ['2-3', '3-3'],
};

function expandCatalogSemesters(semesters: string[]): SemesterCode[] {
  const expanded: SemesterCode[] = [];
  for (const s of semesters) {
    if (PLAN_SEMESTER_SET.has(s)) {
      expanded.push(s as SemesterCode);
    } else if (s in GENERIC_SEMESTER_MAP) {
      expanded.push(...GENERIC_SEMESTER_MAP[s]);
    }
  }
  return [...new Set(expanded)];
}

function resolveCatalogTargetSemester(
  semesters: string[],
  selectedSemester: SemesterCode | '',
  initialSemester?: SemesterCode,
): SemesterCode {
  if (selectedSemester) return selectedSemester;
  const expanded = expandCatalogSemesters(semesters);
  if (expanded.length > 0) return expanded[0];
  return initialSemester ?? '3-1';
}

function buildCustomSchoolCourse(
  record: CourseCatalogRecord,
  targetSem: SemesterCode,
): CuratedSchoolCourse {
  const rawLec = record.summary.lecture_hours;
  const lecHrs = typeof rawLec === 'number' ? rawLec : null;
  const zeroLec = record.summary.practice_credit_eligible === true;
  const isEnglish =
    record.summary.is_english === true ||
    record.name.includes('全英文') ||
    record.name.includes('英文授课');
  const colleges =
    record.offeringColleges.length > 0 ? record.offeringColleges : record.curriculumColleges;
  const programs = Array.isArray(record.summary.programs)
    ? record.summary.programs.map(String)
    : [];
  const countsAsImOverlap = programs.some(
    (program) => program.includes('智能制造工程专业') && !program.includes('未来技术'),
  );
  const isGradBridging =
    /^[23]/.test(record.code) ||
    Boolean(record.level && (record.level.includes('研') || record.level.includes('博')));
  return {
    code: record.code,
    name: record.name,
    level: record.level ?? '本科',
    credits: record.credits ?? 0,
    lecHrs,
    zeroLec,
    courseAttr: typeof record.summary.course_attr === 'string' ? record.summary.course_attr : null,
    isEnglish,
    sem: targetSem,
    isSummerOnly: targetSem === '2-3' || targetSem === '3-3',
    colleges,
    countsAsImOverlap,
    isGradBridging,
  };
}

const PAGE_SIZE = 36;
const SOURCES: Record<string, string> = {
  curriculum: '培养方案',
  focused_curriculum: '重点专业培养方案',
  fixed_curriculum: '大师班基础课程模板',
  general_education: '通识课程',
  humanities: '人文素质课',
  innovation: '创新创业课',
  core_workbook: '专业核心课清单',
  extracurricular: '课外素质课程',
};

const FIELD_LABELS: Record<string, string> = {
  course_code: '课号', course_name: '课程名称', level: '课程层次',
  credits: '学分', lecture_hours: '讲授学时', digital_hours: '数字化学习学时',
  lab_hours: '实验学时', computer_hours: '上机学时', practice_hours: '实践学时',
  design_hours: '课程设计学时', extra_credits: '课外学分', extra_hours: '课外学时',
  extracurricular_credits: '课外学分', extracurricular_hours: '课外学时', hours: '总学时',
  semesters: '建议修读学期', suggested_semesters: '建议修读学期', attrs: '课程性质',
  course_attr: '课程性质', course_system: '课程体系', course_category: '课程类别',
  category: '类别', college: '方案执行学院', colleges: '收录学院',
  offering_school: '开课学院', program: '培养方案', aliases: '其他课程名称',
  req_note: '学分要求及备注', note: '备注',
  credit_requirement_note: '学分要求及备注', major: '专业', variant: '方案版本',
  theory_credits: '理论学分', lab_credits: '实验学分',
};

const FEATURE_LABELS: Record<string, string> = {
  is_core_star: '核心通识课',
  is_online_mooc: '网络通识课',
  is_fixed_do_not_modify: '固定模块',
  is_optional_outside_fixed_sum: '可选且不计入固定学分',
};

const TIME_FIELDS = [
  'hours', 'lecture_hours', 'digital_hours', 'lab_hours', 'computer_hours', 'practice_hours',
  'design_hours', 'extra_hours', 'extracurricular_hours',
];

function visibleFacts(fields: Record<string, CourseField>): [string, string][] {
  return Object.entries(fields).flatMap(([field, value]) => {
    const label = FIELD_LABELS[field];
    if (!label || value === null || typeof value === 'boolean') return [];
    const text = Array.isArray(value) ? value.filter(Boolean).join('、') : String(value).trim();
    if (!text || (TIME_FIELDS.includes(field) && Number(text) === 0)) return [];
    return [[label, text]];
  });
}

function positiveFeatures(fields: Record<string, CourseField>) {
  return Object.entries(FEATURE_LABELS).filter(([key]) => fields[key] === true).map(([, label]) => label);
}

function CourseFields({ facts, features = [] }: { facts: [string, string][], features?: string[] }) {
  return (
    <>
      {features.length > 0 && (
        <Typography display="block" variant="caption" color="text.secondary" sx={{ mb: 0.75 }}>
          {features.join(' · ')}
        </Typography>
      )}
      {facts.length > 0 && (
        <Box
          component="dl"
          sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '5px 12px', m: 0 }}
        >
          {facts.map(([label, value], index) => (
            <Box key={index} sx={{ display: 'contents' }}>
              <Typography component="dt" variant="caption" color="text.secondary" sx={{ alignSelf: 'start' }}>
                {label}
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                {value}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </>
  );
}

function Disclosure({ label, children }: { label: string, children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Box
      component="details"
      onToggle={(event) => setExpanded(event.currentTarget.open)}
      sx={{ borderTop: 1, borderColor: 'divider' }}
    >
      <Typography
        component="summary"
        variant="body2"
        noWrap
        title={label}
        sx={{ cursor: 'pointer', py: 1, listStylePosition: 'inside' }}
      >
        {label}
      </Typography>
      {expanded && <Box sx={{ pl: 1.5, pb: 1 }}>{children}</Box>}
    </Box>
  );
}

function SourceDetails({ source, showCourseName = false }: { source: CourseSource, showCourseName?: boolean }) {
  const context = source.fields.program ?? source.fields.major;
  const label = [
    showCourseName ? source.fields.course_name : null,
    context,
    source.page !== null ? `第 ${source.page} 页` : null,
  ].filter(Boolean).join(' · ') || SOURCES[source.kind] || source.file;
  const location = [SOURCES[source.kind], source.file,
    source.page !== null ? `PDF 第 ${source.page} 页` : null].filter(Boolean).join(' · ');
  return (
    <Disclosure label={label}>
      <Typography display="block" variant="caption" color="text.secondary" sx={{ mb: 0.75, overflowWrap: 'anywhere' }}>
        {location}
      </Typography>
      <CourseFields facts={visibleFacts(source.fields)} features={positiveFeatures(source.fields)} />
    </Disclosure>
  );
}

function CourseDetails({ course, themeMode }: { course: CourseCatalogRecord, themeMode: 'light' | 'dark' }) {
  const offeringCollege = course.offeringColleges.length === 1 ? course.offeringColleges[0] : undefined;
  const collegeName = course.offeringColleges.length === 0
    ? AdvisorRepository.getSchoolCourseCollege(course.code)?.name
    : offeringCollege;
  const imTagStyle = getFutureImTagStyles(
    AdvisorRepository.getFutureImCurriculumTag(course.code),
    themeMode,
  );
  const rawSources = course.sources.filter(({ kind }) => kind in SOURCES);
  const summary = [
    course.code,
    course.credits !== null ? `${course.credits} 学分` : null,
  ].filter(Boolean).join(' · ');
  const hours = Object.fromEntries(TIME_FIELDS.map((field) => [field, course.summary[field] ?? null]));
  const facts = visibleFacts({
    semesters: course.semesters,
    ...hours,
    level: course.level,
    attrs: course.summary.attrs ?? course.summary.course_attr ?? null,
    category: course.summary.category ?? null,
    offering_school: course.offeringColleges.length > 1 ? course.offeringColleges : null,
    aliases: course.aliases,
  });
  const features = [...new Set(rawSources.flatMap(({ fields }) => positiveFeatures(fields)))];
  return (
    <>
      <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={1.25} rowGap={0.5} sx={{ mb: 1 }}>
        <Typography noWrap title={summary} variant="body2" color="text.secondary">
          {summary}
        </Typography>
        {collegeName && (
          <Typography
            title={`${offeringCollege ? '开课学院' : '课池学院参考'} · ${collegeName}`}
            variant="body2"
            color="text.secondary"
            sx={{ overflowWrap: 'anywhere' }}
          >
            {collegeName}
          </Typography>
        )}
        {imTagStyle && (
          <Chip
            size="small"
            label={imTagStyle.fullLabel}
            sx={{
              height: 20,
              fontSize: 11,
              bgcolor: imTagStyle.badgeBg,
              color: imTagStyle.badgeText,
            }}
          />
        )}
      </Stack>
      {(facts.length > 0 || features.length > 0) && (
        <Box component="section" aria-label="课程信息" sx={{ mb: 1.25 }}>
          <CourseFields facts={facts} features={features} />
        </Box>
      )}
      {rawSources.length > 0 && (
        <Disclosure label={`原始资料（${rawSources.length}）`}>
          {rawSources.map((source, index) => <SourceDetails key={index} source={source} />)}
        </Disclosure>
      )}
    </>
  );
}

function LocalCoursePreview({
  course,
  themeMode,
}: {
  course: CuratedSchoolCourse;
  themeMode: 'light' | 'dark';
}) {
  const college = AdvisorRepository.getSchoolCourseCollege(course.code, course.colleges);
  const imTagStyle = getFutureImTagStyles(
    AdvisorRepository.getFutureImCurriculumTag(course.code),
    themeMode,
  );
  const summary = `${course.code} · ${course.credits} 学分`;
  const semText = (course.sems ?? [course.sem]).map((s) => SEMESTER_LABELS[s]).join('、');
  const facts: [string, string][] = [
    ['建议修读学期', semText],
    ['课程层次', course.level],
    ...(course.lecHrs !== null ? [['讲授学时', String(course.lecHrs)] as [string, string]] : []),
    ...(course.courseAttr ? [['课程性质', course.courseAttr] as [string, string]] : []),
    ...(course.colleges.length > 1 ? [['收录学院', course.colleges.join('、')] as [string, string]] : []),
  ];

  return (
    <>
      <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={1.25} rowGap={0.5} sx={{ mb: 1 }}>
        <Typography noWrap title={summary} variant="body2" color="text.secondary">
          {summary}
        </Typography>
        {college?.name && (
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {college.name}
          </Typography>
        )}
        {imTagStyle && (
          <Chip
            size="small"
            label={imTagStyle.fullLabel}
            sx={{
              height: 20,
              fontSize: 11,
              bgcolor: imTagStyle.badgeBg,
              color: imTagStyle.badgeText,
            }}
          />
        )}
      </Stack>
      <Box component="section" aria-label="课程信息" sx={{ mb: 1.5 }}>
        <CourseFields facts={facts} />
      </Box>
      <Stack spacing={0.75} role="status" aria-label="加载详细资料" sx={{ pt: 1, borderTop: 1, borderColor: 'divider' }}>
        <Skeleton variant="text" width="38%" height={20} />
        <Skeleton variant="rounded" height={40} />
      </Stack>
    </>
  );
}

type View = 'plan' | 'catalog' | 'unlinked';

function CoreMappingBanner({ group }: { group: AuthoritativeCoreGroup }) {
  const detail = group.members
    .map((m) => `${m.name} · ${m.regularCode} · ${m.regularCredits}cr · ${SEMESTER_LABELS[m.regularSem]}`)
    .join(' ＋ ');
  return (
    <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
      {group.members.length > 1 ? `合修替代：${detail}` : `对应原课：${detail}`}
    </Typography>
  );
}

function LocalCorePreview({ group }: { group: AuthoritativeCoreGroup }) {
  const summary = `${group.code} · ${group.credits} 学分`;
  const facts: [string, string][] = [
    ['建议修读学期', SEMESTER_LABELS[group.sem]],
    ['课程层次', '本科'],
    ...(group.lecHrs !== null ? [['讲授学时', String(group.lecHrs)] as [string, string]] : []),
    ['课程性质', '核心课'],
  ];
  return (
    <>
      <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={1.25} rowGap={0.5} sx={{ mb: 1 }}>
        <Typography noWrap title={summary} variant="body2" color="text.secondary">
          {summary}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          未来技术学院
        </Typography>
      </Stack>
      <Box component="section" aria-label="课程信息" sx={{ mb: 1.5 }}>
        <CourseFields facts={facts} />
      </Box>
      <Stack spacing={0.75} role="status" aria-label="加载详细资料" sx={{ pt: 1, borderTop: 1, borderColor: 'divider' }}>
        <Skeleton variant="text" width="38%" height={20} />
        <Skeleton variant="rounded" height={40} />
      </Stack>
    </>
  );
}

function LocalFixedCoursePreview({
  course,
  themeMode,
}: {
  course: FixedMajorSchoolCourse;
  themeMode: 'light' | 'dark';
}) {
  const college = AdvisorRepository.getSchoolCourseCollege(course.code, course.colleges);
  const imTagStyle = getFutureImTagStyles(
    AdvisorRepository.getFutureImCurriculumTag(course.code),
    themeMode,
  );
  const summary = `${course.code} · ${course.credits} 学分`;
  const facts: [string, string][] = [
    ['修读学期', course.termLabel],
    ['课程层次', '本科'],
    ['讲授学时', String(course.lecHrs)],
    ['课程性质', course.attr],
  ];

  return (
    <>
      <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={1.25} rowGap={0.5} sx={{ mb: 1 }}>
        <Typography noWrap title={summary} variant="body2" color="text.secondary">
          {summary}
        </Typography>
        {college?.name && (
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {college.name}
          </Typography>
        )}
        {imTagStyle && (
          <Chip
            size="small"
            label={imTagStyle.fullLabel}
            sx={{
              height: 20,
              fontSize: 11,
              bgcolor: imTagStyle.badgeBg,
              color: imTagStyle.badgeText,
            }}
          />
        )}
      </Stack>
      <Box component="section" aria-label="课程信息" sx={{ mb: 1.5 }}>
        <CourseFields facts={facts} />
      </Box>
      <Stack spacing={0.75} role="status" aria-label="加载详细资料" sx={{ pt: 1, borderTop: 1, borderColor: 'divider' }}>
        <Skeleton variant="text" width="38%" height={20} />
        <Skeleton variant="rounded" height={40} />
      </Stack>
    </>
  );
}

export function SchoolCourseDialog({
  initialCode,
  initialSemester,
  coreCourse,
  onClose,
}: {
  initialCode?: string;
  initialSemester?: SemesterCode;
  coreCourse?: ImCoreCourse;
  onClose: () => void;
}) {
  const { state, dispatch } = useAdvisor();
  const isCompact = useCompactViewport();
  const [view, setView] = useState<View>('plan');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [semester, setSemester] = useState<SemesterCode | ''>(initialSemester ?? '');
  const [page, setPage] = useState(0);
  const [detailCode, setDetailCode] = useState(initialCode);
  const openedDirectlyToDetail = Boolean(initialCode);
  const [course, setCourse] = useState<CourseCatalogRecord | undefined>(() =>
    initialCode ? getCachedCatalogCourse(initialCode) : undefined,
  );
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof readCourseCatalogIndex>> | undefined>(
    () => getCachedCourseCatalogIndex(),
  );
  const [unlinked, setUnlinked] = useState<CourseSource[]>();
  const [listError, setListError] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [addingCode, setAddingCode] = useState<string | null>(null);

  useEffect(() => {
    setListError(false);
    if (view === 'plan') return;
    let active = true;
    if (view === 'catalog') {
      const cached = getCachedCourseCatalogIndex();
      if (cached) {
        setCatalog(cached);
        return;
      }
      readCourseCatalogIndex().then((index) => {
        if (active) setCatalog(index);
      }).catch(() => { if (active) setListError(true); });
    } else {
      readUnlinkedCourseSources().then((sources) => {
        if (active) setUnlinked(sources);
      }).catch(() => { if (active) setListError(true); });
    }
    return () => { active = false; };
  }, [view, retry]);

  useEffect(() => {
    if (!detailCode) return;
    const cached = getCachedCatalogCourse(detailCode);
    if (cached) {
      setCourse(cached);
      setDetailError(false);
      return;
    }
    let active = true;
    setDetailError(false);
    readCatalogCourse(detailCode).then((record) => {
      if (active) setCourse(record);
    }).catch(() => { if (active) setDetailError(true); });
    return () => { active = false; };
  }, [detailCode, retry]);

  const planPool = AdvisorRepository.getCuratedSchoolPool();
  const planPoolByCode = useMemo(
    () => new Map(planPool.map((item) => [item.code, item])),
    [planPool],
  );
  const catalogByCode = useMemo(
    () => new Map((catalog?.courses ?? []).map((item) => [item.code, item])),
    [catalog],
  );
  const coreManagedCodes = useMemo(() => getAllCoreManagedCodes(), []);
  const fixedSchoolCodes = useMemo(() => getFixedMajorSchoolCodes(), []);
  const coreGroups = useMemo(() => getAuthoritativeCoreGroups(), []);
  const selected = useMemo(
    () => new Set(state.plan.schoolCourseCodes),
    [state.plan.schoolCourseCodes],
  );
  const schoolConflicts = useMemo(
    () => getSchoolConflictCodes(state.plan.schoolCourseCodes),
    [state.plan.schoolCourseCodes],
  );

  const planResults = useMemo(() => {
    if (view !== 'plan') return [];
    const text = deferredQuery.trim().toLowerCase();
    const matches = (values: string[]) => values.some((value) => value.toLowerCase().includes(text));
    const compare = (a: { code: string }, b: { code: string }) => {
      const rank = (code: string) => {
        const tag = AdvisorRepository.getFutureImCurriculumTag(code);
        return tag === 'required' ? 0 : tag === 'elective' ? 1 : 2;
      };
      return (
        rank(a.code) - rank(b.code) ||
        getSchoolCourseWeight(state.preferences, b.code) -
          getSchoolCourseWeight(state.preferences, a.code)
      );
    };
    return planPool
      .filter(
        (item) =>
          !(selected.has(item.code) || coreManagedCodes.has(item.code) || fixedSchoolCodes.has(item.code)) &&
          (!semester || (item.sems ?? [item.sem]).includes(semester)) &&
          matches([item.code, item.name, ...item.colleges]),
      )
      .map((item) => ({
        code: item.code,
        name: item.name,
        summary: [
          item.code,
          `${item.credits} 学分`,
          (item.sems ?? [item.sem]).map((s) => SEMESTER_LABELS[s]).join('/'),
          AdvisorRepository.getSchoolCourseCollege(item.code)?.abbreviation,
        ].filter(Boolean).join(' · '),
      }))
      .sort(compare);
  }, [coreManagedCodes, deferredQuery, fixedSchoolCodes, planPool, selected, semester, state.preferences, view]);

  const catalogResults = useMemo(() => {
    if (view !== 'catalog' || !catalog) return [];
    const text = deferredQuery.trim().toLowerCase();
    const matches = (values: string[]) => values.some((value) => value.toLowerCase().includes(text));
    const compare = (a: { code: string }, b: { code: string }) => {
      const rank = (code: string) => {
        const tag = AdvisorRepository.getFutureImCurriculumTag(code);
        return tag === 'required' ? 0 : tag === 'elective' ? 1 : 2;
      };
      return (
        rank(a.code) - rank(b.code) ||
        getSchoolCourseWeight(state.preferences, b.code) -
          getSchoolCourseWeight(state.preferences, a.code)
      );
    };
    return catalog.courses
      .filter(
        (item) =>
          !(selected.has(item.code) || coreManagedCodes.has(item.code) || fixedSchoolCodes.has(item.code)) &&
          (!semester || expandCatalogSemesters(item.semesters).includes(semester)) &&
          matches([item.code, item.name, ...item.aliases, ...item.offeringColleges, ...item.curriculumColleges]),
      )
      .map((item) => ({
        code: item.code,
        name: item.name,
        summary: [
          item.code,
          item.credits !== null ? `${item.credits} 学分` : '缺学分',
          item.semesters.length > 0 ? item.semesters.join('/') : '学期未标明',
          item.offeringColleges[0] ?? (item.curriculumColleges.length === 1 ? item.curriculumColleges[0] : undefined),
        ].filter(Boolean).join(' · '),
      }))
      .sort(compare);
  }, [catalog, coreManagedCodes, deferredQuery, fixedSchoolCodes, selected, semester, state.preferences, view]);

  const unlinkedResults = useMemo(() => {
    if (view !== 'unlinked' || !unlinked) return [];
    const text = deferredQuery.trim().toLowerCase();
    const matches = (values: string[]) => values.some((value) => value.toLowerCase().includes(text));
    return unlinked.filter((source) =>
      matches([
        source.file,
        String(source.fields.course_name ?? ''),
        String(source.fields.course_code ?? ''),
        String(source.fields.major ?? source.fields.program ?? source.fields.course_category ?? ''),
      ]),
    );
  }, [deferredQuery, unlinked, view]);

  const results = view === 'plan' ? planResults : catalogResults;
  const count = view === 'unlinked' ? unlinkedResults.length : results.length;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const listReady = view === 'plan' || (view === 'catalog' ? Boolean(catalog) : Boolean(unlinked));

  const localDetailCourse = detailCode
    ? (planPoolByCode.get(detailCode) ?? state.plan.customSchoolCourses?.[detailCode])
    : undefined;

  const handleSelectCourse = async (code: string) => {
    if (selected.has(code)) {
      dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code });
      return;
    }
    const poolItem = planPoolByCode.get(code);
    if (poolItem) {
      const targetSem = semester || poolItem.sem;
      dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code, semester: targetSem });
      return;
    }
    setAddingCode(code);
    try {
      const record = course?.code === code ? course : await readCatalogCourse(code);
      if (record.credits === null || record.credits <= 0) {
        dispatch({ type: 'SHOW_TOAST', message: '该课程原始资料缺少学分，无法直接加入配平', severity: 'warning' });
        return;
      }
      const targetSem = resolveCatalogTargetSemester(record.semesters, semester, initialSemester);
      const customCourse = buildCustomSchoolCourse(record, targetSem);
      dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code, semester: targetSem, course: customCourse });
    } catch {
      dispatch({ type: 'SHOW_TOAST', message: '加载课程详情失败，请重试', severity: 'warning' });
    } finally {
      setAddingCode((current) => (current === code ? null : current));
    }
  };

  const showSelection = (code: string) => {
    const knownCredits = planPoolByCode.get(code)?.credits
      ?? (course?.code === code ? course.credits : catalogByCode.get(code)?.credits);
    const missingCredits = !selected.has(code)
      && !planPoolByCode.has(code)
      && (knownCredits === null || knownCredits === undefined || knownCredits <= 0);
    const addLabel = semester ? `加入${SEMESTER_LABELS[semester]}` : '加入';

    if (isFixedMajorSchoolCourseCode(code)) {
      return (
        <Chip
          size="small"
          label="已完成"
          color="primary"
          variant="outlined"
          sx={{ height: 22, fontSize: 11 }}
        />
      );
    }
    if (coreCourse || isCoreManagedCourseCode(code)) {
      return (
        <Chip
          size="small"
          label="核心课"
          color="primary"
          variant="outlined"
          sx={{ height: 22, fontSize: 11 }}
        />
      );
    }
    if (!selected.has(code) && schoolConflicts.has(code)) {
      return (
        <InfoTooltip title="已选同名互斥课程">
          <span>
            <IconButton size="small" disabled aria-label="已选同名互斥课程">
              <LockOutlinedIcon fontSize="small" />
            </IconButton>
          </span>
        </InfoTooltip>
      );
    }
    if (missingCredits) {
      return (
        <InfoTooltip title="缺学分">
          <span>
            <IconButton size="small" disabled aria-label="缺学分">
              <BlockRoundedIcon fontSize="small" />
            </IconButton>
          </span>
        </InfoTooltip>
      );
    }
    if (selected.has(code)) {
      return (
        <Tooltip title="移出">
          <IconButton
            size="small"
            color="error"
            aria-label="移出方案"
            onClick={() => { void handleSelectCourse(code); }}
            sx={{ border: 1, borderColor: 'error.main', borderRadius: 2 }}
          >
            <RemoveRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      );
    }
    return (
      <Tooltip title={addLabel}>
        <span>
          <IconButton
            size="small"
            aria-label={addLabel}
            disabled={addingCode === code}
            onClick={() => { void handleSelectCourse(code); }}
            sx={{
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              borderRadius: 2,
              '&:hover': { bgcolor: 'primary.dark' },
              '&.Mui-disabled': { bgcolor: 'action.disabledBackground' },
            }}
          >
            {addingCode === code ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <AddRoundedIcon fontSize="small" />
            )}
          </IconButton>
        </span>
      </Tooltip>
    );
  };
  const retryButton = <Button size="small" onClick={() => setRetry((current) => current + 1)}>重试</Button>;
  const catalogMatch = detailCode ? catalogByCode.get(detailCode) : undefined;
  const activeFixedCourse = detailCode ? getFixedMajorSchoolCourse(detailCode) : undefined;
  const activeCoreGroup = detailCode
    ? coreGroups.find(
        (group) =>
          group.code === detailCode ||
          group.members.some((m) => m.id === coreCourse?.id || m.regularCode === detailCode),
      )
    : undefined;
  const title = detailCode
    ? (course?.code === detailCode
        ? course.name
        : activeCoreGroup?.name ?? activeFixedCourse?.name ?? localDetailCourse?.name ?? catalogMatch?.name ?? '课程详情')
    : '校内课程';

  return (
    <Dialog open onClose={onClose} fullScreen={isCompact} fullWidth maxWidth="md" scroll="paper">
      <DialogTitle
        component="div"
        sx={{ py: 1.35, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0, flex: 1 }}>
          {detailCode && !openedDirectlyToDetail && (
            <Tooltip title="返回">
              <IconButton size="small" aria-label="返回列表" onClick={() => setDetailCode(undefined)}>
                <ArrowBackRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Typography variant="h6" noWrap title={title} sx={{ minWidth: 0 }}>
            {title}
          </Typography>
          {detailCode && <Box sx={{ flexShrink: 0 }}>{showSelection(detailCode)}</Box>}
        </Stack>
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flexShrink: 0 }}>
          <Tooltip title="关闭">
            <IconButton size="small" aria-label="关闭" onClick={onClose}>
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        {detailCode ? (
          <>
            {activeCoreGroup && <CoreMappingBanner group={activeCoreGroup} />}
            {course?.code === detailCode ? (
              <CourseDetails key={detailCode} course={course} themeMode={state.themeMode} />
            ) : detailError ? (
              <Alert severity="error" action={retryButton}>加载失败</Alert>
            ) : activeCoreGroup ? (
              <LocalCorePreview group={activeCoreGroup} />
            ) : activeFixedCourse ? (
              <LocalFixedCoursePreview course={activeFixedCourse} themeMode={state.themeMode} />
            ) : localDetailCourse ? (
              <LocalCoursePreview course={localDetailCourse} themeMode={state.themeMode} />
            ) : (
              <Stack spacing={1} role="status" aria-label="加载详细资料">
                <Skeleton variant="text" width="45%" height={24} />
                <Skeleton variant="rounded" height={88} />
                <Skeleton variant="rounded" height={42} />
              </Stack>
            )}
          </>
        ) : (
          <>
            <Tabs
              value={view}
              onChange={(_, value: View) => { setView(value); setPage(0); }}
              variant="scrollable"
              allowScrollButtonsMobile
              sx={{ mb: 1.5 }}
            >
              <Tab value="plan" label="方案课池" />
              <Tab value="catalog" label="全校课库" />
              <Tab value="unlinked" label="未关联" />
            </Tabs>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <TextField
                size="small"
                fullWidth
                placeholder="搜索课名 / 课号 / 学院"
                value={query}
                onChange={(event) => { setQuery(event.target.value); setPage(0); }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchRoundedIcon fontSize="small" color="action" />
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
                  onChange={(event) => { setSemester(event.target.value as SemesterCode | ''); setPage(0); }}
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
                      onClick={() => { setSemester(''); setPage(0); }}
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
                        state.themeMode,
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
                                  onClick={() => setDetailCode(item.code)}
                                  onPointerEnter={() => preloadSchoolDetail(item.code)}
                                  onFocus={() => preloadSchoolDetail(item.code)}
                                  aria-label={`查看 ${item.name} ${item.code}`}
                                  sx={imTagStyle ? { color: imTagStyle.textColor } : undefined}
                                >
                                  <InfoOutlinedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              {showSelection(item.code)}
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
                        <IconButton size="small" aria-label="上一页" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
                          <ChevronLeftRoundedIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Chip size="small" label={`${safePage + 1} / ${totalPages}`} />
                    <Tooltip title="下一页">
                      <span>
                        <IconButton size="small" aria-label="下一页" disabled={safePage + 1 >= totalPages} onClick={() => setPage(safePage + 1)}>
                          <ChevronRightRoundedIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                )}
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
