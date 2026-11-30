import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';

import { useCreatePost, useJournal } from '@/api/queries';
import type { LocationVisibility, PostCategory } from '@/api/types';
import { usePhotoSource } from '@/api/upload';
import { Dropdown } from '@/components/dropdown';
import { Button, Field, TextField } from '@/components/form';
import { PhotoPicker, usePhotoUploads } from '@/components/photo-picker';
import { LocationVisibilityField } from '@/components/location-visibility';
import { PlaceField } from '@/components/place-field';
import { AuthGate } from '@/components/login-required';
import { Card, ErrorView, Loading, StackScreen } from '@/components/screen';
import { NO_SPECIES, SpeciesField, type SpeciesValue } from '@/components/species-field';
import { ThemedText } from '@/components/themed-text';
import { shareDraft, titleError, CATEGORY } from '@/lib/community';
import { formatDateTime } from '@/lib/format';

const CATEGORY_OPTIONS = (Object.keys(CATEGORY) as PostCategory[]).map((k) => ({
  value: k,
  label: CATEGORY[k].label,
  icon: CATEGORY[k].icon,
}));

// 커뮤니티 글쓰기 (재설계 v2 §7): 카테고리 드롭다운 · 제목 · 본문 · 사진 · 장소·어종 검색
// ?journal=ID 로 열면 내 기록 공유 (장소·어종·사진은 기록 것을 그대로 사용)
// 위치 공개 범위는 기본 「지역만」 (서비스 개선 설계 C2)
function NewPostScreenInner() {
  const journalId = Number(useLocalSearchParams<{ journal?: string }>().journal);
  const sharing = Number.isFinite(journalId);
  const journal = useJournal(sharing ? journalId : NaN);
  const create = useCreatePost();
  const photos = usePhotoUploads('post');

  const [category, setCategory] = useState<PostCategory>('catch');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [placeId, setPlaceId] = useState<number | null>(null);
  const [species, setSpecies] = useState<SpeciesValue>(NO_SPECIES);
  const [visibility, setVisibility] = useState<LocationVisibility>('region');
  const [regionId, setRegionId] = useState<number | null>(null);
  const [showTackle, setShowTackle] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // 기록 공유: 제목·내용을 기록으로 미리 채운다 (2026-11-30). 직접 고치기 전까지는 위치 공개 범위에 맞춰 다시 쓴다
  const [edited, setEdited] = useState(false);
  const draft = sharing && journal.data && !edited ? shareDraft(journal.data, visibility) : null;
  const titleV = draft?.title ?? title;
  const bodyV = draft?.body ?? body;
  // 처음 고칠 때 초안의 나머지 칸도 그대로 이어받는다
  const editTitle = (v: string) => {
    if (draft) setBody(draft.body);
    setEdited(true);
    setTitle(v);
  };
  const editBody = (v: string) => {
    if (draft) setTitle(draft.title);
    setEdited(true);
    setBody(v);
  };

  // 자유게시판: 낚시 말고도 아무 이야기 — 장소·어종·위치 공개 칸을 숨기고 위치는 숨김으로 보낸다
  const free = !sharing && category === 'free';

  const submit = () => {
    const tErr = titleError(titleV);
    if (tErr) return setError(tErr);
    if (!bodyV.trim()) return setError('내용을 입력해 주세요.');
    if (photos.uploading) return setError('사진을 올리는 중이에요. 잠시 후 다시 눌러 주세요.');
    if (photos.failed) return setError('올리지 못한 사진이 있어요. 눌러서 다시 시도하거나 ✕로 빼 주세요.');
    setError(null);
    create.mutate(
      sharing
        ? {
            category: 'catch',
            title: titleV.trim(),
            body: bodyV.trim(),
            place_id: null,
            species_code: null,
            species_etc: null,
            photo_ids: [],
            journal_id: journalId,
            location_visibility: visibility,
            show_tackle: showTackle,
          }
        : {
            category,
            title: titleV.trim(),
            body: bodyV.trim(),
            place_id: free ? null : placeId,
            region_id: !free && placeId == null && visibility === 'region' ? regionId : null,
            location_visibility: free ? 'hidden' : visibility,
            species_code: free ? null : species.code,
            species_etc: free ? null : species.etc,
            photo_ids: photos.photoIds,
          },
      {
        onSuccess: (p) => router.replace({ pathname: '/community/[id]', params: { id: String(p.id) } }),
        onError: (e) => Alert.alert('등록하지 못했습니다', e.message),
      },
    );
  };

  if (sharing && journal.isPending) {
    return (
      <StackScreen>
        <Loading />
      </StackScreen>
    );
  }
  if (sharing && journal.isError) {
    return (
      <StackScreen>
        <ErrorView message={journal.error.message} onRetry={() => journal.refetch()} />
      </StackScreen>
    );
  }

  return (
    <StackScreen>
      <Stack.Screen options={{ title: sharing ? '기록 공유' : '글쓰기' }} />
      <View style={styles.form}>
        {sharing && journal.data ? (
          <SharedJournal j={journal.data} />
        ) : (
          <Field label="카테고리" required>
            <Dropdown label="카테고리" value={category} options={CATEGORY_OPTIONS} onChange={setCategory} />
          </Field>
        )}

        <Field label="제목" required>
          <TextField
            value={titleV}
            onChangeText={editTitle}
            maxLength={60}
            placeholder={free ? '예: 다들 주말 잘 보내셨어요?' : '예: 동명항 우럭 입질 시작'}
          />
        </Field>

        {sharing && !edited ? (
          <ThemedText type="small" themeColor="textSecondary">
            기록으로 제목·내용을 채웠어요. 그대로 올려도 되고, 입질 시간·물때·채비 이야기를 덧붙이면 더 좋아요.
          </ThemedText>
        ) : null}

        <Field label="내용" required>
          <TextField
            value={bodyV}
            onChangeText={editBody}
            multiline
            maxLength={2000}
            placeholder={free ? '낚시 말고도 아무 이야기나 괜찮아요.' : '조황, 채비, 질문 등을 자유롭게 적어주세요.'}
            style={styles.body}
          />
        </Field>

        {!sharing ? (
          <>
            <Field label="사진 (선택, 최대 4장)">
              <PhotoPicker state={photos} />
              <ThemedText type="small" themeColor="textSecondary">
                위치 정보는 지우고 저장해요. 일반 글 사진은 포인트와 관계없어요.
              </ThemedText>
            </Field>

            {free ? null : (
              <>
                <Field label="장소 (선택)">
                  <PlaceField value={placeId} onChange={setPlaceId} placeholder="어느 낚시터 이야기인가요?" />
                  {placeId != null ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setPlaceId(null);
                        if (visibility === 'place') setVisibility('region');
                      }}
                      hitSlop={8}>
                      <ThemedText type="small" themeColor="textSecondary">
                        장소 태그 빼기
                      </ThemedText>
                    </Pressable>
                  ) : null}
                </Field>

                <Field label="어종 (선택)">
                  <SpeciesField value={species} onChange={setSpecies} />
                </Field>
              </>
            )}
          </>
        ) : null}

        {sharing && journal.data && (journal.data.bait || journal.data.rig) ? (
          <View style={styles.between}>
            <View style={styles.flex}>
              <ThemedText type="smallBold">미끼·채비 같이 보여주기</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {[journal.data.bait, journal.data.rig].filter(Boolean).join(' · ')}
              </ThemedText>
            </View>
            <Switch value={showTackle} onValueChange={setShowTackle} accessibilityLabel="미끼·채비 같이 보여주기" />
          </View>
        ) : null}

        {free ? null : (
          <LocationVisibilityField
            value={visibility}
            onChange={setVisibility}
            hasPlace={sharing || placeId != null}
            region={sharing ? undefined : { id: regionId, onChange: setRegionId }}
          />
        )}

        <ThemedText type="small" themeColor="textSecondary">
          • 연락처·실명 등 개인정보는 적지 마세요.{'\n'}• 광고·욕설·허위 정보는 신고될 수 있으며, 신고가 누적되면 글이 숨겨집니다.
          {free
            ? ''
            : `\n• 낚시터 이름은 공개 낚시터 목록의 이름이에요. 낚시가 허용된 곳이라는 뜻은 아니니, 출입통제·금지 여부를 확인한 뒤 공유해 주세요.`}
        </ThemedText>

        {error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}
        <Button
          label={create.isPending ? '등록 중…' : photos.uploading ? '사진 올리는 중…' : '등록하기'}
          onPress={submit}
          disabled={create.isPending || photos.uploading}
        />
      </View>
    </StackScreen>
  );
}

function SharedJournal({ j }: { j: NonNullable<ReturnType<typeof useJournal>['data']> }) {
  const source = usePhotoSource();
  return (
    <Card>
      <ThemedText type="smallBold" themeColor="textSecondary">
        내 기록 · 조황공유로 올라가요
      </ThemedText>
      <ThemedText type="smallBold">
        {j.place_name} · {j.species_name ?? '어종 미기록'}
        {j.count != null ? ` · ${j.count}마리` : ''}
        {j.max_length_cm != null ? ` · 최대 ${j.max_length_cm}cm` : ''}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {formatDateTime(j.fished_at)}
      </ThemedText>
      <View style={styles.thumbs}>
        {j.photos.map((p) => {
          const src = source(p);
          return src ? <Image key={p.id} source={src} style={styles.thumb} contentFit="cover" /> : null;
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  body: { minHeight: 140 },
  thumbs: { flexDirection: 'row', gap: 6 },
  thumb: { width: 60, height: 60, borderRadius: 8 },
});

export default function NewPostScreen() {
  return (
    <AuthGate message="커뮤니티 글쓰기는 로그인 후 할 수 있어요. 글 읽기는 로그인 없이 돼요." icon="comment">
      <NewPostScreenInner />
    </AuthGate>
  );
}
