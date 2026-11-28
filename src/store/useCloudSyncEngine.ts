import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';
import {
  CloudSaveResult,
  CloudSubscription,
  CloudSyncStatus,
  CloudWorkspacePayload,
  CloudWorkspaceWritePayload,
  compactPreferencesForSync,
  createTabSyncChannel,
  fetchCloudWorkspace,
  saveCloudWorkspace,
  subscribeCloudWorkspace,
  TabSyncChannel,
} from '../services/cloudSync';
import type { AdvisorAction, AdvisorState } from './advisorReducer';
import { createDebouncedLocalSaver } from './localPersistence';

function buildCompactPayload(
  state: Pick<AdvisorState, 'plan' | 'settings' | 'preferences'>,
): CloudWorkspaceWritePayload {
  return {
    plan: state.plan,
    settings: state.settings,
    preferences: compactPreferencesForSync(state.preferences),
  };
}

function isLocalDevHost(): boolean {
  if (typeof window === 'undefined') return true;
  return ['localhost', '127.0.0.1'].includes(window.location.hostname);
}

/**
 * Manages local debounced persistence, same-device BroadcastChannel sync,
 * and cross-device WebSocket/HTTP cloud synchronization for AdvisorProvider.
 */
export function useCloudSyncEngine(
  state: AdvisorState,
  dispatch: React.Dispatch<AdvisorAction>,
): () => Promise<void> {
  const initialBootJsonRef = useRef<string | null>(null);
  if (initialBootJsonRef.current === null) {
    initialBootJsonRef.current = JSON.stringify(buildCompactPayload(state));
  }

  const hydratedRef = useRef(false);
  const skipNextSaveRef = useRef(false);
  const dirtyRef = useRef(false);
  const lastSyncedJsonRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const wsControllerRef = useRef<CloudSubscription | null>(null);
  const tabSyncRef = useRef<TabSyncChannel | null>(null);
  const realtimeRef = useRef(false);
  const localSaverRef = useRef(createDebouncedLocalSaver(300));
  const savingPromiseRef = useRef<Promise<CloudSaveResult> | null>(null);
  const savingJsonRef = useRef<string | null>(null);
  const followUpSaveRef = useRef(false);
  const lastFocusPullRef = useRef(0);

  const latestSyncRef = useRef({
    plan: state.plan,
    settings: state.settings,
    preferences: state.preferences,
  });
  const latestLocalRef = useRef({
    themeMode: state.themeMode,
    plan: state.plan,
    settings: state.settings,
    preferences: state.preferences,
    cloudRevision: state.cloud.revision,
    cloudUpdatedAt: state.cloud.updatedAt,
  });
  const latestRevisionRef = useRef<number | null>(state.cloud.revision);
  const latestUpdatedAtRef = useRef<string | null>(state.cloud.updatedAt);
  const latestStatusRef = useRef<CloudSyncStatus>(state.cloud.status);

  latestSyncRef.current = {
    plan: state.plan,
    settings: state.settings,
    preferences: state.preferences,
  };
  latestLocalRef.current = {
    themeMode: state.themeMode,
    plan: state.plan,
    settings: state.settings,
    preferences: state.preferences,
    cloudRevision: state.cloud.revision,
    cloudUpdatedAt: state.cloud.updatedAt,
  };
  latestRevisionRef.current = state.cloud.revision;
  latestUpdatedAtRef.current = state.cloud.updatedAt;
  latestStatusRef.current = state.cloud.status;

  const clearSaveTimer = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    localSaverRef.current.schedule(latestLocalRef.current);
  }, [state.themeMode, state.plan, state.settings, state.preferences, state.cloud.revision, state.cloud.updatedAt]);

  useEffect(() => {
    const saver = localSaverRef.current;
    return () => saver.cancel();
  }, []);

  const applyRemoteSnapshot = useCallback(
    (data: CloudWorkspacePayload, options?: { fromBroadcast?: boolean }) => {
      if (dirtyRef.current || savingPromiseRef.current) return;
      if (latestRevisionRef.current !== null) {
        if (data.revision === latestRevisionRef.current) return;
        if (
          options?.fromBroadcast &&
          data.revision < latestRevisionRef.current &&
          (!latestUpdatedAtRef.current || !data.updatedAt || data.updatedAt < latestUpdatedAtRef.current)
        ) {
          return;
        }
      }
      latestRevisionRef.current = data.revision;
      latestUpdatedAtRef.current = data.updatedAt;
      skipNextSaveRef.current = true;
      dispatch({ type: 'HYDRATE_CLOUD', data });
    },
    [dispatch],
  );

  const pullRemoteSnapshotIfIdle = useCallback(() => {
    if (wsControllerRef.current?.isOpen() || !hydratedRef.current || dirtyRef.current) return;
    fetchCloudWorkspace(latestRevisionRef.current)
      .then((res) => {
        if (res.exists && res.data && !res.unchanged) {
          applyRemoteSnapshot(res.data);
        }
      })
      .catch(() => {
        /* ignore background refresh failure */
      });
  }, [applyRemoteSnapshot]);

  const persistLatestPayload = useCallback(
    async (options?: { keepalive?: boolean }): Promise<CloudSaveResult> => {
      const immediatePayload = buildCompactPayload(latestSyncRef.current);
      const immediateJson = JSON.stringify(immediatePayload);

      if (options?.keepalive) {
        if (savingJsonRef.current === immediateJson && savingPromiseRef.current) {
          return savingPromiseRef.current;
        }
        dispatch({ type: 'SET_CLOUD_STATUS', status: 'syncing' });
        const saved = await saveCloudWorkspace(immediatePayload, { keepalive: true });
        lastSyncedJsonRef.current = immediateJson;
        latestRevisionRef.current = saved.revision;
        latestUpdatedAtRef.current = saved.updatedAt;
        if (JSON.stringify(buildCompactPayload(latestSyncRef.current)) === immediateJson) {
          dirtyRef.current = false;
        }
        tabSyncRef.current?.postSnapshot({
          ...immediatePayload,
          revision: saved.revision,
          updatedAt: saved.updatedAt,
        });
        dispatch({
          type: 'SET_CLOUD_STATUS',
          status: 'synced',
          realtime: Boolean(wsControllerRef.current?.isOpen()),
          revision: saved.revision,
          updatedAt: saved.updatedAt,
        });
        return saved;
      }

      if (savingPromiseRef.current) {
        followUpSaveRef.current = true;
        return savingPromiseRef.current;
      }

      const runQueue = (async (): Promise<CloudSaveResult> => {
        let lastResult!: CloudSaveResult;
        try {
          do {
            followUpSaveRef.current = false;
            const compactPayload = buildCompactPayload(latestSyncRef.current);
            const sentJson = JSON.stringify(compactPayload);
            savingJsonRef.current = sentJson;
            dispatch({ type: 'SET_CLOUD_STATUS', status: 'syncing' });

            const ws = wsControllerRef.current;
            const saved = ws?.isOpen()
              ? await ws.saveOverSocket(compactPayload).catch(() => saveCloudWorkspace(compactPayload))
              : await saveCloudWorkspace(compactPayload);

            lastSyncedJsonRef.current = sentJson;
            latestRevisionRef.current = saved.revision;
            latestUpdatedAtRef.current = saved.updatedAt;
            tabSyncRef.current?.postSnapshot({
              ...compactPayload,
              revision: saved.revision,
              updatedAt: saved.updatedAt,
            });
            lastResult = saved;

            if (JSON.stringify(buildCompactPayload(latestSyncRef.current)) !== sentJson) {
              followUpSaveRef.current = true;
            }
          } while (followUpSaveRef.current);

          dirtyRef.current = false;
          dispatch({
            type: 'SET_CLOUD_STATUS',
            status: 'synced',
            realtime: Boolean(wsControllerRef.current?.isOpen()),
            revision: lastResult.revision,
            updatedAt: lastResult.updatedAt,
          });
          return lastResult;
        } finally {
          savingPromiseRef.current = null;
          savingJsonRef.current = null;
        }
      })();

      savingPromiseRef.current = runQueue;
      return runQueue;
    },
    [dispatch],
  );

  // Same-device cross-tab synchronization via BroadcastChannel
  useEffect(() => {
    const channel = createTabSyncChannel((remoteTabData) => {
      if (!hydratedRef.current) return;
      applyRemoteSnapshot(remoteTabData, { fromBroadcast: true });
    });
    tabSyncRef.current = channel;
    return () => {
      channel.close();
      tabSyncRef.current = null;
    };
  }, [applyRemoteSnapshot]);

  // Boot cloud sync: direct single-RTT WebSocket on production, HTTP-first on local Vite dev/preview
  useEffect(() => {
    let active = true;
    let fallbackTimer: number | null = null;

    const clearFallback = () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };

    const pushPendingDirty = () => {
      persistLatestPayload().catch(() => {
        if (active) dispatch({ type: 'SET_CLOUD_STATUS', status: 'offline', realtime: false });
      });
    };

    const startRealtimeSocket = () => {
      if (!active || wsControllerRef.current) return;
      realtimeRef.current = true;
      wsControllerRef.current = subscribeCloudWorkspace({
        getLatestRevision: () => latestRevisionRef.current,
        onState: (remoteData) => {
          if (!active) return;
          clearFallback();
          hydratedRef.current = true;
          if (dirtyRef.current) {
            pushPendingDirty();
            return;
          }
          applyRemoteSnapshot(remoteData, { fromBroadcast: true });
        },
        onAck: (revision, updatedAt) => {
          if (!active) return;
          clearFallback();
          hydratedRef.current = true;
          latestRevisionRef.current = revision;
          latestUpdatedAtRef.current = updatedAt;
          if (dirtyRef.current) {
            pushPendingDirty();
            return;
          }
          lastSyncedJsonRef.current = JSON.stringify(buildCompactPayload(latestSyncRef.current));
          dirtyRef.current = false;
          dispatch({ type: 'SET_CLOUD_STATUS', status: 'synced', realtime: true, revision, updatedAt });
        },
        onEmpty: () => {
          if (!active) return;
          clearFallback();
          hydratedRef.current = true;
          pushPendingDirty();
        },
        onStatus: (connected) => {
          if (!active) return;
          if (!connected) {
            dispatch({
              type: 'SET_CLOUD_STATUS',
              status: latestStatusRef.current === 'offline' ? 'offline' : 'synced',
              realtime: false,
            });
            return;
          }
          if (!hydratedRef.current) return;
          if (dirtyRef.current) {
            pushPendingDirty();
            return;
          }
          if (latestStatusRef.current !== 'syncing') {
            dispatch({ type: 'SET_CLOUD_STATUS', status: 'synced', realtime: true });
          }
        },
      });
    };

    const runHttpBootstrap = () => {
      fetchCloudWorkspace(latestRevisionRef.current)
        .then((res) => {
          if (!active) return;
          hydratedRef.current = true;
          if (res.realtime) startRealtimeSocket();
          if (dirtyRef.current) {
            pushPendingDirty();
            return;
          }
          if (res.unchanged && typeof res.revision === 'number') {
            lastSyncedJsonRef.current = JSON.stringify(buildCompactPayload(latestSyncRef.current));
            dirtyRef.current = false;
            dispatch({
              type: 'SET_CLOUD_STATUS',
              status: 'synced',
              realtime: Boolean(wsControllerRef.current?.isOpen()),
              revision: res.revision,
              updatedAt: res.updatedAt ?? null,
            });
            return;
          }
          if (res.exists && res.data) {
            applyRemoteSnapshot(res.data);
            return;
          }
          pushPendingDirty();
        })
        .catch(() => {
          if (!active) return;
          hydratedRef.current = true;
          dispatch({ type: 'SET_CLOUD_STATUS', status: 'offline', realtime: false });
        });
    };

    if (isLocalDevHost()) {
      runHttpBootstrap();
    } else {
      startRealtimeSocket();
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = null;
        if (active && !hydratedRef.current) runHttpBootstrap();
      }, 2500);
    }

    return () => {
      active = false;
      clearFallback();
      wsControllerRef.current?.close();
      wsControllerRef.current = null;
    };
  }, [applyRemoteSnapshot, dispatch, persistLatestPayload]);

  // Track edits before and after hydration, scheduling debounced cloud saves once hydrated
  useEffect(() => {
    const currentJson = JSON.stringify(buildCompactPayload(latestSyncRef.current));
    if (!hydratedRef.current) {
      if (initialBootJsonRef.current !== null && currentJson !== initialBootJsonRef.current) {
        dirtyRef.current = true;
      }
      return;
    }

    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      lastSyncedJsonRef.current = currentJson;
      dirtyRef.current = false;
      return;
    }
    if (lastSyncedJsonRef.current === currentJson) return;

    dirtyRef.current = true;
    clearSaveTimer();
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      persistLatestPayload().catch(() => {
        dispatch({ type: 'SET_CLOUD_STATUS', status: 'offline', realtime: false });
      });
    }, 250);

    return clearSaveTimer;
  }, [state.plan, state.settings, state.preferences, clearSaveTimer, dispatch, persistLatestPayload]);

  // Flush pending local/cloud writes on hide/pagehide and resync on visible/focus/online
  useEffect(() => {
    const flushDirtyOnLeave = () => {
      localSaverRef.current.flushNow();
      if (!dirtyRef.current) return;
      clearSaveTimer();
      persistLatestPayload({ keepalive: true }).catch(() => {
        dispatch({ type: 'SET_CLOUD_STATUS', status: 'offline', realtime: false });
      });
    };

    const pullLatestAndReconnect = () => {
      if (realtimeRef.current) wsControllerRef.current?.reconnect();
      if (!hydratedRef.current) return;
      if (dirtyRef.current) {
        clearSaveTimer();
        persistLatestPayload().catch(() => {
          dispatch({ type: 'SET_CLOUD_STATUS', status: 'offline', realtime: false });
        });
        return;
      }
      pullRemoteSnapshotIfIdle();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushDirtyOnLeave();
      } else if (document.visibilityState === 'visible') {
        pullLatestAndReconnect();
      }
    };

    const handleWindowFocus = () => {
      const now = Date.now();
      if (now - lastFocusPullRef.current < 1200) return;
      lastFocusPullRef.current = now;
      pullLatestAndReconnect();
    };

    const pollTimer = isLocalDevHost()
      ? null
      : window.setInterval(() => {
          if (document.visibilityState !== 'visible') return;
          if (dirtyRef.current) {
            flushDirtyOnLeave();
            return;
          }
          pullRemoteSnapshotIfIdle();
        }, 10_000);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', flushDirtyOnLeave);
    window.addEventListener('online', pullLatestAndReconnect);
    window.addEventListener('focus', handleWindowFocus);
    return () => {
      if (pollTimer !== null) window.clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', flushDirtyOnLeave);
      window.removeEventListener('online', pullLatestAndReconnect);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [applyRemoteSnapshot, clearSaveTimer, dispatch, persistLatestPayload, pullRemoteSnapshotIfIdle]);

  return useCallback(async () => {
    localSaverRef.current.flushNow();
    clearSaveTimer();
    if (realtimeRef.current) wsControllerRef.current?.reconnect();
    dispatch({ type: 'SET_CLOUD_STATUS', status: 'syncing' });
    try {
      if (dirtyRef.current || latestStatusRef.current === 'offline') {
        await persistLatestPayload();
        dispatch({ type: 'SHOW_TOAST', message: '已同步云端', severity: 'success' });
        return;
      }
      const res = await fetchCloudWorkspace(latestRevisionRef.current);
      if (res.exists && res.data && !res.unchanged) {
        applyRemoteSnapshot(res.data);
        dispatch({ type: 'SHOW_TOAST', message: '已同步最新云端方案', severity: 'success' });
      } else {
        dispatch({
          type: 'SET_CLOUD_STATUS',
          status: 'synced',
          realtime: Boolean(wsControllerRef.current?.isOpen()),
        });
        dispatch({ type: 'SHOW_TOAST', message: '已是最新', severity: 'info' });
      }
    } catch {
      dispatch({ type: 'SET_CLOUD_STATUS', status: 'offline', realtime: false });
      dispatch({ type: 'SHOW_TOAST', message: '云端未连接', severity: 'warning' });
    }
  }, [applyRemoteSnapshot, clearSaveTimer, dispatch, persistLatestPayload]);
}
