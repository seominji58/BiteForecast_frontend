/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shareDraft, titleError } from './community.ts';

const base = {
  place_name: '동명항',
  fished_at: '2026-11-29T06:00:00+09:00',
  species_name: '우럭(조피볼락)',
  species_etc: null,
  count: 3,
  max_length_cm: 32.5,
};

test('공유 초안: 낚시터 공개면 이름을 넣는다', () => {
  const d = shareDraft(base, 'place');
  assert.equal(d.title, '동명항 우럭 3마리 최대 32.5cm');
  assert.equal(d.body, '11월 29일 동명항에서 우럭 3마리 · 최대 32.5cm 잡았어요.');
});

test('공유 초안: 지역만·숨김이면 낚시터 이름이 없다', () => {
  for (const v of ['region', 'hidden'] as const) {
    const d = shareDraft(base, v);
    assert.ok(!d.title.includes('동명항') && !d.body.includes('동명항'), v);
    assert.equal(d.title, '우럭 3마리 최대 32.5cm');
  }
});

test('공유 초안: 꽝·어종 없음·직접 입력 어종', () => {
  assert.equal(shareDraft({ ...base, count: 0, max_length_cm: null }, 'region').title, '우럭 오늘은 입질이 없었어요');
  const none = shareDraft({ ...base, species_name: null, count: null, max_length_cm: null }, 'hidden');
  assert.equal(none.title, '오늘 조황');
  assert.equal(none.body, '11월 29일 낚시 다녀왔어요.');
  assert.equal(
    shareDraft({ ...base, species_name: null, species_etc: '쏨뱅이', count: 1, max_length_cm: null }, 'hidden').title,
    '쏨뱅이 1마리',
  );
});

test('공유 초안 제목은 늘 제목 규칙을 통과한다', () => {
  for (const c of [0, 1, null])
    for (const v of ['place', 'region', 'hidden'] as const) {
      assert.equal(titleError(shareDraft({ ...base, count: c, species_name: null }, v).title), null);
    }
});

test('공유 초안: 낚시터 이름 끝의 거리 표시는 뺀다', () => {
  assert.equal(shareDraft({ ...base, place_name: '거진항동측(2km)', count: null }, 'place').title, '거진항동측 우럭 최대 32.5cm');
});
