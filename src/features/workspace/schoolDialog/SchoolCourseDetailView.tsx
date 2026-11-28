import { useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Box, Chip, Skeleton, Stack, Typography } from '@mui/material';
import { AdvisorRepository } from '../../../services/advisorRepository';
import type { CourseCatalogRecord, CourseField, CourseSource } from '../../../services/courseCatalog';
import type { AuthoritativeCoreGroup, FixedMajorSchoolCourse } from '../../../services/smartSolver';
import { getFutureImTagStyles } from '../../../theme/advisorTheme';
import { SEMESTER_LABELS } from '../../../types/advisor';
import type { CuratedSchoolCourse } from '../../../types/advisor';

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

function CourseFields({ facts, features = [] }: { facts: [string, string][]; features?: string[] }) {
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

function Disclosure({ label, children }: { label: string; children: ReactNode }) {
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

/** Expandable raw PDF/workbook source record entry. */
export function SourceDetails({ source, showCourseName = false }: { source: CourseSource; showCourseName?: boolean }) {
  const context = source.fields.program ?? source.fields.major;
  const label = [
    showCourseName ? source.fields.course_name : null,
    context,
    source.page !== null ? `第 ${source.page} 页` : null,
  ].filter(Boolean).join(' · ') || SOURCES[source.kind] || source.file;
  const location = [
    SOURCES[source.kind],
    source.file,
    source.page !== null ? `PDF 第 ${source.page} 页` : null,
  ].filter(Boolean).join(' · ');

  return (
    <Disclosure label={label}>
      <Typography display="block" variant="caption" color="text.secondary" sx={{ mb: 0.75, overflowWrap: 'anywhere' }}>
        {location}
      </Typography>
      <CourseFields facts={visibleFacts(source.fields)} features={positiveFeatures(source.fields)} />
    </Disclosure>
  );
}

function CourseHeaderMeta({
  summary,
  collegeName,
  collegeTitle,
  imTagStyle,
}: {
  summary: string;
  collegeName?: string;
  collegeTitle?: string;
  imTagStyle: ReturnType<typeof getFutureImTagStyles>;
}) {
  return (
    <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={1.25} rowGap={0.5} sx={{ mb: 1 }}>
      <Typography noWrap title={summary} variant="body2" color="text.secondary">
        {summary}
      </Typography>
      {collegeName && (
        <Typography
          title={collegeTitle}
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
  );
}

function LocalPreviewShell({
  summary,
  collegeName,
  imTagStyle,
  facts,
}: {
  summary: string;
  collegeName?: string;
  imTagStyle: ReturnType<typeof getFutureImTagStyles>;
  facts: [string, string][];
}) {
  return (
    <>
      <CourseHeaderMeta summary={summary} collegeName={collegeName} imTagStyle={imTagStyle} />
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

function CourseDetails({ course, themeMode }: { course: CourseCatalogRecord; themeMode: 'light' | 'dark' }) {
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
      <CourseHeaderMeta
        summary={summary}
        collegeName={collegeName}
        collegeTitle={collegeName ? `${offeringCollege ? '开课学院' : '课池学院参考'} · ${collegeName}` : undefined}
        imTagStyle={imTagStyle}
      />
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

interface SchoolCourseDetailContentProps {
  detailCode: string;
  course?: CourseCatalogRecord;
  detailError: boolean;
  retryButton: ReactNode;
  activeCoreGroup?: AuthoritativeCoreGroup;
  activeFixedCourse?: FixedMajorSchoolCourse;
  localDetailCourse?: CuratedSchoolCourse;
  themeMode: 'light' | 'dark';
}

/** Detail body for a selected school course, falling back cleanly to local metadata while catalog details stream in. */
export function SchoolCourseDetailContent({
  detailCode,
  course,
  detailError,
  retryButton,
  activeCoreGroup,
  activeFixedCourse,
  localDetailCourse,
  themeMode,
}: SchoolCourseDetailContentProps) {
  const renderLocalFallback = () => {
    if (activeCoreGroup) {
      const facts: [string, string][] = [
        ['建议修读学期', SEMESTER_LABELS[activeCoreGroup.sem]],
        ['课程层次', '本科'],
        ...(activeCoreGroup.lecHrs !== null ? [['讲授学时', String(activeCoreGroup.lecHrs)] as [string, string]] : []),
        ['课程性质', '核心课'],
      ];
      return (
        <LocalPreviewShell
          summary={`${activeCoreGroup.code} · ${activeCoreGroup.credits} 学分`}
          collegeName="未来技术学院"
          imTagStyle={null}
          facts={facts}
        />
      );
    }

    if (activeFixedCourse) {
      const college = AdvisorRepository.getSchoolCourseCollege(activeFixedCourse.code, activeFixedCourse.colleges);
      const imTagStyle = getFutureImTagStyles(
        AdvisorRepository.getFutureImCurriculumTag(activeFixedCourse.code),
        themeMode,
      );
      const facts: [string, string][] = [
        ['修读学期', activeFixedCourse.termLabel],
        ['课程层次', '本科'],
        ['讲授学时', String(activeFixedCourse.lecHrs)],
        ['课程性质', activeFixedCourse.attr],
      ];
      return (
        <LocalPreviewShell
          summary={`${activeFixedCourse.code} · ${activeFixedCourse.credits} 学分`}
          collegeName={college?.name}
          imTagStyle={imTagStyle}
          facts={facts}
        />
      );
    }

    if (localDetailCourse) {
      const college = AdvisorRepository.getSchoolCourseCollege(localDetailCourse.code, localDetailCourse.colleges);
      const imTagStyle = getFutureImTagStyles(
        AdvisorRepository.getFutureImCurriculumTag(localDetailCourse.code),
        themeMode,
      );
      const semText = (localDetailCourse.sems ?? [localDetailCourse.sem]).map((s) => SEMESTER_LABELS[s]).join('、');
      const facts: [string, string][] = [
        ['建议修读学期', semText],
        ['课程层次', localDetailCourse.level],
        ...(localDetailCourse.lecHrs !== null ? [['讲授学时', String(localDetailCourse.lecHrs)] as [string, string]] : []),
        ...(localDetailCourse.courseAttr ? [['课程性质', localDetailCourse.courseAttr] as [string, string]] : []),
        ...(localDetailCourse.colleges.length > 1 ? [['收录学院', localDetailCourse.colleges.join('、')] as [string, string]] : []),
      ];
      return (
        <LocalPreviewShell
          summary={`${localDetailCourse.code} · ${localDetailCourse.credits} 学分`}
          collegeName={college?.name}
          imTagStyle={imTagStyle}
          facts={facts}
        />
      );
    }

    return (
      <Stack spacing={1} role="status" aria-label="加载详细资料">
        <Skeleton variant="text" width="45%" height={24} />
        <Skeleton variant="rounded" height={88} />
        <Skeleton variant="rounded" height={42} />
      </Stack>
    );
  };

  return (
    <>
      {activeCoreGroup && <CoreMappingBanner group={activeCoreGroup} />}
      {course?.code === detailCode ? (
        <CourseDetails key={detailCode} course={course} themeMode={themeMode} />
      ) : detailError ? (
        <Alert severity="error" action={retryButton}>加载失败</Alert>
      ) : (
        renderLocalFallback()
      )}
    </>
  );
}
