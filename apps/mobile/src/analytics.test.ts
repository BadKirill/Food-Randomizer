import { ProductEventEnvelopeSchema, type ProductEventEnvelope } from '@food/contracts';
import { createMvpAnalytics, summarizePicks, type Collection } from './analytics';

function fixture() {
  const sent: ProductEventEnvelope[] = [];
  let sequence = 0;
  let time = Date.UTC(2026, 11, 21);
  const uuid = () => '00000000-0000-4000-8000-' + String(++sequence).padStart(12, '0');
  const config: Collection = {
    sessionId: uuid(), anonymousId: uuid(), environment: 'test', appVersion: '1.0.0',
    uuid, now: () => time, send: event => { sent.push(event); },
  };
  return { config, sent, advance: () => { time += 125; } };
}

it('counts one actual display per request, preserves both names and excludes intent', () => {
  const { config, advance, sent } = fixture();
  const analytics = createMvpAnalytics(config);
  analytics.view('random');
  analytics.view('random');
  const pick = analytics.pick();
  advance();
  pick.shown();
  pick.shown();
  pick.closed();
  pick.closed();
  analytics.pick().failed('empty');
  analytics.pick().failed('network');
  expect(sent.map(e => e.eventName)).toEqual([
    'app_opened', 'random_screen_viewed', 'pick_clicked', 'recommendation_shown',
    'recipe_opened', 'recommendation_closed', 'another_option_clicked', 'mvp_empty_observed',
    'pick_clicked', 'mvp_failure_observed',
  ]);
  for (const event of sent) expect(ProductEventEnvelopeSchema.safeParse(event).success).toBe(true);
  expect(new Set(sent.map(e => e.eventId)).size).toBe(sent.length);
  expect(new Set(sent.slice(2, 6).map(e => e.requestId)).size).toBe(1);
  expect(sent[4].properties).toMatchObject({ open_mode: 'automatic', latency_ms: 125 });
  expect(sent[6].properties.legacy_event).toBe('pick_again_tapped');
  expect(summarizePicks([...sent, sent[3]], 'test', '1.0.0')).toEqual({
    attempts: 3, displayed: 1, repeats: 1, empty: 1, failed: 1, missing: 0, orphaned: 0,
    duplicates: 1, conversion: 1 / 3, medianMs: 125,
  });
  expect(summarizePicks(sent.filter(e => e !== sent[3] && e !== sent[6]), 'test', '1.0.0'))
    .toMatchObject({ missing: 1, orphaned: 1, displayed: 0 });
  expect(summarizePicks(sent, 'production', '1.0.0')).toMatchObject({ attempts: 0, conversion: null, medianMs: null });
});

it('retries offline delivery with the same ID, reports losses and keeps errors independent', async () => {
  const { config } = fixture();
  const send = jest.fn().mockRejectedValueOnce(new Error('private')).mockResolvedValue(undefined);
  const analytics = createMvpAnalytics({ ...config, send });
  analytics.filterOpened();
  await analytics.retry();
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[1][0]).toEqual(send.mock.calls[0][0]);
  expect(analytics.stats()).toMatchObject({ failures: 1, pending: 0, delivered: 1 });
  const report = jest.fn(() => { throw new Error('offline'); });
  const disabled = createMvpAnalytics(undefined, report);
  disabled.view('random');
  disabled.pick().failed('network');
  await Promise.resolve();
  expect(report).toHaveBeenCalledWith('network');
  expect(disabled.stats()).toMatchObject({ pending: 0, delivered: 0 });
  expect(() => createMvpAnalytics({ ...config, uuid: () => { throw new Error('offline'); } }).pick().shown()).not.toThrow();
});

it('does not emit invalid identities, private version fields or a display after close', () => {
  const { config, sent } = fixture();
  createMvpAnalytics({ ...config, anonymousId: 'person@example.com' }).view('random');
  createMvpAnalytics({ ...config, appVersion: 'https://private.example/' }).view('manage');
  expect(sent).toEqual([]);
  const analytics = createMvpAnalytics(config);
  const pick = analytics.pick();
  pick.closed();
  pick.shown();
  analytics.signupStarted();
  analytics.signupSucceeded();
  analytics.dishCreated();
  analytics.dishArchived();
  expect(sent.map(e => e.eventName)).toEqual(['pick_clicked', 'signup_started', 'mvp_signup_observed', 'mvp_creation_observed', 'mvp_archive_observed']);
});
