/**
 * 커뮤니티 글이 적을 때 보여 주는 「오늘 바다 소식」 (2026-11-30, 커뮤니티 빈 화면 개선).
 * 가짜 글·가짜 이용자는 만들지 않는다 — 가진 공식 자료(바다낚시지수·해상특보·금어기)만 한 줄씩.
 */
import type { FishingIndexDay, FishingRules } from '@/api/types';

import { speciesRanking } from './briefing.ts';
import { banNews } from './sea-news.ts';

/** 글이 이만큼보다 적으면 소식 카드를 같이 보여 준다 */
export const FEW_POSTS = 5;

export type StarterLine = { kind: 'index' | 'warning' | 'ban'; text: string };

export function starterLines(
  day: FishingIndexDay | undefined,
  warningPlaces: number | null,
  rules: FishingRules | undefined,
  today: string,
): StarterLine[] {
  const out: StarterLine[] = [];
  if (day) {
    const top = speciesRanking(day, () => true)
      .filter((r) => r.good > 0)
      .slice(0, 3);
    out.push({
      kind: 'index',
      text: top.length
        ? `공식 바다낚시지수 「좋음」 이상: ${top.map((r) => `${r.species} ${r.good}곳`).join(' · ')}`
        : '오늘은 공식 바다낚시지수 「좋음」 이상인 지점이 없어요',
    });
  }
  if (warningPlaces != null) {
    out.push({
      kind: 'warning',
      text: warningPlaces > 0 ? `해상특보가 난 낚시터 ${warningPlaces}곳 — 출조 전 꼭 확인하세요` : '지금 해상특보가 난 낚시터는 없어요',
    });
  }
  const bans = banNews(rules, today).slice(0, 2);
  if (bans.length) {
    out.push({
      kind: 'ban',
      text: bans
        .map((b) =>
          b.kind === 'ended'
            ? `${b.name} 금어기 풀림`
            : `${b.days <= 0 ? '오늘' : b.days === 1 ? '내일' : `${b.days}일 뒤`} ${b.name} 금어기 시작`,
        )
        .join(' · '),
    });
  }
  return out;
}
