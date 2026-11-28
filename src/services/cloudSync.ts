import { AdvisorRepository } from './advisorRepository';
import type {
  AdvisorPlanState,
  AdvisorSettings,
  PreferenceCourseWeight,
  UserPreferences,
} from '../types/advisor';

export type CloudSyncStatus = 'idle' | 'loading' | 'syncing' | 'synced' | 'offline';

export interface CompactPreferences {
  goals?: Partial<{
    targetMajorCredits: number;
    thesisCredits: 10 | 13;
    projects: { title: string; credits: number }[];
    coreSelection: Partial<UserPreferences['goals']['coreSelection']>;
    foreignSelection: Partial<UserPreferences['goals']['foreignSelection']>;
    seniorYearAvoidance: Partial<UserPreferences['goals']['seniorYearAvoidance']>;
    summerFill: {
      creditBonus?: number;
      targetCredits?: Record<string, number>;
    };
    mainSemesterBalance: Partial<UserPreferences['goals']['mainSemesterBalance']>;
    policyGoals: Partial<UserPreferences['goals']['policyGoals']>;
  }>;
  nonGeneralDefaultWeight?: number;
  coreCourseWeights?: Record<string, number | Partial<PreferenceCourseWeight>>;
  foreignCourseWeights?: Record<string, number | Partial<PreferenceCourseWeight>>;
  futureImCourseWeights?: Record<string, number | Partial<PreferenceCourseWeight>>;
}

export interface CloudWorkspacePayload {
  plan?: Partial<AdvisorPlanState>;
  settings?: Partial<AdvisorSettings>;
  preferences?: CompactPreferences | Partial<UserPreferences>;
  revision: number;
  updatedAt: string;
}

export interface CloudWorkspaceWritePayload {
  plan: AdvisorPlanState;
  settings: AdvisorSettings;
  preferences: CompactPreferences;
}

export interface CloudFetchResult {
  exists: boolean;
  unchanged?: boolean;
  revision?: number;
  updatedAt?: string;
  data: CloudWorkspacePayload | null;
  realtime?: boolean;
}

export interface CloudSaveResult {
  revision: number;
  updatedAt: string;
}

let cachedClientId: string | null = null;

export function getClientId(): string {
  if (!cachedClientId) {
    cachedClientId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
  return cachedClientId;
}

function diffScalarFields<T extends object>(current: T, defaults: T): Partial<T> | undefined {
  const diff: Partial<T> = {};
  let hasDiff = false;
  for (const key of Object.keys(defaults) as (keyof T)[]) {
    const curVal = current[key];
    const defVal = defaults[key];
    if (
      Array.isArray(curVal) ||
      Array.isArray(defVal) ||
      (typeof curVal === 'object' && curVal !== null)
    ) {
      if (JSON.stringify(curVal) !== JSON.stringify(defVal)) {
        diff[key] = curVal;
        hasDiff = true;
      }
    } else if (curVal !== defVal) {
      diff[key] = curVal;
      hasDiff = true;
    }
  }
  return hasDiff ? diff : undefined;
}

function compactWeightMap(
  current: Record<string, number | PreferenceCourseWeight>,
  defaults: Record<string, number | PreferenceCourseWeight>,
): Record<string, number> | undefined {
  const diff: Record<string, number> = {};
  let count = 0;
  for (const [id, curEntry] of Object.entries(current)) {
    const curW = typeof curEntry === 'number' ? curEntry : curEntry?.weight;
    if (typeof curW !== 'number') continue;
    const defEntry = defaults[id];
    const defW = typeof defEntry === 'number' ? defEntry : defEntry?.weight;
    if (curW !== defW) {
      diff[id] = curW;
      count += 1;
    }
  }
  return count > 0 ? diff : undefined;
}

/** Serialize only non-default preference overrides to keep payloads tiny (<1 KB typical). */
export function compactPreferencesForSync(prefs: UserPreferences): CompactPreferences {
  const defaults = AdvisorRepository.getUserPreferences();
  const out: CompactPreferences = {};
  const goalsDiff: NonNullable<CompactPreferences['goals']> = {};

  if (prefs.goals.targetMajorCredits !== defaults.goals.targetMajorCredits) {
    goalsDiff.targetMajorCredits = prefs.goals.targetMajorCredits;
  }
  if (prefs.goals.thesisCredits !== defaults.goals.thesisCredits) {
    goalsDiff.thesisCredits = prefs.goals.thesisCredits;
  }
  if (JSON.stringify(prefs.goals.projects) !== JSON.stringify(defaults.goals.projects)) {
    goalsDiff.projects = prefs.goals.projects;
  }

  const coreDiff = diffScalarFields(prefs.goals.coreSelection, defaults.goals.coreSelection);
  if (coreDiff) goalsDiff.coreSelection = coreDiff;

  const foreignDiff = diffScalarFields(prefs.goals.foreignSelection, defaults.goals.foreignSelection);
  if (foreignDiff) goalsDiff.foreignSelection = foreignDiff;

  const seniorDiff = diffScalarFields(prefs.goals.seniorYearAvoidance, defaults.goals.seniorYearAvoidance);
  if (seniorDiff) goalsDiff.seniorYearAvoidance = seniorDiff;

  const summerBonusDiff = prefs.goals.summerFill.creditBonus !== defaults.goals.summerFill.creditBonus;
  const summerTargetsDiff =
    JSON.stringify(prefs.goals.summerFill.targetCredits) !== JSON.stringify(defaults.goals.summerFill.targetCredits);
  if (summerBonusDiff || summerTargetsDiff) {
    goalsDiff.summerFill = {
      ...(summerBonusDiff ? { creditBonus: prefs.goals.summerFill.creditBonus } : {}),
      ...(summerTargetsDiff ? { targetCredits: prefs.goals.summerFill.targetCredits } : {}),
    };
  }

  const balanceDiff = diffScalarFields(prefs.goals.mainSemesterBalance, defaults.goals.mainSemesterBalance);
  if (balanceDiff) goalsDiff.mainSemesterBalance = balanceDiff;

  const policyDiff = diffScalarFields(prefs.goals.policyGoals, defaults.goals.policyGoals);
  if (policyDiff) goalsDiff.policyGoals = policyDiff;

  if (Object.keys(goalsDiff).length > 0) {
    out.goals = goalsDiff;
  }

  if (prefs.nonGeneralDefaultWeight !== defaults.nonGeneralDefaultWeight) {
    out.nonGeneralDefaultWeight = prefs.nonGeneralDefaultWeight;
  }

  const coreWeights = compactWeightMap(prefs.coreCourseWeights, defaults.coreCourseWeights);
  if (coreWeights) out.coreCourseWeights = coreWeights;

  const foreignWeights = compactWeightMap(prefs.foreignCourseWeights, defaults.foreignCourseWeights);
  if (foreignWeights) out.foreignCourseWeights = foreignWeights;

  const futureImWeights = compactWeightMap(prefs.futureImCourseWeights, defaults.futureImCourseWeights);
  if (futureImWeights) out.futureImCourseWeights = futureImWeights;

  return out;
}

function mergeWeightDict(
  defaultsMap: Record<string, PreferenceCourseWeight>,
  savedMap?: Record<string, number | Partial<PreferenceCourseWeight>>,
): Record<string, PreferenceCourseWeight> {
  const result: Record<string, PreferenceCourseWeight> = { ...defaultsMap };
  if (!savedMap || typeof savedMap !== 'object') return result;
  for (const [key, rawVal] of Object.entries(savedMap)) {
    const weight = typeof rawVal === 'number' ? rawVal : rawVal?.weight;
    if (typeof weight !== 'number') continue;
    const base = defaultsMap[key];
    result[key] = base
      ? { ...base, ...(typeof rawVal === 'object' ? rawVal : {}), weight }
      : {
          name: (typeof rawVal === 'object' && rawVal?.name) || key,
          ...(typeof rawVal === 'object' ? rawVal : {}),
          weight,
        };
  }
  return result;
}

function mergeForeignWeightDict(
  defaultsMap: Record<string, number | PreferenceCourseWeight>,
  savedMap?: Record<string, number | Partial<PreferenceCourseWeight>>,
): Record<string, number | PreferenceCourseWeight> {
  const result: Record<string, number | PreferenceCourseWeight> = { ...defaultsMap };
  if (!savedMap || typeof savedMap !== 'object') return result;
  for (const [key, rawVal] of Object.entries(savedMap)) {
    const weight = typeof rawVal === 'number' ? rawVal : rawVal?.weight;
    if (typeof weight !== 'number') continue;
    const base = defaultsMap[key];
    if (typeof base === 'object' && base !== null) {
      result[key] = { ...base, ...(typeof rawVal === 'object' ? rawVal : {}), weight };
    } else if (typeof rawVal === 'object' && rawVal !== null && rawVal.name) {
      result[key] = { name: rawVal.name, ...rawVal, weight };
    } else {
      result[key] = weight;
    }
  }
  return result;
}

export function mergePreferencesWithDefaults(
  saved?: CompactPreferences | Partial<UserPreferences> | null,
): UserPreferences {
  const defaults = AdvisorRepository.getUserPreferences();
  if (!saved || typeof saved !== 'object') {
    return defaults;
  }
  const fullProfile = 'profile' in saved ? saved.profile : undefined;

  return {
    profile: {
      ...defaults.profile,
      ...(fullProfile ?? {}),
    },
    goals: {
      ...defaults.goals,
      ...(saved.goals ?? {}),
      projects:
        Array.isArray(saved.goals?.projects) && saved.goals.projects.length > 0
          ? saved.goals.projects
          : defaults.goals.projects,
      coreSelection: {
        ...defaults.goals.coreSelection,
        ...(saved.goals?.coreSelection ?? {}),
      },
      foreignSelection: {
        ...defaults.goals.foreignSelection,
        ...(saved.goals?.foreignSelection ?? {}),
      },
      seniorYearAvoidance: {
        ...defaults.goals.seniorYearAvoidance,
        ...(saved.goals?.seniorYearAvoidance ?? {}),
      },
      summerFill: {
        ...defaults.goals.summerFill,
        ...(saved.goals?.summerFill ?? {}),
        targetCredits: {
          ...defaults.goals.summerFill.targetCredits,
          ...(saved.goals?.summerFill?.targetCredits ?? {}),
        },
      },
      mainSemesterBalance: {
        ...defaults.goals.mainSemesterBalance,
        ...(saved.goals?.mainSemesterBalance ?? {}),
      },
      policyGoals: {
        ...defaults.goals.policyGoals,
        ...(saved.goals?.policyGoals ?? {}),
        ...(saved.goals?.policyGoals?.targetImOverlapCredits === 80
          ? { targetImOverlapCredits: defaults.goals.policyGoals.targetImOverlapCredits }
          : {}),
      },
    },
    nonGeneralDefaultWeight:
      typeof saved.nonGeneralDefaultWeight === 'number'
        ? saved.nonGeneralDefaultWeight
        : defaults.nonGeneralDefaultWeight,
    coreCourseWeights: mergeWeightDict(defaults.coreCourseWeights, saved.coreCourseWeights),
    foreignCourseWeights: mergeForeignWeightDict(defaults.foreignCourseWeights, saved.foreignCourseWeights),
    futureImCourseWeights: mergeWeightDict(defaults.futureImCourseWeights, saved.futureImCourseWeights),
  };
}

export async function fetchCloudWorkspace(sinceRev?: number | null): Promise<CloudFetchResult> {
  const query =
    typeof sinceRev === 'number' && Number.isFinite(sinceRev)
      ? `?sinceRev=${encodeURIComponent(String(sinceRev))}`
      : '';
  const response = await fetch(`/api/state${query}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Cloud fetch failed: ${response.status}`);
  }
  return (await response.json()) as CloudFetchResult;
}

export async function saveCloudWorkspace(
  payload: CloudWorkspaceWritePayload,
  options?: { keepalive?: boolean },
): Promise<CloudSaveResult> {
  const body = JSON.stringify({
    ...payload,
    clientId: getClientId(),
  });
  const requestInit: RequestInit = {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    cache: 'no-store',
    body,
    ...(options?.keepalive ? { keepalive: true } : {}),
  };

  let response: Response;
  try {
    response = await fetch('/api/state', requestInit);
  } catch (err) {
    if (options?.keepalive) {
      response = await fetch('/api/state', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        body,
      });
    } else {
      throw err;
    }
  }

  if (!response.ok) {
    throw new Error(`Cloud save failed: ${response.status}`);
  }
  return (await response.json()) as CloudSaveResult;
}

export interface CloudSubscription {
  isOpen: () => boolean;
  saveOverSocket: (payload: CloudWorkspaceWritePayload) => Promise<CloudSaveResult>;
  reconnect: () => void;
  close: () => void;
}

export interface CloudSocketTimings {
  pingIntervalMs?: number;
  pongTimeoutMs?: number;
  syncTimeoutMs?: number;
}

export interface TabSyncChannel {
  postSnapshot: (data: CloudWorkspacePayload) => void;
  close: () => void;
}

export function createTabSyncChannel(
  onRemoteTabSnapshot: (data: CloudWorkspacePayload) => void,
): TabSyncChannel {
  if (typeof BroadcastChannel === 'undefined') {
    return { postSnapshot: () => {}, close: () => {} };
  }
  const channel = new BroadcastChannel('dut_advisor_sync_v1');
  const myClientId = getClientId();

  channel.onmessage = (event: MessageEvent<{ senderId?: string; data?: CloudWorkspacePayload }>) => {
    const payload = event.data;
    if (!payload || payload.senderId === myClientId || !payload.data) return;
    onRemoteTabSnapshot(payload.data);
  };

  return {
    postSnapshot: (data: CloudWorkspacePayload) => {
      try {
        channel.postMessage({ senderId: myClientId, data });
      } catch {
        /* ignore structured clone / closed channel errors */
      }
    },
    close: () => {
      try {
        channel.close();
      } catch {
        /* ignore */
      }
    },
  };
}

export function subscribeCloudWorkspace(options: {
  getLatestRevision: () => number | null;
  onState: (data: CloudWorkspacePayload) => void;
  onAck?: (revision: number, updatedAt: string) => void;
  onEmpty?: () => void;
  onStatus?: (connected: boolean) => void;
  timings?: CloudSocketTimings;
}): CloudSubscription {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return {
      isOpen: () => false,
      saveOverSocket: () => Promise.reject(new Error('WebSocket unavailable')),
      reconnect: () => {},
      close: () => {},
    };
  }

  const pingIntervalMs = options.timings?.pingIntervalMs ?? 20_000;
  const pongTimeoutMs = options.timings?.pongTimeoutMs ?? 6_000;
  const syncTimeoutMs = options.timings?.syncTimeoutMs ?? 3_000;

  const clientId = getClientId();
  let closed = false;
  let ws: WebSocket | null = null;
  let pingTimer: number | null = null;
  let pongTimer: number | null = null;
  let syncTimer: number | null = null;
  let reconnectTimer: number | null = null;
  let attempt = 0;
  let reqSeq = 0;
  let invalidateActiveSocket: (() => void) | null = null;

  const pendingSaves = new Map<
    string,
    {
      resolve: (res: CloudSaveResult) => void;
      reject: (err: Error) => void;
      timer: number;
    }
  >();

  const rejectAllPending = (reason: string) => {
    for (const [id, entry] of pendingSaves.entries()) {
      window.clearTimeout(entry.timer);
      entry.reject(new Error(reason));
      pendingSaves.delete(id);
    }
  };

  const clearWatchdogs = () => {
    if (pongTimer !== null) {
      window.clearTimeout(pongTimer);
      pongTimer = null;
    }
    if (syncTimer !== null) {
      window.clearTimeout(syncTimer);
      syncTimer = null;
    }
  };

  const clearTimers = () => {
    if (pingTimer !== null) {
      window.clearInterval(pingTimer);
      pingTimer = null;
    }
    clearWatchdogs();
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const connect = () => {
    if (closed) return;
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const rev = options.getLatestRevision();
    const revParam = rev !== null && Number.isFinite(rev) ? `&rev=${encodeURIComponent(String(rev))}` : '';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/api/ws?clientId=${encodeURIComponent(clientId)}${revParam}`;
    const socket = new WebSocket(wsUrl);
    let socketAbandoned = false;
    invalidateActiveSocket = () => {
      socketAbandoned = true;
    };
    ws = socket;

    const resetZombieSocket = (reason: string, immediateReconnect: boolean) => {
      if (socketAbandoned || closed) return;
      socketAbandoned = true;
      if (ws === socket) ws = null;
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      clearWatchdogs();
      rejectAllPending(reason);
      options.onStatus?.(false);
      try {
        socket.close(4000, reason);
      } catch {
        // Ignore close errors
      }
      if (immediateReconnect) {
        attempt = 0;
        connect();
      } else {
        const delay = Math.min(15_000, 1000 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, delay);
      }
    };

    socket.addEventListener('open', () => {
      if (socketAbandoned || closed) return;
      attempt = 0;
      options.onStatus?.(true);
      if (pingTimer !== null) window.clearInterval(pingTimer);
      pingTimer = window.setInterval(() => {
        if (socketAbandoned || closed) return;
        if (socket.readyState === WebSocket.OPEN) {
          try {
            socket.send('ping');
          } catch {
            resetZombieSocket('WebSocket ping send failed', true);
            return;
          }
          if (pongTimer !== null) window.clearTimeout(pongTimer);
          pongTimer = window.setTimeout(() => {
            pongTimer = null;
            resetZombieSocket('WebSocket pong timeout', true);
          }, pongTimeoutMs);
        }
      }, pingIntervalMs);
    });

    socket.addEventListener('message', (event) => {
      if (socketAbandoned || closed) return;
      if (pongTimer !== null) {
        window.clearTimeout(pongTimer);
        pongTimer = null;
      }
      if (typeof event.data !== 'string' || event.data === 'pong') return;
      try {
        const msg = JSON.parse(event.data) as {
          type?: string;
          data?: CloudWorkspacePayload;
          senderId?: string | null;
          revision?: number;
          updatedAt?: string;
          requestId?: string;
        };
        if (msg?.type === 'state' || msg?.type === 'ack' || msg?.type === 'empty') {
          if (syncTimer !== null) {
            window.clearTimeout(syncTimer);
            syncTimer = null;
          }
        }
        if (msg?.type === 'state' && msg.data && msg.senderId !== clientId) {
          options.onState(msg.data);
        } else if (
          msg?.type === 'ack' &&
          typeof msg.revision === 'number' &&
          typeof msg.updatedAt === 'string'
        ) {
          options.onAck?.(msg.revision, msg.updatedAt);
        } else if (msg?.type === 'empty') {
          options.onEmpty?.();
        } else if (msg?.type === 'saved' && typeof msg.requestId === 'string') {
          const pending = pendingSaves.get(msg.requestId);
          if (pending) {
            pendingSaves.delete(msg.requestId);
            window.clearTimeout(pending.timer);
            pending.resolve({
              revision: msg.revision ?? 0,
              updatedAt: msg.updatedAt ?? new Date().toISOString(),
            });
          }
        }
      } catch {
        // Ignore malformed payloads
      }
    });

    socket.addEventListener('close', () => {
      if (socketAbandoned) return;
      if (ws === socket) ws = null;
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      clearWatchdogs();
      rejectAllPending('WebSocket closed');
      options.onStatus?.(false);
      if (!closed) {
        const delay = Math.min(15_000, 1000 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, delay);
      }
    });

    socket.addEventListener('error', () => {
      // Close event handles cleanup and backoff reconnect
    });
  };

  connect();

  return {
    isOpen: () => Boolean(!closed && ws && ws.readyState === WebSocket.OPEN),
    saveOverSocket: (payload: CloudWorkspaceWritePayload) =>
      new Promise<CloudSaveResult>((resolve, reject) => {
        if (!ws || ws.readyState !== WebSocket.OPEN) {
          reject(new Error('WebSocket not open'));
          return;
        }
        reqSeq += 1;
        const requestId = `${clientId}-${reqSeq}`;
        const timer = window.setTimeout(() => {
          if (pendingSaves.delete(requestId)) {
            reject(new Error('WebSocket save timeout'));
          }
        }, 4000);
        pendingSaves.set(requestId, { resolve, reject, timer });
        try {
          ws.send(
            JSON.stringify({
              type: 'save',
              requestId,
              payload: { ...payload, clientId },
            }),
          );
        } catch (err) {
          pendingSaves.delete(requestId);
          window.clearTimeout(timer);
          reject(err instanceof Error ? err : new Error('WebSocket send failed'));
        }
      }),
    reconnect: () => {
      if (closed) return;
      if (ws && ws.readyState === WebSocket.OPEN) {
        const activeSocket = ws;
        try {
          const rev = options.getLatestRevision();
          activeSocket.send(JSON.stringify({ type: 'sync', sinceRev: rev ?? undefined }));
          if (syncTimer !== null) window.clearTimeout(syncTimer);
          syncTimer = window.setTimeout(() => {
            syncTimer = null;
            if (closed || ws !== activeSocket) return;
            invalidateActiveSocket?.();
            ws = null;
            if (pingTimer !== null) {
              window.clearInterval(pingTimer);
              pingTimer = null;
            }
            clearWatchdogs();
            rejectAllPending('WebSocket sync timeout');
            options.onStatus?.(false);
            try {
              activeSocket.close(4001, 'sync timeout');
            } catch {
              // Ignore
            }
            attempt = 0;
            connect();
          }, syncTimeoutMs);
        } catch {
          invalidateActiveSocket?.();
          ws = null;
          clearTimers();
          attempt = 0;
          connect();
        }
        return;
      }
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      attempt = 0;
      connect();
    },
    close: () => {
      closed = true;
      invalidateActiveSocket?.();
      clearTimers();
      rejectAllPending('Subscription closed');
      if (ws) {
        try {
          ws.close(1000, 'client unmount');
        } catch {
          // Ignore close errors
        }
        ws = null;
      }
    },
  };
}
