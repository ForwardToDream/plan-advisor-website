import type { AdvisorPlanState, AdvisorSettings, UserPreferences } from '../types/advisor';
import {
  CompactPreferences,
  compactPreferencesForSync,
} from '../services/cloudSync';

export const STORAGE_KEY = 'dut_masterclass_advisor_minimal_v3';
const LEGACY_STORAGE_KEY = 'dut_masterclass_advisor_minimal_v2';

export interface LocalWorkspaceSnapshot {
  themeMode: 'light' | 'dark';
  plan: AdvisorPlanState;
  settings: AdvisorSettings;
  preferences: CompactPreferences | Partial<UserPreferences>;
  cloudRevision?: number | null;
  cloudUpdatedAt?: string | null;
}

export function readLocalSnapshot(): Partial<LocalWorkspaceSnapshot> | null {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<LocalWorkspaceSnapshot>) : null;
  } catch {
    return null;
  }
}

export function writeLocalSnapshot(snapshot: {
  themeMode: 'light' | 'dark';
  plan: AdvisorPlanState;
  settings: AdvisorSettings;
  preferences: UserPreferences;
  cloudRevision?: number | null;
  cloudUpdatedAt?: string | null;
}): void {
  try {
    const record: LocalWorkspaceSnapshot = {
      themeMode: snapshot.themeMode,
      plan: snapshot.plan,
      settings: snapshot.settings,
      preferences: compactPreferencesForSync(snapshot.preferences),
      ...(typeof snapshot.cloudRevision === 'number' ? { cloudRevision: snapshot.cloudRevision } : {}),
      ...(typeof snapshot.cloudUpdatedAt === 'string' ? { cloudUpdatedAt: snapshot.cloudUpdatedAt } : {}),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    /* ignore quota/storage errors */
  }
}

export function createDebouncedLocalSaver(delayMs = 300) {
  let timer: number | null = null;
  let pending: Parameters<typeof writeLocalSnapshot>[0] | null = null;

  return {
    schedule(snapshot: Parameters<typeof writeLocalSnapshot>[0]) {
      pending = snapshot;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        if (pending) {
          const toWrite = pending;
          pending = null;
          writeLocalSnapshot(toWrite);
        }
      }, delayMs);
    },
    flushNow() {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      if (pending) {
        const toWrite = pending;
        pending = null;
        writeLocalSnapshot(toWrite);
      }
    },
    cancel() {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      pending = null;
    },
  };
}
