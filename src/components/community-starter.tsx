/**
 * 커뮤니티 글이 적을 때 (2026-11-30): 빈 화면 대신
 *  1) 공유하지 않은 내 기록 → 누르면 제목·내용이 채워진 공유 글쓰기
 *  2) 오늘 바다 소식 (공식 바다낚시지수·해상특보·금어기) → 누르면 홈
 * 가짜 글은 만들지 않는다. 자료가 없으면 그 줄은 그리지 않는다.
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDateRange, useFishingIndex, useFishingRules, useJournals, usePlacesSummary } from '@/api/queries';
import { AppIcon } from '@/components/app-icon';
import { ThemedText } from '@/components/themed-text';
import type { AppIconName } from '@/constants/icons';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { catchLine, shortDate } from '@/lib/community';
import { starterLines, type StarterLine } from '@/lib/community-starter';

const ICON: Record<StarterLine['kind'], AppIconName> = { index: 'fishing-index', warning: 'wave', ban: 'regulation' };

export function CommunityStarter() {
  const theme = useTheme();
  const { signedIn } = useAuth();
  const today = useDateRange().data?.today;
  const day = useFishingIndex(today);
  const summary = usePlacesSummary(today);
  const rules = useFishingRules();
  const journals = useJournals();

  const unshared = signedIn ? (journals.data ?? []).filter((j) => j.shared_post_id == null).slice(0, 2) : [];
  const warn = summary.data ? summary.data.places.filter((p) => p.warning_level === 'warning').length : null;
  const lines = today ? starterLines(day.data, summary.data?.data_status.stale ? null : warn, rules.data, today) : [];
  if (!unshared.length && !lines.length) return null;

  return (
    <View style={styles.wrap}>
      {unshared.length ? (
        <View style={[styles.card, { borderColor: Brand.orange, backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">공유하지 않은 내 기록이 있어요</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            누르면 제목·내용을 채워 드려요 · 올리면 +5P
          </ThemedText>
          {unshared.map((j) => (
            <Pressable
              key={j.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/community/new', params: { journal: String(j.id) } })}
              style={({ pressed }) => [styles.row, { borderColor: theme.border }, pressed && styles.pressed]}>
              <AppIcon name="write" size={24} />
              <View style={styles.flex}>
                <ThemedText type="smallBold" numberOfLines={1}>
                  {j.count === 0 ? '못 잡은 날' : catchLine(j) || '내 기록'}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {shortDate(j.fished_at)} · {j.place_name}
                </ThemedText>
              </View>
              <ThemedText type="smallBold" style={styles.orange}>
                공유
              </ThemedText>
            </Pressable>
          ))}
        </View>
      ) : null}

      {lines.length ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="오늘 바다 소식, 홈에서 자세히 보기"
          onPress={() => router.push('/')}
          style={({ pressed }) => [
            styles.card,
            { borderColor: theme.border, backgroundColor: theme.backgroundElement },
            pressed && styles.pressed,
          ]}>
          <View style={styles.head}>
            <ThemedText type="smallBold">오늘 바다 소식</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              공식 자료 · 홈에서 자세히 ›
            </ThemedText>
          </View>
          {lines.map((l) => (
            <View key={l.kind} style={styles.line}>
              <AppIcon name={ICON[l.kind]} size={22} />
              <ThemedText type="small" style={styles.flex}>
                {l.text}
              </ThemedText>
            </View>
          ))}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  orange: { color: Brand.orange },
  pressed: { opacity: 0.7 },
});
