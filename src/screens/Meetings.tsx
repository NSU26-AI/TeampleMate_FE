// 4-1 공통 빈 시간·회의 길이, 4-2 회의 후보 투표, 4-3 회의 확정·안건
// 5-1 회의 준비·동의·출석, 5-2 녹음 파일 올리기, 5-3 회의 녹음, 5-4 회의 정리 중, 5-5 회의록
import '../styles/meeting.css';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Avatar, Button, Card, Chip, ErrorBox, Field, Loading, Notice, Progress, Screen, Segmented, Sheet, comingSoon } from '../components/ui';
import { api } from '../api/endpoints';
import { ApiError, USE_MOCK, errorMessage, recordingErrorMessage } from '../api/client';
import type * as T from '../api/types';
import {
  extras,
  myMemberId,
  processRecording,
  useCandidates,
  useConfirmMeeting,
  useResolveVote,
  rememberMeetingVote,
  useCastBallot,
  useCheckIn,
  useConfirmMinutes,
  useConsent,
  useDevilCards,
  useMapSpeaker,
  useBusySlots,
  useMeeting,
  useMeetingVote,
  useMembers,
  useMinutes,
  useParticipants,
  useUpdateAgenda,
  useUtterances,
  isMock,
} from '../data/hooks';
import { addDays, formatDayWithWeekday, formatMonthDay, formatMonthDayPlain, formatShortDay, formatTime, fromDateInput, meetingWeekStart, today, toDateInput } from '../lib/date';
import { navigate } from '../router';
import { heatLegend } from '../lib/heat';
import { agendaErrorMessage, slotTitle, voteButtonText, voteProgress } from '../lib/meetingLabels';
import { FreeHeat, avatarTone, type FreeGrid } from './Rooms';

const nameOf = (members: T.Member[] | undefined, id: string | null) => members?.find((m) => m.id === id)?.nickname ?? '';

// ── 4-1 ───────────────────────────────────────────────
// 선호 시간대: 시안 4-1 "대면 회의 · 선호 시간대 평일 13:00 – 21:00". 화면 표시와 후보 검색(A040)에 같은 값을 써요.
const DAY_START = '13:00';
const DAY_END = '21:00';

/** 팀원의 바쁨 정보(A030)로 월~금 × 시간대별 '비는 사람 수'를 세요. */
function freeGridFromBusy(slots: T.BusySlot[], memberIds: string[], monday: string): FreeGrid {
  const startH = Number(DAY_START.slice(0, 2));
  const endH = Number(DAY_END.slice(0, 2));
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);
  const counts = hours.map((h) =>
    [0, 1, 2, 3, 4].map((d) => {
      const day = addDays(monday, d);
      const from = Date.parse(fromDateInput(day, `${String(h).padStart(2, '0')}:00`));
      const to = from + 3600000;
      const busy = new Set(slots.filter((s) => Date.parse(s.startsAt) < to && Date.parse(s.endsAt) > from).map((s) => s.memberId));
      return memberIds.filter((id) => !busy.has(id)).length;
    }),
  );
  return { hours, counts };
}

export function MeetingFind({ roomId }: { roomId: string }) {
  const [duration, setDuration] = useState('60');
  const [week, setWeek] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const monday = meetingWeekStart(week);
  const friday = addDays(monday, 4);
  const from = fromDateInput(monday, '00:00');
  const to = fromDateInput(addDays(monday, 5), '00:00');
  const members = useMembers(roomId);
  const busySlots = useBusySlots(roomId, from, to);
  const memberIds = (members.data ?? []).filter((m) => m.status === 'ACTIVE').map((m) => m.id);
  const liveGrid = !USE_MOCK && busySlots.data && members.data ? freeGridFromBusy(busySlots.data, memberIds, monday) : undefined;
  const find = async () => {
    setError(null);
    setBusy(true);
    try {
      if (!USE_MOCK) {
        const m = await api.createMeeting(roomId, { expectedMemberIds: memberIds });
        const cands = await api.searchCandidates(roomId, m.id, { from, to, durationMinutes: Number(duration), dayStart: DAY_START, dayEnd: DAY_END, includeWeekends: false });
        if (cands.length === 0) throw new Error('이 주에는 모두 비는 시간이 없어요. 다른 주나 더 짧은 시간으로 찾아 주세요.');
        // 투표 마감은 후보가 가장 먼저 만료되는 시각보다 늦으면 안 돼요(백엔드 A041 규칙).
        const earliest = cands.map((c) => c.expiresAt).filter(Boolean).sort()[0];
        const dayLater = new Date(Date.now() + 86400000).toISOString();
        const closesAt = earliest && earliest < dayLater ? earliest : dayLater;
        const vote = await api.createTimeVote(roomId, m.id, { candidateIds: cands.map((c) => c.id), closesAt });
        rememberMeetingVote(m.id, cands, vote.id);
        navigate(`/rooms/${roomId}/meetings/${m.id}/vote`);
        return;
      }
      navigate(`/rooms/${roomId}/meetings/m1/vote`);
    } catch (e) {
      setError(e instanceof Error && !(e instanceof ApiError) ? e.message : errorMessage(e));
      setBusy(false);
    }
  };
  const heatTotal = USE_MOCK ? 3 : memberIds.length || 3;
  const legend = heatLegend(heatTotal);
  return (
    <Screen title="회의 시간 찾기" back={`/rooms/${roomId}`} footer={<Button icon="sparkle" onClick={find} disabled={busy}>후보 시간 찾기</Button>}>
      {/* 시안 4-1: 지난주 ‹ · 날짜(가운데) · › 다음 주 */}
      <div className="week-nav">
        <button type="button" className="icon-btn" aria-label="지난주" disabled={week === 0} onClick={() => setWeek((w) => Math.max(0, w - 1))}><Icon name="chevron-left" size={18} /></button>
        <strong>{formatMonthDayPlain(monday)} – {formatMonthDayPlain(friday)}</strong>
        <button type="button" className="icon-btn" aria-label="다음 주" onClick={() => setWeek((w) => w + 1)}><Icon name="chevron-right" size={18} /></button>
      </div>
      <Card>
        {busySlots.isError ? <ErrorBox message={errorMessage(busySlots.error)} onRetry={() => busySlots.refetch()} /> : <FreeHeat grid={liveGrid} total={heatTotal} />}
        {/* 범례도 표와 같은 기준(heatLevel)을 써요. 3명 팀은 시안 그대로, 더 큰 팀은 "2~3명"처럼 범위로 써요. */}
        <div className="heat-legend">
          <span><i className="heat__cell heat__cell--all" />{legend.all}</span>
          <span><i className="heat__cell heat__cell--two" />{legend.two}</span>
          {legend.one && <span><i className="heat__cell heat__cell--one" />{legend.one}</span>}
        </div>
      </Card>
      <Field label="회의 길이">
        <Segmented label="회의 길이" options={[{ value: '30', label: '30분' }, { value: '60', label: '1시간' }, { value: '90', label: '1시간 30분' }]} value={duration} onChange={setDuration} />
      </Field>
      <div className="pref-line">
        <span>대면 회의 · 선호 시간대</span>
        <strong>평일 {DAY_START} – {DAY_END}</strong>
      </div>
      {error && <Notice title="후보를 찾지 못했어요">{error}</Notice>}
    </Screen>
  );
}

// ── 4-2 ───────────────────────────────────────────────
export function MeetingVote({ roomId, meetingId }: { roomId: string; meetingId: string }) {
  const vote = useMeetingVote(roomId, meetingId);
  const cands = useCandidates(meetingId);
  const members = useMembers(roomId);
  const cast = useCastBallot(roomId);
  const resolve = useResolveVote(roomId);
  const [pick, setPick] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (vote.isError) return <Screen title="회의 시간 투표" back={`/rooms/${roomId}`}><ErrorBox message={errorMessage(vote.error)} onRetry={() => vote.refetch()} /></Screen>;
  if (!vote.data) return <Screen title="회의 시간 투표" back={`/rooms/${roomId}`}><Loading /></Screen>;
  const v = vote.data;
  const selected = pick ?? v.myOptionId ?? v.options[0]?.id;
  // "N / M명 투표". 시연 모드는 시연용 투표자 목록으로 세요.
  // 실제 서버는 투표자 목록 없이 선택지별 득표수만 주므로, 득표수 합(1인 1표)을 N, 활성 팀원 수를 M으로 써요.
  const mockVoted = (members.data ?? []).filter((m) => v.options.some((o) => extras.meetingVoters(o.id).includes(m.id)));
  const activeCount = (members.data ?? []).filter((m) => m.status === 'ACTIVE').length;
  const progress = isMock ? { voted: mockVoted.length, total: members.data?.length ?? 3 } : voteProgress(v.options, activeCount);
  const label = (c: T.Candidate | undefined) => {
    if (!c) return '';
    if (c.relaxation === 'SHORTEN') return `${Math.round((Date.parse(c.endsAt) - Date.parse(c.startsAt)) / 60000)}분으로 단축`;
    if (c.relaxation === 'LATE_JOIN' && c.lateJoinAt) {
      const n = nameOf(members.data, c.lateMemberId);
      const late = (Date.parse(c.lateJoinAt) - Date.parse(c.startsAt)) / 60000;
      return late >= 30 && c.lateMemberId === myMemberId(roomId) ? `${n}님 ${late}분 늦게 합류` : `${n}님 ${formatTime(c.lateJoinAt)} 합류`;
    }
    return '모두 참석';
  };
  const opt = v.options.find((o) => o.id === selected);
  const isOwner = (members.data ?? []).some((m) => m.id === myMemberId(roomId) && m.role === 'OWNER');
  const needsPick = !isMock && v.status !== 'OPEN' && v.needsOwnerResolution && isOwner;
  const closed = !isMock && v.status !== 'OPEN' && !needsPick;
  const submit = async () => {
    if (!selected) return;
    setError(null);
    try {
      // 투표가 마감됐고 동률이면 방장이 골라요(A069). 아니면 내 표를 넣어요(A068).
      if (needsPick) await resolve.mutateAsync({ voteId: v.id, optionId: selected });
      else await cast.mutateAsync({ voteId: v.id, optionId: selected });
      navigate(`/rooms/${roomId}/meetings/${meetingId}/confirmed`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <Screen title="회의 시간 투표" back={`/rooms/${roomId}/meetings/new`} footer={
      closed ? <Button onClick={() => navigate(`/rooms/${roomId}/meetings/${meetingId}/confirmed`)}>결과 보기</Button>
      : <Button onClick={submit} disabled={!selected || cast.isPending || resolve.isPending}>{needsPick ? '이 시간으로 정하기' : voteButtonText(opt?.label)}</Button>
    }>
      {needsPick && <Notice title="표가 같아서 방장이 골라야 해요">한 곳을 골라 정해 주세요.</Notice>}
      {closed && <Notice title="투표가 끝났어요">결과 보기에서 정해진 시간을 확인할 수 있어요.</Notice>}
      <div className="vote-note">
        <span className="vote-note__ai" aria-hidden="true">AI</span>
        <p className="vote-note__body" style={{ margin: 0 }}>{USE_MOCK ? '세 명이 모두 비는 1시간이 이번 주엔 없어요. 조건을 조금씩 풀어서 ' : ''}후보 {v.options.length}개를 찾았어요.</p>
      </div>
      <div className="row row--between small">
        <span className="muted">투표 마감 {formatDayWithWeekday(v.closesAt)} {formatTime(v.closesAt)}</span>
        <strong className="num">{progress.voted} / {progress.total}명 투표</strong>
      </div>
      <ul className="vote-list" role="radiogroup" aria-label="회의 후보">
        {v.options.map((o) => {
          const c = cands.data?.find((x) => x.id === o.id);
          const voters = extras.meetingVoters(o.id);
          const on = o.id === selected;
          return (
            <li key={o.id}>
              <button type="button" role="radio" aria-checked={on} className={`card option${on ? ' option--on' : ''}`} onClick={() => setPick(o.id)}>
                <span className="grow stack vote-main">
                  <strong>{slotTitle(o.label)}</strong>
                  {/* 조건을 푼 방식별 색(시안): 합류=주황, 단축=파랑, 모두 참석=초록. 칩은 글자 폭만큼만 */}
                  {c && <span className={`vote-tone vote-tone--${c.relaxation}`}><Chip tone={c.relaxation === 'NONE' ? 'ok' : 'warn'}>{label(c)}</Chip></span>}
                </span>
                {/* 시안: 오른쪽 위에 라디오, 그 아래에 투표한 사람 아바타와 표 수 */}
                <span className="stack" style={{ alignItems: 'flex-end', gap: 10 }}>
                  <span className={`radio${on ? ' radio--on' : ''}`} aria-hidden="true" />
                  <span className="row" style={{ gap: 6 }}>
                    <span className="avatars">{voters.map((id) => <span key={id} className={`mc mc--${Math.max(0, (members.data ?? []).findIndex((x) => x.id === id)) % 4}`}><Avatar name={nameOf(members.data, id)} size={22} tone={avatarTone(id)} /></span>)}</span>
                    <span className="muted small num">{o.count}표</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {error && <Notice title="투표하지 못했어요">{error}</Notice>}
    </Screen>
  );
}

// ── 4-3 ───────────────────────────────────────────────
export function MeetingConfirmed({ roomId, meetingId }: { roomId: string; meetingId: string }) {
  const meeting = useMeeting(roomId, meetingId);
  const members = useMembers(roomId);
  const cands = useCandidates(meetingId);
  const update = useUpdateAgenda(roomId, meetingId);
  const confirmMeeting = useConfirmMeeting(roomId, meetingId);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [placeDraft, setPlaceDraft] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [calError, setCalError] = useState<string | null>(null);
  const [agendaError, setAgendaError] = useState<string | null>(null);
  if (!meeting.data) return <Screen title="" back={`/rooms/${roomId}`}><Loading /></Screen>;
  const m = meeting.data;
  const late = cands.data?.find((c) => c.startsAt === m.startsAt && c.relaxation === 'LATE_JOIN');
  // 안건 수정(A044)은 방장만 할 수 있어요(아니면 403). 그래서 방장에게만 "+ 안건 추가"를 보여줘요.
  // 서버는 안건을 통째로 지우고 보낸 목록으로 다시 저장하며, 저장한 안건의 출처는 모두 '직접 추가'(MANUAL)가 돼요.
  // 확정 때 붙은 보류 결정·막힌 업무 같은 자동 출처는 방장이 안건을 추가하면 바뀔 수 있어요(서버 동작).
  const addItem = async () => {
    const t = text.trim();
    if (!t) return setAdding(false);
    setAgendaError(null);
    try {
      await update.mutateAsync({ version: m.version, items: [...m.agendaItems.map(({ id, text }) => ({ id, text })), { text: t }] });
      setText('');
      setAdding(false);
    } catch (e) {
      // 403(방장 아님)·VERSION_CONFLICT 등을 알리고, 버전이 어긋났을 수 있으니 최신 회의를 다시 불러와요.
      setAgendaError(agendaErrorMessage(e));
      void meeting.refetch();
    }
  };
  // 투표가 끝나면 서버는 채택된 시간(startsAt)만 기록하고 회의는 VOTING으로 둬요. 방장이 확정(A042)해야 SCHEDULED가 돼요.
  const iAmOwner = (members.data ?? []).some((x) => x.id === myMemberId(roomId) && x.role === 'OWNER');
  const needsConfirm = Boolean(m.startsAt) && m.status === 'VOTING';
  const doConfirm = async () => {
    setConfirmError(null);
    try {
      const place = (placeDraft ?? m.location ?? '').trim();
      await confirmMeeting.mutateAsync({ version: m.version, ...(place ? { location: place } : {}) });
    } catch (e) {
      setConfirmError(errorMessage(e));
    }
  };
  const calendar = async () => {
    if (USE_MOCK) return;
    setCalError(null);
    try {
      await api.downloadCalendar(roomId, meetingId);
    } catch (e) {
      setCalError(errorMessage(e));
    }
  };
  return (
    <Screen
      bare
      footer={
        <div className="btn-row">
          {needsConfirm && iAmOwner ? (
            <Button onClick={doConfirm} disabled={confirmMeeting.isPending}>이 시간으로 확정하기</Button>
          ) : (
            <>
              <Button variant="secondary" icon="calendar" onClick={calendar} disabled={needsConfirm}>캘린더에 추가</Button>
              <Button onClick={() => navigate(`/rooms/${roomId}`)}>방 홈으로</Button>
            </>
          )}
        </div>
      }
    >
      <button type="button" className="confirm-close" aria-label="닫기" onClick={() => navigate(`/rooms/${roomId}`)}><Icon name="x" size={22} /></button>
      <div className="done-hero">
        <span className="done-hero__icon"><Icon name="check" size={28} /></span>
        {/* 투표 마감 전에는 서버가 시간을 아직 정하지 않았어요(startsAt 없음, status VOTING). 확정됐다고 말하면 오해라서 구분해요. */}
        <h1>{needsConfirm ? '투표 결과가 나왔어요' : m.startsAt ? '회의가 확정됐어요' : '투표를 마쳤어요'}</h1>
        <p className="muted">{needsConfirm ? (iAmOwner ? '아래 시간으로 확정하면 팀원에게 알려요' : '방장이 확정하면 알려 드려요') : m.startsAt ? '아래 일정으로 모여요' : '마감되면 가장 많은 표를 받은 시간으로 확정돼요'}</p>
      </div>
      {calError && <Notice title="캘린더 파일을 받지 못했어요">{calError}</Notice>}
      {/* 시안 4-3: 흰 카드 안에 날짜(굵게) · 장소(입력칸) · 팀원 줄 */}
      <Card className="confirm-info">
        <div className="confirm-info__row">
          <span className="confirm-info__icon"><Icon name="calendar" size={16} /></span>
          <strong>{m.startsAt ? `${formatMonthDay(m.startsAt)} ${formatTime(m.startsAt)} – ${formatTime(m.endsAt ?? m.startsAt)}` : '시간 미정'}</strong>
        </div>
        <div className="confirm-info__row">
          <span className="confirm-info__icon"><Icon name="pin" size={16} /></span>
          <input
            className="confirm-info__place"
            aria-label="회의 장소"
            value={placeDraft ?? m.location ?? ''}
            placeholder="장소 미정"
            readOnly={!(needsConfirm && iAmOwner)}
            onChange={(e) => setPlaceDraft(e.target.value)}
          />
        </div>
        <div className="confirm-info__row">
          <span className="confirm-info__icon"><Icon name="users" size={16} /></span>
          <span className="grow">{(members.data ?? []).map((x) => x.nickname).join(', ')}</span>
          {late?.lateJoinAt && <span className="confirm-info__late">{nameOf(members.data, late.lateMemberId)} {formatTime(late.lateJoinAt)} 합류</span>}
        </div>
      </Card>
      {confirmError && <Notice title="확정하지 못했어요">{confirmError}</Notice>}
      <Card className="agenda-card" title="안건 초안" aside={<span className="muted small">에이전트가 미리 정리했어요</span>}>
        <ol className="agenda">
          {m.agendaItems.map((a, i) => (
            <li key={a.id}>
              <span className="agenda__num">{i + 1}</span>
              <span className="grow stack" style={{ gap: 0 }}>
                <strong className="small">{a.text}</strong>
                <span className={`agenda__src agenda__src--${a.sourceKind}`}>{extras.agendaSourceLabel(a.sourceKind)}</span>
              </span>
            </li>
          ))}
        </ol>
        {agendaError && <Notice title="안건을 저장하지 못했어요">{agendaError}</Notice>}
        {!iAmOwner ? null : adding ? (
          <div className="row">
            <input className="field" autoFocus value={text} placeholder="안건을 적어 주세요" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addItem()} />
            <Button small onClick={addItem} disabled={update.isPending}>추가</Button>
          </div>
        ) : (
          <button type="button" className="link-btn" onClick={() => setAdding(true)}>+ 안건 추가</button>
        )}
      </Card>
    </Screen>
  );
}

// ── 5-1 ───────────────────────────────────────────────
export function MeetingStart({ roomId, meetingId }: { roomId: string; meetingId: string }) {
  const meeting = useMeeting(roomId, meetingId);
  const parts = useParticipants(roomId, meetingId);
  const members = useMembers(roomId);
  const consent = useConsent(roomId, meetingId);
  const checkIn = useCheckIn(roomId, meetingId);
  const cands = useCandidates(meetingId);
  if (!meeting.data || !parts.data) return <Screen title="회의 시작 전" back={`/rooms/${roomId}`}><Loading /></Screen>;
  const m = meeting.data;
  const list = parts.data;
  const agreed = list.filter((p) => p.recordingConsented).length;
  const allAgreed = agreed === list.length;
  const lateCand = cands.data?.find((c) => c.startsAt === m.startsAt && c.relaxation === 'LATE_JOIN');
  // 회의 정리 시작(A048)은 회의가 SCHEDULED일 때만 받아요(아니면 409 INVALID_STATE). 투표 중·정리 중·끝난 회의는 막고 이유를 안내해요.
  const canUpload = m.status === 'SCHEDULED';
  const blockedReason: Record<string, string> = {
    DRAFT: '회의 시간이 아직 정해지지 않았어요.',
    VOTING: '회의 시간이 아직 확정되지 않았어요. 방장이 확정하면 올릴 수 있어요.',
    PROCESSING: '이 회의는 지금 정리 중이에요. 끝나면 회의록에서 확인할 수 있어요.',
    COMPLETED: '이 회의는 이미 회의록이 만들어졌어요.',
    CANCELLED: '취소된 회의라 녹음을 올릴 수 없어요.',
  };
  // 시안은 "오늘 15:00"이지만 회의가 오늘이 아닐 수 있어서, 회의 날짜가 오늘일 때만 "오늘"이라고 쓰고 아니면 날짜(요일)를 써요.
  const dayLabel = m.startsAt ? (toDateInput(m.startsAt) === today() ? '오늘' : formatDayWithWeekday(m.startsAt)) : '';
  return (
    <Screen
      title="회의 시작 전"
      back={`/rooms/${roomId}`}
      footer={
        <div className="meet-footer">
          {/* 서버(A048)가 참석 예정자 전원의 녹음 동의가 없으면 회의 정리를 거절해요(기획서: 전원 동의가 있어야 시작).
              동의가 모이기 전에 올리면 큰 파일을 올린 뒤에야 실패하므로, 실제 서버에서는 전원 동의 전에 막아요. */}
          <Button icon="upload" disabled={!canUpload || (!USE_MOCK && !allAgreed)} onClick={() => navigate(`/rooms/${roomId}/meetings/${meetingId}/upload`)}>녹음 파일 올리기</Button>
          {/* 시안: 연보라 채움 + 보라 글씨. 전원 동의 전에는 누를 수 없지만 모양은 그대로 둬요(meeting.css) */}
          {/* 앱 안 녹음(5-3)은 이번 범위 밖이라 화면을 옮기지 않고 안내만 보여줘요. */}
          <Button variant="secondary" disabled={!allAgreed} onClick={comingSoon}>앱으로 직접 녹음하기 (선택)</Button>
        </div>
      }
    >
      {/* 시안 5-1: 연하늘 카드. 위에 작은 회의 이름, 아래에 굵은 일시·장소 */}
      <div className="meet-info">
        <span className="meet-info__label">{m.startsAt ? `${formatShortDay(m.startsAt)} 정기 회의` : '회의'}</span>
        <strong className="meet-info__main">{dayLabel} {m.startsAt ? formatTime(m.startsAt) : ''} · {m.location ?? '장소 미정'}</strong>
      </div>
      {!canUpload && <Notice tone="info" title="지금은 녹음을 올릴 수 없어요">{blockedReason[m.status] ?? '회의가 확정된 뒤에 올릴 수 있어요.'}</Notice>}
      {/* 동의 현황은 칩이 아니라 작은 회색 글씨(시안) */}
      <Card className="meet-attend" title="참석 체크와 녹음 동의" aside={<span className="meet-attend__count">{agreed} / {list.length} 동의</span>}>
        <ul className="meet-attend__list">
          {list.map((p) => {
            const name = nameOf(members.data, p.memberId);
            const me = p.memberId === myMemberId(roomId);
            const lateAt = lateCand?.lateMemberId === p.memberId ? lateCand.lateJoinAt : null;
            return (
              <li key={p.memberId} className="meet-attend__row">
                {/* 도착 체크 표시. 본인이 아직 도착 전이면 눌러서 체크해요(기존 '도착 체크' 동작과 같은 요청) */}
                {me && !p.arrivedAt ? (
                  <button type="button" className="meet-check" aria-label="도착 체크" onClick={() => checkIn.mutate()} disabled={checkIn.isPending} />
                ) : (
                  <span className={`meet-check${p.arrivedAt ? ' meet-check--on' : ''}`} role="img" aria-label={p.arrivedAt ? '도착함' : '도착 전'}>{p.arrivedAt && <Icon name="check" size={14} strokeWidth={3} />}</span>
                )}
                <Avatar name={name} size={40} tone={avatarTone(p.memberId)} />
                <span className="grow stack meet-attend__who">
                  <strong className="meet-attend__name">{extras.fullName(p.memberId, name)}</strong>
                  <span className="meet-attend__sub">
                    {p.arrivedAt ? `${formatTime(p.arrivedAt)} 도착 · 체크 완료` : lateAt ? `${formatTime(lateAt)} 합류 예정 · 도착 시 체크` : '도착 전'}
                  </span>
                </span>
                {/* 도착 체크와 녹음 동의는 BE(A045·A046)에서 서로 독립이에요. 한쪽을 했다고 다른 쪽 버튼을 숨기지 않고,
                    내 줄에서는 아직 안 한 것마다 버튼을 보여 줘요(도착 전에도 동의할 수 있어요). */}
                <span className="meet-attend__actions">
                  {me && !p.arrivedAt && <Button small onClick={() => checkIn.mutate()} disabled={checkIn.isPending}>도착 체크</Button>}
                  {me && !p.recordingConsented ? (
                    <Button small onClick={() => consent.mutate()} disabled={consent.isPending}>녹음 동의</Button>
                  ) : (
                    <Chip tone={p.recordingConsented ? 'ok' : 'warn'}>{p.recordingConsented ? '동의함' : '대기 중'}</Chip>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="meet-hint">체크한 시각이 도착 시각으로 기록돼요. 전원 동의 전에는 녹음을 시작할 수 없어요.</p>
      </Card>
      <Card className="meet-agenda" title="오늘 안건">
        <ol className="meet-agenda__list">
          {m.agendaItems.map((a, i) => <li key={a.id}>{i + 1}. {a.text.replace(/ \(.*\)$/, '').replace(/ 정하기$/, '')}</li>)}
        </ol>
      </Card>
      {/* 시안: 박스 없이 작은 잠금 아이콘 + 11px 회색 문구 */}
      <p className="meet-lock"><Icon name="lock" size={13} /><span>녹음은 회의록을 만든 뒤 30일 동안만 보관하고 이 방 팀원만 들을 수 있어요. 따로 녹음할 때도 동의는 여기서 받아요.</span></p>
    </Screen>
  );
}

// ── 5-2 ───────────────────────────────────────────────
export function RecordingUpload({ roomId, meetingId }: { roomId: string; meetingId: string }) {
  const meeting = useMeeting(roomId, meetingId);
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  // 시연(목) 모드에서는 시안처럼 이미 고른 파일 카드를 보여 줘요. X로 지우면 사라져요.
  const [demoGone, setDemoGone] = useState(false);
  const demo = USE_MOCK && !file && !demoGone;
  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/\.(m4a|mp3|wav)$/i.test(f.name)) return setError('m4a, mp3, wav 파일만 올릴 수 있어요.');
    setError(null);
    setFile(f);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      if (audio.duration > 2 * 3600) setError('2시간이 넘는 녹음은 올릴 수 없어요.');
      setDuration(`${Math.floor(audio.duration / 60)}분 ${Math.round(audio.duration % 60)}초`);
    };
    audio.src = URL.createObjectURL(f);
  };
  const go = () => {
    if (file) pendingRecording.file = file;
    navigate(`/rooms/${roomId}/meetings/${meetingId}/processing`);
  };
  const m = meeting.data;
  return (
    <Screen title="녹음 파일 올리기" back={`/rooms/${roomId}/meetings/${meetingId}/start`} footer={<Button onClick={go} disabled={(!file && !demo) || Boolean(error)}>회의록 만들기</Button>}>
      {/* 시안 5-2: 연하늘 카드. 위에 작은 질문, 아래에 굵은 회의 이름 */}
      <div className="meet-info">
        <span className="meet-info__label">어느 회의의 녹음인가요?</span>
        <strong className="meet-info__main">{m?.startsAt ? `${formatDayWithWeekday(m.startsAt)} ${formatTime(m.startsAt)} 정기 회의` : '회의'}</strong>
      </div>
      <p className="meet-desc">휴대폰 녹음 앱이나 Zoom 녹음처럼 따로 녹음한 파일을 올려도 돼요. 올리면 받아쓰고 화자를 구분해 회의록을 만들어요.</p>
      <button type="button" className="dropzone upload-drop" onClick={() => ref.current?.click()}>
        <Icon name="upload" size={24} />
        <strong>파일 고르기</strong>
        <span className="upload-drop__sub">m4a · mp3 · wav · 최대 2시간</span>
      </button>
      <input ref={ref} type="file" hidden accept=".m4a,.mp3,.wav,audio/*" onChange={(e) => pick(e.target.files?.[0])} />
      {(file || demo) && (
        <Card className="upload-file">
          <div className="upload-file__row">
            <span className="upload-file__icon"><Icon name="mic" size={20} /></span>
            <span className="grow stack upload-file__text">
              <strong className="upload-file__name">{file?.name ?? '회의_1125.m4a'}</strong>
              <span className="upload-file__meta">{file ? `${duration}${duration ? ' · ' : ''}${Math.round(file.size / 1024 / 1024)}MB` : '52분 10초 · 48MB'}</span>
            </span>
            {/* 고른 파일 빼기. 실제 올리기는 다음 화면(5-4)에서 시작해요 */}
            <button type="button" className="upload-file__remove" aria-label="파일 빼기" onClick={() => { setFile(null); setDuration(''); setError(null); setDemoGone(true); if (ref.current) ref.current.value = ''; }}><Icon name="x" size={18} /></button>
          </div>
          {/* 시연 화면에만 시안의 진행 막대를 보여요. 실제 업로드 진행률은 5-4에서 보여 줘요 */}
          {demo && (
            <>
              <Progress value={64} label="올리는 진행률" />
              <span className="upload-file__pct">올리는 중 64%</span>
            </>
          )}
        </Card>
      )}
      {error && <Notice title="이 파일은 쓸 수 없어요">{error}</Notice>}
    </Screen>
  );
}
/** 5-2/5-3에서 고른 녹음 파일을 5-4로 넘겨요 (새로고침하면 사라지는 메모리 값) */
export const pendingRecording: { file: File | null } = { file: null };

// ── 5-3 ───────────────────────────────────────────────
export function MeetingRecord({ roomId, meetingId }: { roomId: string; meetingId: string }) {
  const meeting = useMeeting(roomId, meetingId);
  const parts = useParticipants(roomId, meetingId);
  const [sec, setSec] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    (async () => {
      try {
        if (!USE_MOCK) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const rec = new MediaRecorder(stream);
          rec.ondataavailable = (e) => chunks.current.push(e.data);
          rec.start(1000);
          recRef.current = rec;
        }
        timer = window.setInterval(() => setSec((s) => s + 1), 1000);
      } catch {
        setError('마이크를 쓸 수 없어요. 따로 녹음한 파일을 올려 주세요.');
      }
    })();
    return () => {
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  const finish = () => {
    const rec = recRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.onstop = () => {
        pendingRecording.file = new File(chunks.current, `회의_${meetingId}.webm`, { type: rec.mimeType });
        navigate(`/rooms/${roomId}/meetings/${meetingId}/processing`);
      };
      rec.stop();
    } else navigate(`/rooms/${roomId}/meetings/${meetingId}/processing`);
  };
  const m = meeting.data;
  const shown = USE_MOCK ? sec + 23 * 60 + 14 : sec;
  const mm = String(Math.floor(shown / 60)).padStart(2, '0');
  const ss = String(shown % 60).padStart(2, '0');
  return (
    <Screen title={m?.startsAt ? `${formatShortDay(m.startsAt)} 정기 회의` : '회의 녹음'} back={`/rooms/${roomId}/meetings/${meetingId}/start`} footer={<Button variant="danger" icon="stop" onClick={finish}>회의 끝내고 올리기</Button>}>
      <p className="muted small center" style={{ marginTop: -8 }}>참석 {parts.data?.length ?? 0}명 · 동의 완료</p>
      <div className="rec">
        <Chip tone="danger"><span className="rec__dot" />녹음 중</Chip>
        <strong className="rec__time num">{mm}:{ss}</strong>
        <div className="rec__wave" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <span key={i} style={{ height: 8 + ((i * 37 + sec * 13) % 30) }} />)}</div>
        <p className="muted small center">폰을 테이블 가운데 두면 모두의 목소리가 잘 담겨요. 화면을 꺼도 녹음은 계속돼요.</p>
      </div>
      {error && <Notice title="녹음할 수 없어요">{error}</Notice>}
      <Card title="오늘 안건" desc="끝낸 안건을 눌러 체크해요">
        <ul className="list">
          {m?.agendaItems.map((a) => {
            const on = done.includes(a.id);
            return (
              <li key={a.id}>
                <button type="button" className={`check-item${on ? ' check-item--on' : ''}`} aria-pressed={on} onClick={() => setDone(on ? done.filter((x) => x !== a.id) : [...done, a.id])}>
                  <span className="check-box" aria-hidden="true">{on && <Icon name="check" size={12} />}</span>
                  <span>{a.text.replace(/ \(.*\)$/, '').replace(/ 정하기$/, '')}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    </Screen>
  );
}

// ── 5-4 ───────────────────────────────────────────────
export function MeetingProcessing({ roomId, meetingId }: { roomId: string; meetingId: string }) {
  const [stage, setStage] = useState(0);
  const [pct, setPct] = useState(0);
  // 오류는 문구가 아니라 오류 자체를 들고 있어요. 파일을 잃은 경우(5-1로 돌아가기)와 job 실패(다시 시도)를 구분해야 해서예요.
  const [error, setError] = useState<unknown>(null);
  // 다시 시도할 때마다 올리면 효과가 다시 돌아 정리를 처음부터 시작해요(이미 올린 파일은 hooks가 기억해서 다시 올리지 않아요).
  const [attempt, setAttempt] = useState(0);
  const minutes = useMinutes(roomId, meetingId);
  useEffect(() => {
    let off = false;
    setError(null);
    processRecording(roomId, meetingId, pendingRecording.file, (s, p) => !off && (setStage(s), setPct(p)))
      .then(() => !off && navigate(`/rooms/${roomId}/meetings/${meetingId}/minutes`, { replace: true }))
      .catch((e) => !off && setError(e));
    return () => { off = true; };
  }, [roomId, meetingId, attempt]);
  const mn = minutes.data;
  const decided = mn?.decisions.filter((d) => d.status === 'DECIDED').length ?? 0;
  const deferred = mn?.decisions.filter((d) => d.status === 'DEFERRED').length ?? 0;
  const steps = [
    { label: '녹음 올리기', sub: '52분 · 48MB' },
    { label: '받아쓰고 화자 구분', sub: '발언 214개 · 화자 3명' },
    { label: '결정·할 일 정리', sub: '' },
    { label: '할 일 배분안 만들기', sub: '' },
  ];
  return (
    <Screen title="" back={`/rooms/${roomId}`} footer={<Button variant="secondary" onClick={() => navigate(`/rooms/${roomId}`)}>기다리지 않고 방 홈으로</Button>}>
      <div className="reading">
        {/* 시안 5-4: 굵은 보라 테두리 원 안에 문서 아이콘 */}
        <span className="proc-ring" aria-hidden="true"><Icon name="doc" size={34} /></span>
        <h2 className="reading__title">회의를 정리하고 있어요</h2>
        <p className="muted center">끝나면 팀원 모두에게 회의록과 할 일 배분안을 보내드려요.</p>
      </div>
      {error != null && (
        <>
          <Notice title="회의록을 만들지 못했어요">{recordingErrorMessage(error)}</Notice>
          {/* 새로고침으로 올린 파일을 잃었으면 여기서는 이을 수 없어요(BE가 진행 중 job을 알려 주지 않아요). 5-1에서 다시 올려요. */}
          {error instanceof ApiError && error.code === 'RECORDING_FILE_LOST' ? (
            <Button onClick={() => navigate(`/rooms/${roomId}/meetings/${meetingId}/start`, { replace: true })}>회의 시작 화면으로</Button>
          ) : (
            <div className="row">
              <Button onClick={() => { setStage(0); setPct(0); setAttempt((n) => n + 1); }}>다시 시도</Button>
              <Button variant="secondary" onClick={() => navigate(`/rooms/${roomId}/meetings/${meetingId}/start`)}>회의 시작 화면으로</Button>
            </div>
          )}
        </>
      )}
      <div className="stats stats--cards">
        <div className="card stat--purple"><strong className="num">{stage >= 2 ? decided : '–'}</strong><span>결정</span></div>
        <div className="card stat--orange"><strong className="num">{stage >= 2 ? deferred : '–'}</strong><span>보류</span></div>
        <div className="card stat--green"><strong className="num">{stage >= 2 ? mn?.taskCandidates.length ?? 0 : '–'}</strong><span>할 일</span></div>
        <div className="card stat--blue"><strong className="num">{USE_MOCK ? 52 : '–'}</strong><span>분 녹음</span></div>
      </div>
      <Card className="proc-steps">
        <ol className="progress-steps">
          {steps.map((s, i) => (
            <li key={s.label} className={`progress-steps__item progress-steps__item--${i < stage ? 'done' : i === stage ? 'now' : 'todo'}`}>
              <span className="progress-steps__dot" aria-hidden="true">{i < stage ? <Icon name="check" size={12} /> : null}</span>
              <span className="grow">{s.label}</span>
              {/* 시안: 끝난 단계는 오른쪽에 결과(예: 52분 · 48MB), 진행 중 단계는 '진행 중' */}
              <span className="proc-steps__right">{i < stage ? (USE_MOCK && s.sub ? s.sub : '완료') : i === stage ? '진행 중' : ''}</span>
            </li>
          ))}
        </ol>
        <Progress value={(stage * 100 + pct) / 4} label="회의 정리 진행률" />
      </Card>
    </Screen>
  );
}

// ── 5-5 ───────────────────────────────────────────────
export function Minutes({ roomId, meetingId }: { roomId: string; meetingId: string }) {
  const meeting = useMeeting(roomId, meetingId);
  const minutes = useMinutes(roomId, meetingId);
  const members = useMembers(roomId);
  const devil = useDevilCards(roomId, meetingId);
  const mapSpeaker = useMapSpeaker(roomId, meetingId);
  const confirm = useConfirmMinutes(roomId, meetingId);
  const [speakerSheet, setSpeakerSheet] = useState<T.Speaker | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (minutes.isError) return <Screen title="회의록" back={`/rooms/${roomId}`} nav={{ roomId, active: 'minutes' }}><ErrorBox message={errorMessage(minutes.error)} onRetry={() => minutes.refetch()} /></Screen>;
  if (!minutes.data || !meeting.data) return <Screen title="회의록" back={`/rooms/${roomId}`} nav={{ roomId, active: 'minutes' }}><Loading /></Screen>;
  const mn = minutes.data;
  const m = meeting.data;
  const decided = mn.decisions.filter((d) => d.status === 'DECIDED');
  const deferred = mn.decisions.filter((d) => d.status === 'DEFERRED');
  const open = (devil.data ?? []).filter((c) => c.status === 'OPEN');
  const unmapped = mn.speakers.some((s) => !s.memberId);
  // A051 회의록 확정은 방장만 가능해요(BE MinutesConfirmService: 방장이 아니면 403).
  // 방장이 아닌 사람은 회의록이 아직 DRAFT 일 때 확정을 누를 수 없으니 안내만 보여요.
  const iAmOwner = (members.data ?? []).some((x) => x.id === myMemberId(roomId) && x.role === 'OWNER');
  const waitingOwner = mn.state === 'DRAFT' && !iAmOwner;
  const next = async () => {
    setError(null);
    try {
      if (mn.state === 'DRAFT') await confirm.mutateAsync({ version: mn.version, acceptedCandidateKeys: mn.taskCandidates.map((c) => c.candidateKey), existingTaskLinks: [] });
      navigate(`/rooms/${roomId}/meetings/${meetingId}/assignments`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <Screen
      /* 시안 5-5: 제목 아래에 작은 글씨로 시간·장소·인원을 같이 보여요 */
      title={
        <span className="mn-title">
          <span>{m.startsAt ? `${formatShortDay(m.startsAt)} 회의록` : '회의록'}</span>
          <small>
            {[
              m.startsAt && `${formatTime(m.startsAt)} – ${USE_MOCK ? '15:52' : formatTime(m.endsAt ?? m.startsAt)}`,
              m.location?.replace('2층 ', ''),
              `${members.data?.length ?? 0}명`,
            ].filter(Boolean).join(' · ')}
          </small>
        </span>
      }
      back={`/rooms/${roomId}`}
      footer={
        waitingOwner ? (
          <Button disabled>방장이 회의록을 확정하면 볼 수 있어요</Button>
        ) : (
          <Button onClick={next} disabled={confirm.isPending}>할 일 배분안 보기</Button>
        )
      }
      nav={{ roomId, active: 'minutes' }}
    >
      {error && <Notice title="회의록을 확정하지 못했어요">{error}</Notice>}

      {mn.summary && (
        <Card className="mn-card" title="요약">
          <p style={{ margin: 0 }}>{mn.summary}</p>
        </Card>
      )}

      {/* 결정 사항: 보라 체크 사각형 + 결정 문장, 이전 결정을 바꾼 경우 아래에 주황 작은 글씨 */}
      <Card className="mn-card" title={<>결정 사항 <span className="num">{decided.length}</span></>}>
        <ul className="mn-decisions">
          {decided.map((d) => (
            <li key={d.id}>
              <span className="mn-check" aria-hidden="true"><Icon name="check" size={12} strokeWidth={3} /></span>
              <span className="grow stack mn-decisions__text">
                <span>{d.text}</span>
                {d.conflictsWithId && <span className="mn-conflict">{extras.conflictNote(d.conflictsWithId)}</span>}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {deferred.length > 0 && (
        <Card className="mn-card" title={<>보류 <span className="num">{deferred.length}</span></>}>
          <ul className="mn-deferred">
            {deferred.map((d) => (
              <li key={d.id}>
                <span>{d.text}</span>
                <Chip tone="warn">다음 안건</Chip>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* 시안 순서: 결정 → 보류 → 악마의 변호인 → 할 일 → 화자 확인 */}
      {open.map((c) => (
        <Card key={c.id} className="card--devil mn-devil">
          <div className="mn-devil__head">
            <Chip tone="warn"><Icon name="flag" size={11} />악마의 변호인</Chip>
            <span>빠르게 정해진 결정 · 회의당 최대 2개</span>
          </div>
          <p className="mn-devil__q"><strong>“{mn.decisions.find((d) => d.id === c.decisionId)?.text}”</strong>에 질문</p>
          <p className="mn-devil__body">{c.question}</p>
          <p className="mn-devil__note">결정을 뒤집지 않고 질문만 던져요.</p>
          {/* 악마의 변호인(A054~A055)은 백엔드에 없어서 두 버튼 모두 안내만 보여줘요. */}
          <div className="mn-devil__actions">
            <Button variant="secondary" small onClick={comingSoon}>괜찮아요, 그대로 가요</Button>
            <Button small onClick={comingSoon}>다음 회의 안건으로</Button>
          </div>
        </Card>
      ))}

      <Card className="mn-card" title={<>할 일 <span className="num">{mn.taskCandidates.length}</span></>}>
        <ul className="mn-tasks">
          {mn.taskCandidates.map((c) => (
            <li key={c.candidateKey}>
              <span className="mn-tasks__title">{c.title}</span>
              <Chip tone={c.volunteerMemberId ? 'primary' : 'warn'}>
                {c.volunteerMemberId ? `${nameOf(members.data, c.volunteerMemberId)}${c.volunteerMemberId === myMemberId(roomId) ? ' 자원' : ''}` : '담당자 없음'}
              </Chip>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mn-card" title="누가 말했나요?" aside={<span>한 번만 확인하면 돼요</span>}>
        <div className="mn-speakers">
          {mn.speakers.map((s) => (
            <button key={s.id} type="button" className={`mn-speaker${s.memberId ? '' : ' mn-speaker--empty'}`} onClick={() => setSpeakerSheet(s)}>
              {s.speakerKey} → {s.memberId ? nameOf(members.data, s.memberId) : '?'}
            </button>
          ))}
        </div>
        <p className="mn-hint">
          에이전트가 발언 내용(“내가 API 명세 쓸게”, 이름 부르기)과 참석자로 추측해 채워둬요. 확신이 없으면 ?로 남기니 눌러서 정해주세요. 정하면 할 일 담당자에도 반영돼요.
        </p>
        {unmapped && <span className="sr-only">정하지 않은 화자가 있어요</span>}
      </Card>

      <button type="button" className="card card--flat row transcript-open" onClick={() => setTranscriptOpen(true)}>
        <span className="icon-circle"><Icon name="doc" size={16} /></span>
        <span className="grow">
          <strong className="small">발언 기록 전체 보기</strong>
          <span className="muted small" style={{ display: 'block' }}>누가 무엇을 말했는지 시간순으로 볼 수 있어요</span>
        </span>
        <Icon name="chevron-right" size={16} />
      </button>

      <Sheet open={transcriptOpen} onClose={() => setTranscriptOpen(false)} title="발언 기록">
        <Transcript roomId={roomId} meetingId={meetingId} speakers={mn.speakers} members={members.data} enabled={transcriptOpen} />
      </Sheet>

      <Sheet open={speakerSheet !== null} onClose={() => setSpeakerSheet(null)} title={`${speakerSheet?.speakerKey ?? ''}는 누구인가요?`}>
        <ul className="list">
          {(members.data ?? []).map((mem) => (
            <li key={mem.id}>
              <button
                type="button"
                className={`card option${speakerSheet?.memberId === mem.id ? ' option--on' : ''}`}
                onClick={async () => {
                  if (speakerSheet) await mapSpeaker.mutateAsync({ speakerId: speakerSheet.id, memberId: mem.id });
                  setSpeakerSheet(null);
                }}
              >
                <Avatar name={mem.nickname} size={30} tone={avatarTone(mem.id)} />
                <span className="grow">{extras.fullName(mem.id, mem.nickname)}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="link-btn" onClick={async () => (speakerSheet && (await mapSpeaker.mutateAsync({ speakerId: speakerSheet.id, memberId: null })), setSpeakerSheet(null))}>모르겠어요 (?로 두기)</button>
          </li>
        </ul>
      </Sheet>
    </Screen>
  );
}

/** 5-5 발언별 전체 기록 (PRD F-08, A052) */
function Transcript({ roomId, meetingId, speakers, members, enabled }: { roomId: string; meetingId: string; speakers: T.Speaker[]; members: T.Member[] | undefined; enabled: boolean }) {
  const pages = useUtterances(roomId, meetingId, enabled);
  if (pages.isError) return <ErrorBox message={errorMessage(pages.error)} onRetry={() => pages.refetch()} />;
  if (!pages.data) return <Loading />;
  const items = pages.data.pages.flatMap((p) => p.items);
  const who = (speakerId: string) => {
    const sp = speakers.find((x) => x.id === speakerId);
    if (!sp) return '알 수 없음';
    return sp.memberId ? nameOf(members, sp.memberId) : sp.speakerKey;
  };
  const clock = (ms: number) => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
  if (items.length === 0) return <p className="muted small">발언 기록이 아직 없어요.</p>;
  return (
    <div className="stack">
      <ul className="list transcript">
        {items.map((u) => (
          <li key={u.id} className="transcript__item">
            <span className="transcript__meta"><strong className="small">{who(u.speakerId)}</strong><span className="muted small num">{clock(u.startMs)}</span></span>
            <p className="transcript__text">{u.text}</p>
          </li>
        ))}
      </ul>
      {pages.hasNextPage && (
        <Button variant="secondary" small onClick={() => pages.fetchNextPage()} disabled={pages.isFetchingNextPage}>더 불러오기</Button>
      )}
    </div>
  );
}
