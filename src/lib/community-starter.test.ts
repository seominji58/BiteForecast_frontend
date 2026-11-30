/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { FishingIndexDay } from '@/api/types';

import { starterLines } from './community-starter.ts';

const pt = (id: number, grades: Record<string, string>) => ({
  station_id: id,
  station_name: `지점${id}`,
  tide_phase: {},
  species: Object.entries(grades).map(([species, g]) => ({ species, grades: { 오전: g } })),
  places: [{ place_id: id, distance_km: 1, official: true }],
});
const day = (points: ReturnType<typeof pt>[]): FishingIndexDay => ({
  date: '2026-11-30',
  periods: ['오전'],
  fetched_at: null,
  max_km: 10,
  points,
  disclaimer: '',
});

test('지수 좋음 이상 어종을 지점 수 순으로', () => {
  const lines = starterLines(
    day([pt(1, { 감성돔: '좋음', 우럭: '보통' }), pt(2, { 감성돔: '매우좋음', 우럭: '좋음' })]),
    0,
    undefined,
    '2026-11-30',
  );
  assert.deepEqual(lines, [
    { kind: 'index', text: '공식 바다낚시지수 「좋음」 이상: 감성돔 2곳 · 우럭 1곳' },
    { kind: 'warning', text: '지금 해상특보가 난 낚시터는 없어요' },
  ]);
});

test('좋은 곳이 없거나 특보가 있을 때', () => {
  const lines = starterLines(day([pt(1, { 감성돔: '나쁨' })]), 3, undefined, '2026-11-30');
  assert.equal(lines[0].text, '오늘은 공식 바다낚시지수 「좋음」 이상인 지점이 없어요');
  assert.equal(lines[1].text, '해상특보가 난 낚시터 3곳 — 출조 전 꼭 확인하세요');
});

test('자료가 없으면 줄을 만들지 않는다 (지어내지 않음)', () => {
  assert.deepEqual(starterLines(undefined, null, undefined, '2026-11-30'), []);
});
