import type { AdvisorPlanState, AdvisorSettings, UserPreferences } from '../../types/advisor';
import type { CompactPreferences } from './preferencesSync';

export type CloudSyncStatus = 'idle' | 'loading' | 'syncing' | 'synced' | 'offline';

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

export interface TabSyncChannel {
  postSnapshot: (data: CloudWorkspacePayload) => void;
  close: () => void;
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
