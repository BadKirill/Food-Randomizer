import type { ProductEventEnvelope, ProductEventName } from '@food/contracts';
import type { ScreenMode } from './types';

type Event = ProductEventEnvelope;
type Failure = 'empty' | 'network' | 'http';
type Report = (failure: Exclude<Failure, 'empty'>) => void | Promise<void>;

export type Collection = {
  anonymousId: string;
  sessionId: string;
  environment: Event['environment'];
  appVersion: string;
  uuid: () => string;
  now: () => number;
  send: (event: Event) => void | Promise<void>;
};

const validId = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

function isValid(config: Collection) {
  return validId(config.sessionId) && validId(config.anonymousId) &&
    /^\d+\.\d+\.\d+(?:[-+][a-z0-9.-]+)?$/i.test(config.appVersion) &&
    ['test', 'development', 'staging', 'production'].includes(config.environment);
}

export function createMvpAnalytics(collection?: Collection, report?: Report) {
  const config = collection && isValid(collection) ? { ...collection } : undefined;
  const pending = new Map<string, Event>();
  const sending = new Set<Promise<void>>();
  let failures = 0;
  let dropped = 0;
  let delivered = 0;
  let screen: ScreenMode | undefined;
  let repeat = false;

  async function deliver(event: Event) {
    if (!config) return;
    try {
      await config.send(event);
      delivered++;
    } catch {
      failures++;
      if (pending.size < 100) pending.set(event.eventId, event);
      else dropped++;
    }
  }

  function queue(event: Event) {
    const task = deliver(event);
    sending.add(task);
    void task.finally(() => sending.delete(task));
  }

  async function retry() {
    await Promise.all(sending);
    const batch = [...pending.values()];
    pending.clear();
    batch.forEach(queue);
    await Promise.all(sending);
  }

  function emit(eventName: ProductEventName, legacy: ProductEventName = eventName,
    requestId: string | null = null, properties: Record<string, string | number> = {}) {
    if (!config) return;
    try {
      const eventId = config.uuid();
      if (!validId(eventId)) {
        dropped++;
        return;
      }
      queue({
        eventId, eventName, requestId, source: 'mobile', schemaVersion: 1,
        occurredAt: new Date(config.now()).toISOString(), environment: config.environment,
        anonymousId: config.anonymousId, sessionId: config.sessionId, productIdentityId: null, userId: null,
        properties: { app_version: config.appVersion, legacy_event: legacy, ...properties },
      });
    } catch {
      dropped++;
    }
  }

  function view(mode: ScreenMode) {
    if (screen === mode) return;
    if (!screen) emit('app_opened');
    screen = mode;
    emit(mode === 'random' ? 'random_screen_viewed' : 'manage_viewed');
  }

  function pick() {
    let requestId: string | null = null;
    let started = 0;
    let state: 'pending' | 'visible' | 'finished' = 'pending';
    if (config) {
      try {
        started = config.now();
        const id = config.uuid();
        if (validId(id)) requestId = id;
        else dropped++;
      } catch {
        dropped++;
      }
    }
    if (requestId) {
      if (repeat) emit('another_option_clicked', 'pick_again_tapped', requestId);
      else emit('pick_clicked', 'pick_tapped', requestId);
    }
    repeat = false;

    return {
      shown() {
        if (!config || !requestId || state !== 'pending') return;
        state = 'visible';
        try {
          const latency_ms = Math.max(0, config.now() - started);
          emit('recommendation_shown', 'recommendation_shown', requestId, { latency_ms });
          emit('recipe_opened', 'recipe_opened', requestId, { open_mode: 'automatic', latency_ms });
        } catch {
          dropped++;
        }
      },
      closed() {
        if (state === 'visible' && requestId) {
          emit('recommendation_closed', 'recommendation_closed', requestId);
          repeat = true;
        }
        state = 'finished';
      },
      failed(reason: Failure) {
        if (state !== 'pending') return;
        state = 'finished';
        if (reason === 'empty') {
          if (requestId) emit('mvp_empty_observed', 'recommendation_empty', requestId);
          return;
        }
        if (requestId) emit('mvp_failure_observed', 'recommendation_failed', requestId, { reason });
        if (report) void Promise.resolve().then(() => report(reason)).catch(() => { failures++; });
      },
    };
  }

  return {
    view, pick, retry,
    stats: () => ({ delivered, failures, dropped, pending: pending.size, sending: sending.size }),
    filterOpened: () => emit('filters_opened', 'diet_filter_opened', null, { filter_group: 'diet' }),
    filterSelected: () => emit('filter_changed', 'diet_filter_selected', null, { filter_key: 'diet' }),
    signupStarted: () => emit('signup_started'),
    signupSucceeded: () => emit('mvp_signup_observed', 'signup_completed'),
    dishCreated: () => emit('mvp_creation_observed', 'dish_created'),
    dishArchived: () => emit('mvp_archive_observed', 'dish_archived'),
  };
}

export type MvpAnalytics = ReturnType<typeof createMvpAnalytics>;
export type PickAttempt = ReturnType<MvpAnalytics['pick']>;

export function summarizePicks(events: Event[], environment: Event['environment'], version: string) {
  const seen = new Set<string>();
  const attempts = new Set<string>();
  const repeats = new Set<string>();
  const outcomes = new Map<string, Event>();
  let duplicates = 0;
  for (const event of events) {
    if (event.source !== 'mobile' || event.schemaVersion !== 1 || event.environment !== environment ||
        event.properties.app_version !== version || !event.requestId) continue;
    if (seen.has(event.eventId)) {
      duplicates++;
      continue;
    }
    seen.add(event.eventId);
    const id = event.requestId;
    if (event.eventName === 'pick_clicked' || event.eventName === 'another_option_clicked') {
      attempts.add(id);
      if (event.eventName === 'another_option_clicked') repeats.add(id);
    }
    if (['recommendation_shown', 'mvp_empty_observed', 'mvp_failure_observed'].includes(event.eventName) &&
        !outcomes.has(id)) outcomes.set(id, event);
  }
  const latencies: number[] = [];
  let displayed = 0;
  let empty = 0;
  let failed = 0;
  let orphaned = 0;
  for (const [id, event] of outcomes) {
    if (!attempts.has(id)) orphaned++;
    else if (event.eventName === 'mvp_empty_observed') empty++;
    else if (event.eventName === 'mvp_failure_observed') failed++;
    else {
      displayed++;
      const value = event.properties.latency_ms;
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) latencies.push(value);
    }
  }
  latencies.sort((a, b) => a - b);
  const middle = Math.floor(latencies.length / 2);
  const medianMs = latencies.length ? (latencies[middle] + latencies[Math.floor((latencies.length - 1) / 2)]) / 2 : null;
  return {
    attempts: attempts.size, displayed, repeats: repeats.size, empty, failed, duplicates, orphaned,
    missing: attempts.size - displayed - empty - failed,
    conversion: attempts.size ? displayed / attempts.size : null, medianMs,
  };
}
