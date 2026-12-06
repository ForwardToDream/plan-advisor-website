import {
  getCachedCatalogCourse,
  preloadCourseCatalogIndex,
  preloadCourseCatalogRecords,
  readCatalogCourse,
} from './courseCatalog';

type NetworkConnectionInfo = {
  saveData?: boolean;
  effectiveType?: string;
};

let settingsModulePromise: Promise<typeof import('../features/workspace/SettingsPage')> | null = null;
let schoolDialogModulePromise: Promise<typeof import('../features/workspace/SchoolCourseDialog')> | null = null;
let exportDialogModulePromise: Promise<typeof import('../features/workspace/ExportDialog')> | null = null;
let projectDialogModulePromise: Promise<typeof import('../features/workspace/ProjectDetailDialog')> | null = null;

export function loadSettingsPage() {
  if (!settingsModulePromise) {
    settingsModulePromise = import('../features/workspace/SettingsPage');
  }
  return settingsModulePromise;
}

export function loadSchoolCourseDialog() {
  if (!schoolDialogModulePromise) {
    schoolDialogModulePromise = import('../features/workspace/SchoolCourseDialog');
  }
  return schoolDialogModulePromise;
}

export function loadExportDialog() {
  if (!exportDialogModulePromise) {
    exportDialogModulePromise = import('../features/workspace/ExportDialog');
  }
  return exportDialogModulePromise;
}

export function loadProjectDetailDialog() {
  if (!projectDialogModulePromise) {
    projectDialogModulePromise = import('../features/workspace/ProjectDetailDialog');
  }
  return projectDialogModulePromise;
}

export function preloadSettingsPage(): void {
  void loadSettingsPage().catch(() => {});
}

export function preloadSchoolDetail(code?: string): void {
  void loadSchoolCourseDialog().catch(() => {});
  if (code) {
    if (!getCachedCatalogCourse(code)) {
      void readCatalogCourse(code).catch(() => {});
    }
    return;
  }
  void preloadCourseCatalogRecords();
}

export function preloadSchoolCatalog(): void {
  void loadSchoolCourseDialog().catch(() => {});
  void preloadCourseCatalogIndex();
}

function getConnectionConstraints(): { saveData: boolean; constrained: boolean } {
  if (typeof navigator === 'undefined') return { saveData: false, constrained: false };
  const conn = (navigator as Navigator & { connection?: NetworkConnectionInfo }).connection;
  const saveData = Boolean(conn?.saveData);
  const slowType = conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g';
  return { saveData, constrained: saveData || slowType };
}

function scheduleIdle(cb: () => void, timeoutMs: number): () => void {
  if (typeof window === 'undefined') return () => {};
  const win = window as Window & {
    requestIdleCallback?: (handler: () => void, options?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  let timerId: number | null = null;
  let idleId: number | null = null;

  timerId = window.setTimeout(() => {
    timerId = null;
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(cb, { timeout: 1500 });
    } else {
      cb();
    }
  }, timeoutMs);

  return () => {
    if (timerId !== null) window.clearTimeout(timerId);
    if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleId);
    }
  };
}

/**
 * Silently warms route/dialog JS chunks and compressed catalog bundles after first paint,
 * respecting Data Saver / 2G connections.
 */
export function scheduleIdleWarmup(): () => void {
  if (typeof window === 'undefined') return () => {};
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
    return () => {};
  }

  const { saveData, constrained } = getConnectionConstraints();
  if (saveData) return () => {};

  const cancels: Array<() => void> = [];

  cancels.push(
    scheduleIdle(() => {
      void loadSchoolCourseDialog().catch(() => {});
      void loadSettingsPage().catch(() => {});
    }, 350),
  );

  cancels.push(
    scheduleIdle(() => {
      void preloadCourseCatalogIndex();
    }, 1200),
  );

  if (!constrained) {
    cancels.push(
      scheduleIdle(() => {
        void preloadCourseCatalogRecords();
      }, 2500),
    );
  }

  return () => {
    for (const cancel of cancels) cancel();
  };
}
