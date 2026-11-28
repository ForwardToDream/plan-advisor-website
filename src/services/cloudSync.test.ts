import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdvisorRepository } from './advisorRepository';
import {
  compactPreferencesForSync,
  getClientId,
  mergePreferencesWithDefaults,
  subscribeCloudWorkspace,
} from './cloudSync';
import type { UserPreferences } from '../types/advisor';

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  static OPEN = 1;
  static CONNECTING = 0;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  sent: string[] = [];
  private listeners = new Map<string, Array<(ev: unknown) => void>>();

  constructor(public url: string) {
    MockWebSocket.instances.push(this);
  }

  addEventListener(type: string, cb: (ev: unknown) => void) {
    const arr = this.listeners.get(type) ?? [];
    arr.push(cb);
    this.listeners.set(type, arr);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close(code?: number, reason?: string) {
    void code;
    void reason;
    this.readyState = MockWebSocket.CLOSED;
    this.emit('close', {});
  }

  triggerOpen() {
    this.readyState = MockWebSocket.OPEN;
    this.emit('open', {});
  }

  triggerMessage(data: unknown) {
    this.emit('message', { data: typeof data === 'string' ? data : JSON.stringify(data) });
  }

  private emit(type: string, ev: unknown) {
    for (const cb of this.listeners.get(type) ?? []) {
      cb(ev);
    }
  }
}

describe('cloudSync', () => {
  afterEach(() => {
    MockWebSocket.instances = [];
    vi.unstubAllGlobals();
  });

  it('compacts untouched default preferences to empty diff and round-trips overrides faithfully', () => {
    const defaults = AdvisorRepository.getUserPreferences();
    expect(compactPreferencesForSync(defaults)).toEqual({});

    const edited = JSON.parse(JSON.stringify(defaults)) as UserPreferences;
    edited.goals.foreignSelection.targetCount = 3;
    edited.nonGeneralDefaultWeight = 25;
    edited.coreCourseWeights['1000305411250'].weight = 42;
    edited.futureImCourseWeights['1001504410130'].weight = 12;

    const fullSize = JSON.stringify(edited).length;
    const compact = compactPreferencesForSync(edited);
    const compactSize = JSON.stringify(compact).length;

    expect(compactSize).toBeLessThan(fullSize * 0.15);
    const merged = mergePreferencesWithDefaults(compact);
    expect(merged.goals.foreignSelection.targetCount).toBe(3);
    expect(merged.nonGeneralDefaultWeight).toBe(25);
    expect(merged.coreCourseWeights['1000305411250'].weight).toBe(42);
    expect(merged.coreCourseWeights['1000305411250'].name).toBe(
      defaults.coreCourseWeights['1000305411250'].name,
    );
    expect(merged.futureImCourseWeights['1001504410130'].weight).toBe(12);
    expect(merged.futureImCourseWeights['1001504410130'].name).toBe(
      defaults.futureImCourseWeights['1001504410130'].name,
    );
  });

  it('delivers remote WebSocket state updates, suppresses self-echo, and resolves saveOverSocket RPC', async () => {
    vi.stubGlobal('WebSocket', MockWebSocket);

    const onState = vi.fn();
    const onAck = vi.fn();
    const sub = subscribeCloudWorkspace({
      getLatestRevision: () => 11,
      onState,
      onAck,
    });

    const socket = MockWebSocket.instances[0];
    expect(socket.url).toContain('rev=11');
    socket.triggerOpen();

    // Ack message when already up-to-date
    socket.triggerMessage({ type: 'ack', revision: 11, updatedAt: '2026-11-27T04:00:00Z' });
    expect(onAck).toHaveBeenCalledWith(11, '2026-11-27T04:00:00Z');

    // Echo from same clientId should be ignored
    const myClientId = getClientId();
    socket.triggerMessage({
      type: 'state',
      senderId: myClientId,
      data: { revision: 12, updatedAt: '2026-11-27T04:00:01Z', plan: {} },
    });
    expect(onState).not.toHaveBeenCalled();

    // Update from remote device (iPhone) should invoke onState
    socket.triggerMessage({
      type: 'state',
      senderId: 'iphone-safari',
      data: { revision: 12, updatedAt: '2026-11-27T04:00:02Z', plan: { thesisCredits: 13 } },
    });
    expect(onState).toHaveBeenCalledTimes(1);

    // Direct WebSocket save RPC resolves on matching saved frame
    const savePromise = sub.saveOverSocket({
      plan: {
        activePresetId: null,
        selectedCoreIds: [],
        preferPracticeCore: false,
        projects: [],
        foreignCourses: [],
        schoolCourseCodes: [],
        thesisCredits: 10,
      },
      settings: { autoBalanceSchoolOnPriorityChange: true },
      preferences: {},
    });
    const sentSave = JSON.parse(socket.sent[socket.sent.length - 1]);
    expect(sentSave.type).toBe('save');
    socket.triggerMessage({
      type: 'saved',
      requestId: sentSave.requestId,
      revision: 13,
      updatedAt: '2026-11-27T04:00:05Z',
    });
    await expect(savePromise).resolves.toEqual({
      revision: 13,
      updatedAt: '2026-11-27T04:00:05Z',
    });

    sub.close();
  });

  it('detects half-open zombie sockets via pong timeout and sync timeout and reconnects', () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal('WebSocket', MockWebSocket);
      const onStatus = vi.fn();

      const sub = subscribeCloudWorkspace({
        getLatestRevision: () => 5,
        onState: vi.fn(),
        onStatus,
        timings: {
          pingIntervalMs: 1000,
          pongTimeoutMs: 400,
          syncTimeoutMs: 300,
        },
      });

      expect(MockWebSocket.instances).toHaveLength(1);
      const firstSocket = MockWebSocket.instances[0];
      firstSocket.triggerOpen();

      // Advance past ping interval: sends ping, expects pong within 400ms
      vi.advanceTimersByTime(1000);
      expect(firstSocket.sent).toContain('ping');

      // Healthy pong resets watchdog without reconnecting
      firstSocket.triggerMessage('pong');
      vi.advanceTimersByTime(500);
      expect(MockWebSocket.instances).toHaveLength(1);

      // Next ping gets NO pong -> pong timeout closes zombie socket & opens socket #2
      vi.advanceTimersByTime(500); // reaches t=2000 -> ping sent
      vi.advanceTimersByTime(400); // pong timeout expires
      expect(firstSocket.readyState).toBe(MockWebSocket.CLOSED);
      expect(MockWebSocket.instances).toHaveLength(2);
      expect(onStatus).toHaveBeenCalledWith(false);

      // Socket #2 opens, then reconnect() sends sync which gets NO reply -> sync timeout opens socket #3
      const secondSocket = MockWebSocket.instances[1];
      secondSocket.triggerOpen();
      sub.reconnect();
      expect(JSON.parse(secondSocket.sent[secondSocket.sent.length - 1])).toEqual({
        type: 'sync',
        sinceRev: 5,
      });

      vi.advanceTimersByTime(300);
      expect(secondSocket.readyState).toBe(MockWebSocket.CLOSED);
      expect(MockWebSocket.instances).toHaveLength(3);

      sub.close();
    } finally {
      vi.useRealTimers();
    }
  });
});
