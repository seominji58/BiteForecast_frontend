import type { PostCategory } from '@/api/types';
import type { AppIconName } from '@/constants/icons';

export const CATEGORY: Record<PostCategory, { label: string; icon: AppIconName }> = {
  catch: { label: '조황공유', icon: 'cat-catch' },
  question: { label: '낚시질문', icon: 'cat-question' },
  tip: { label: '정보·팁', icon: 'cat-tip' },
  free: { label: '자유게시판', icon: 'comment' },
};

export const REPORT_REASONS = ['광고·홍보', '욕설·비방', '개인정보 노출', '허위·위험한 정보', '기타'] as const;

/** 조황 글의 조과 한 줄: 「우럭 3마리 · 최대 32.5cm」 (괄호 속 표준명은 줄인다) */
export function catchLine(c: { species_name: string | null; count: number | null; max_length_cm: number | null }): string {
  const name = c.species_name?.replace(/\(.*\)/, '') ?? null;
  return [
    name && c.count != null ? `${name} ${c.count}마리` : name,
    !name && c.count != null ? `${c.count}마리` : null,
    c.max_length_cm != null ? `최대 ${c.max_length_cm}cm` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** 「11월 6일」 */
export function shortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** 「제주 제주시 · 김녕」 */
export function whereLine(p: { region_name: string | null; place_name: string | null }): string | null {
  return [p.region_name, p.place_name].filter(Boolean).join(' · ') || null;
}

/** 이모티콘만으로 된 글자 (🎣 · 👨‍👩‍👧 · 🇰🇷). 서버 schemas/community.py 와 같은 범위 */
export function isEmojiOnly(s: string): boolean {
  if (!s) return false;
  for (const ch of s) {
    const o = ch.codePointAt(0)!;
    const ok =
      (o >= 0x1f000 && o <= 0x1faff) ||
      (o >= 0x2600 && o <= 0x27bf) ||
      (o >= 0x1f1e6 && o <= 0x1f1ff) ||
      o === 0x200d ||
      o === 0xfe0f ||
      o === 0x20e3 ||
      (o >= 0x1f3fb && o <= 0x1f3ff);
    if (!ok) return false;
  }
  return true;
}

/** 글 제목 규칙: 일반 글자는 2자 이상, 이모티콘은 하나만 있어도 된다. 문제가 없으면 null */
export function titleError(title: string): string | null {
  const t = title.trim();
  if (!t) return '제목을 입력해 주세요.';
  if (Array.from(t).length < 2 && !isEmojiOnly(t)) return '제목은 2자 이상 입력해 주세요 (이모티콘은 하나만 있어도 돼요).';
  return null;
}

/**
 * 기록 공유 글의 제목·내용 초안 (2026-11-30, 조황 공유를 쉽게).
 * 위치를 「낚시터」로 공개할 때만 낚시터 이름을 넣는다 (지역만·숨김이면 이름을 쓰지 않는다).
 * 메모·채비는 넣지 않는다 (메모는 나만 보는 글, 채비는 따로 보여 주기 선택).
 */
export function shareDraft(
  j: {
    place_name: string;
    fished_at: string;
    species_name: string | null;
    species_etc: string | null;
    count: number | null;
    max_length_cm: number | null;
  },
  visibility: 'place' | 'region' | 'hidden',
): { title: string; body: string } {
  // 지수 지점 이름 끝의 「(2km)」 같은 거리 표시는 글에서 뺀다
  const where = visibility === 'place' ? j.place_name.replace(/\s*\(\d+(\.\d+)?km\)$/, '') : null;
  const name = (j.species_name ?? j.species_etc)?.replace(/\(.*\)/, '').trim() || null;
  const when = shortDate(j.fished_at);
  if (j.count === 0) {
    return {
      title: [where, name, '오늘은 입질이 없었어요'].filter(Boolean).join(' '),
      body: `${when} ${where ? `${where}에서 ` : ''}${name ? `${name} 노렸는데 ` : ''}입질이 없었어요.`,
    };
  }
  const line = catchLine({ species_name: name, count: j.count, max_length_cm: j.max_length_cm });
  return {
    title: [where, line.replace(' · ', ' ') || '오늘 조황'].filter(Boolean).join(' '),
    body: `${when} ${where ? `${where}에서 ` : ''}${line ? `${line} 잡았어요.` : '낚시 다녀왔어요.'}`,
  };
}
