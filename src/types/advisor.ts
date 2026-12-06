export type PresetId = 'preference_auto';
export const SEMESTER_LABELS = {
  '1-1~2-1': '已完成',
  '2-2': '大二下',
  '2-3': '大二暑期',
  '3-1': '大三上',
  '3-2': '大三下',
  '3-3': '大三暑期',
  '4-1': '大四上',
  '4-2': '大四下',
  跨学期: '跨学期',
} as const;
export type SemesterCode = keyof typeof SEMESTER_LABELS;
export const SELECTABLE_SEMESTERS: SemesterCode[] = ['2-2', '2-3', '3-1', '3-2', '3-3', '4-1', '4-2'];
export type CourseBucket = 'core' | 'school_focus' | 'foreign_new' | 'project' | 'thesis';
export type FutureImCurriculumTag = 'required' | 'elective' | null;

export interface CuratedSchoolCourse {
  code: string;
  name: string;
  level: string;
  credits: number;
  lecHrs: number | null;
  zeroLec: boolean; // Legacy field name. True only when source evidence supports full practice credit.
  courseAttr?: string | null;
  isEnglish: boolean;
  sem: SemesterCode;
  sems?: SemesterCode[];
  isSummerOnly: boolean;
  colleges: string[];
  countsAsImOverlap: boolean;
  isGradBridging: boolean;
}

export interface Attachment4Module {
  index: number;
  content: string;
  hours: number;
  method: string;
  objective: string;
}

export interface Attachment4GradingItem {
  component: string;
  content: string;
  weightPct: number;
  criteria: string;
}

export interface ForeignAttachment4Template {
  prerequisites: string;
  objectives: {
    knowledge: string;
    ability: string;
    literacy: string;
  };
  textbooks: string[];
  modules: Attachment4Module[];
  gradingRubric: Attachment4GradingItem[];
  teachingRequirements?: string[];
}

export interface ExportedAttachment4Syllabus {
  code: string;
  basicInfo: {
    name: string;
    originalTitle: string;
    credits: number;
    totalHours: number;
    videoHours: number;
    practiceHours: number;
    targetAudience: string;
    semester: string;
    prerequisites: string;
  };
  courseDescription: string;
  teachingObjectives: {
    knowledge: string;
    ability: string;
    literacy: string;
  };
  resourcesAndPlatform: {
    university: string;
    organization: string;
    courseUrl: string;
    officialSyllabusUrl?: string;
    references?: string[];
    term?: string;
    instructor: string;
    textbooks: string[];
    platform: string;
  };
  scheduleModules: {
    totalHours: number;
    modules: Attachment4Module[];
  };
  gradingPolicy: {
    rubric: Attachment4GradingItem[];
    officialReference: string;
  };
  teachingRequirements: string[];
}

export interface ForeignTrackCourse {
  id: string;
  name: string;
  originalTitle: string;
  university: string;
  organization: string;
  category: string;
  instructor: string;
  credits: number;
  recommendedSem: SemesterCode;
  videoHours: number;
  practiceHours: number;
  url: string;
  platform: string;
  shortSummary: string;
  summary: string;
  topics: string[];
  assessmentNote: string;
  attachment4: ForeignAttachment4Template;
  officialSyllabus?: {
    sourceUrl: string;
    term?: string;
    references?: string[];
    instructor?: string;
    summary?: string;
    topics?: string[];
    hours?: string;
    assessment?: string;
  };
}

export interface SyllabusField<T> {
  value: T;
  source: 'official' | 'localDraft';
}

export interface ResolvedForeignSyllabus {
  sourceUrl?: string;
  term?: string;
  references?: string[];
  instructor: SyllabusField<string>;
  summary: SyllabusField<string>;
  topics: SyllabusField<string[]>;
  hours: SyllabusField<string>;
  assessment: SyllabusField<string>;
}

export const PROJECT_SEMESTERS = ['2-2', '3-1', '3-2', '4-1'] as const;
export type ProjectSemesterCode = (typeof PROJECT_SEMESTERS)[number];
export type ProjectTrackType = 'paper' | 'engineering';

export interface ProjectStage {
  period: string;
  goal: string;
}

export interface ProjectEntry {
  id: string;
  title: string;
  credits: number; // 2..6 (附件3附录A)
  sem?: ProjectSemesterCode;
  trackType?: ProjectTrackType;
  content?: string;
  objectives?: string;
  resources?: string;
  stages?: ProjectStage[];
  expectedOutcomes?: string;
  deliverables?: string;
  completionCriteria?: string;
}

export interface ForeignEntry {
  id: string;
  catalogId?: string;
  name: string;
  university: string;
  credits: number; // 2..3 (附件4)
  sem?: SemesterCode;
}

export interface AdvisorPlanState {
  activePresetId: PresetId | null;
  selectedCoreIds: string[];
  preferPracticeCore: boolean;
  projects: ProjectEntry[];
  foreignCourses: ForeignEntry[];
  schoolCourseCodes: string[];
  schoolCourseSemesters?: Record<string, SemesterCode>;
  customSchoolCourses?: Record<string, CuratedSchoolCourse>;
  thesisCredits: 10 | 13;
}

export interface SolvedCourse {
  id: string;
  bucket: CourseBucket;
  code: string;
  name: string;
  credits: number;
  sem: SemesterCode;
  attr: string;
  fixedLecHrs: number | null;
  practiceCredits: number;
  countsAsImOverlap: boolean;
  isGradBridging?: boolean;
  fixedCompleted?: boolean;
  foreignMeta?: {
    university: string;
    originalTitle: string;
    url: string;
    videoHours: number;
    practiceHours: number;
    hoursSource: 'localDraft';
    assessmentNote: string;
    syllabus?: ResolvedForeignSyllabus;
  };
  projectMeta?: {
    period: string;
    noPaperRequired: boolean;
  };
  note?: string;
}

export interface GateCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'error';
  value: string;
  tooltip: string;
}

export interface EvaluatedPlan {
  courses: SolvedCourse[];
  totalMajorCredits: number;
  isExact60: boolean;
  creditDelta: number; // total - 60
  bucketCredits: Record<CourseBucket, number>;
  bucketCounts: Record<CourseBucket, number>;
  practiceCredits: number; // strict conservative floor (excludes PE & foreign theory)
  practicePct: number;
  strictImOverlapCredits: number;
  englishCourseCount: number; // School courses listed as fully taught in English
  gradBridgingCredits: number; // 2/3-prefix graduate courses
  gates: GateCheck[];
  requiredAttachments: string[];
}

export interface AdvisorSettings {
  autoBalanceSchoolOnPriorityChange: boolean;
}

export interface PreferenceCourseWeight {
  name: string;
  type?: 'required' | 'elective';
  category?: string;
  weight: number;
  reason?: string;
}

export interface UserPreferences {
  profile: {
    name: string;
    interests: string[];
    dislikes: string[];
  };
  goals: {
    targetMajorCredits: number;
    thesisCredits: 10 | 13;
    projects: { title: string; credits: number }[];
    foreignSelection: {
      targetCount: number;
    };
    seniorYearAvoidance: {
      semesters: SemesterCode[];
      perCoursePenalty: number;
      perCreditPenalty: number;
    };
    summerFill: {
      targetCredits: Record<string, number>;
      creditBonus: number;
    };
    mainSemesterBalance: {
      semesters: SemesterCode[];
      includeFixedNonMajor: boolean;
      variancePenalty: number;
      spanPenalty: number;
    };
    policyGoals: {
      minPracticeCredits: number;
      practiceShortfallPenalty: number;
      targetImOverlapCredits: number;
      overlapShortfallPenalty: number;
    };
  };
  nonGeneralDefaultWeight: number;
  foreignCourseWeights: Record<string, number | PreferenceCourseWeight>;
  futureImCourseWeights: Record<string, PreferenceCourseWeight>;
}
