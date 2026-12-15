// 4-1 공통 빈 시간·회의 길이, 4-2 회의 후보 투표, 4-3 회의 확정·안건
// 5-1 회의 준비·동의·출석, 5-2 녹음 파일 올리기, 5-3 회의 녹음, 5-4 회의 정리 중, 5-5 회의록
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { AgentBubble, Avatar, Button, Card, Chip, ErrorBox, Field, Loading, Notice, Progress, Screen, Segmented, Sheet } from '../components/ui';
import { api } from '../api/endpoints';
<<<<<<< HEAD
import { ApiError, USE_MOCK, errorMessage } from '../api/client';
=======
import { API_BASE_URL, USE_MOCK, errorMessage } from '../api/client';
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
import type * as T from '../api/types';
import {
  extras,
  myMemberId,
  processRecording,
  useCandidates,
<<<<<<< HEAD
  useConfirmMeeting,
  useResolveVote,
  rememberMeetingVote,
=======
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
  useRespondDevil,
  useUpdateAgenda,
  useUtterances,
<<<<<<< HEAD
  isMock,
=======
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
} from '../data/hooks';
import { addDays, formatDayWithWeekday, formatMonthDay, formatMonthDayPlain, formatShortDay, formatTime, fromDateInput, meetingWeekStart } from '../lib/date';
import { navigate } from '../router';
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
<<<<<<< HEAD
        if (cands.length === 0) throw new Error('이 주에는 모두 비는 시간이 없어요. 다른 주나 더 짧은 시간으로 찾아 주세요.');
        // 투표 마감은 후보가 가장 먼저 만료되는 시각보다 늦으면 안 돼요(백엔드 A041 규칙).
        const earliest = cands.map((c) => c.expiresAt).filter(Boolean).sort()[0];
        const dayLater = new Date(Date.now() + 86400000).toISOString();
        const closesAt = earliest && earliest < dayLater ? earliest : dayLater;
        const vote = await api.createTimeVote(roomId, m.id, { candidateIds: cands.map((c) => c.id), closesAt });
        rememberMeetingVote(m.id, cands, vote.id);
=======
        await api.createTimeVote(roomId, m.id, { candidateIds: cands.map((c) => c.id), closesAt: cands[0]?.expiresAt ?? new Date(Date.now() + 86400000).toISOString() });
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
        navigate(`/rooms/${roomId}/meetings/${m.id}/vote`);
        return;
      }
      navigate(`/rooms/${roomId}/meetings/m1/vote`);
    } catch (e) {
<<<<<<< HEAD
      setError(e instanceof Error && !(e instanceof ApiError) ? e.message : errorMessage(e));
=======
      setError(errorMessage(e));
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      setBusy(false);
    }
  };
  return (
    <Screen title="회의 시간 찾기" back={`/rooms/${roomId}`} footer={<Button onClick={find} disabled={busy}>후보 시간 찾기</Button>}>
      <div className="row row--between">
        <strong>{formatMonthDayPlain(monday)} – {formatMonthDayPlain(friday)}</strong>
        <span className="row" style={{ gap: 4 }}>
          <button type="button" className="icon-btn" aria-label="지난주" disabled={week === 0} onClick={() => setWeek((w) => Math.max(0, w - 1))}><Icon name="chevron-left" size={16} /></button>
          <button type="button" className="icon-btn" aria-label="다음 주" onClick={() => setWeek((w) => w + 1)}><Icon name="chevron-right" size={16} /></button>
        </span>
      </div>
      <Card>
        {busySlots.isError ? <ErrorBox message={errorMessage(busySlots.error)} onRetry={() => busySlots.refetch()} /> : <FreeHeat grid={liveGrid} total={USE_MOCK ? 3 : memberIds.length || 3} />}
        <div className="heat-legend">
          <span><i className="heat__cell heat__cell--all" />{USE_MOCK ? 3 : memberIds.length || 3}명 모두</span>
          <span><i className="heat__cell heat__cell--two" />2명</span>
          <span><i className="heat__cell heat__cell--one" />1명</span>
        </div>
      </Card>
      <Field label="회의 길이">
        <Segmented label="회의 길이" options={[{ value: '30', label: '30분' }, { value: '60', label: '1시간' }, { value: '90', label: '1시간 30분' }]} value={duration} onChange={setDuration} />
      </Field>
      <Card className="card--flat row">
        <span className="icon-circle"><Icon name="clock" size={16} /></span>
        <span className="grow">
          <strong className="small">대면 회의 · 선호 시간대</strong>
          <span className="muted small" style={{ display: 'block' }}>평일 {DAY_START} – {DAY_END}</span>
        </span>
      </Card>
      {error && <Notice title="후보를 찾지 못했어요">{error}</Notice>}
    </Screen>
  );
}

// ── 4-2 ───────────────────────────────────────────────
export function MeetingVote({ roomId, meetingId }: { roomId: string; meetingId: string }) {
<<<<<<< HEAD
  const vote = useMeetingVote(roomId, meetingId);
  const cands = useCandidates(meetingId);
  const members = useMembers(roomId);
  const cast = useCastBallot(roomId);
  const resolve = useResolveVote(roomId);
=======
  const vote = useMeetingVote(roomId);
  const cands = useCandidates();
  const members = useMembers(roomId);
  const cast = useCastBallot(roomId);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  const [pick, setPick] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (vote.isError) return <Screen title="회의 시간 투표" back={`/rooms/${roomId}`}><ErrorBox message={errorMessage(vote.error)} onRetry={() => vote.refetch()} /></Screen>;
  if (!vote.data) return <Screen title="회의 시간 투표" back={`/rooms/${roomId}`}><Loading /></Screen>;
  const v = vote.data;
  const selected = pick ?? v.myOptionId ?? v.options[0]?.id;
<<<<<<< HEAD
  const voted = (members.data ?? []).filter((m) => extras.meetingVoters(v.options.map((o) => o.id).join()).length >= 0 && v.options.some((o) => extras.meetingVoters(o.id).includes(m.id)));
  const total = members.data?.length ?? 3;
=======
  // 시연용 데이터는 누가 골랐는지 알고 있고, 실제 API는 표 수(count)만 줘서 합계로 세요.
  const voted = USE_MOCK
    ? (members.data ?? []).filter((m) => v.options.some((o) => extras.meetingVoters(o.id).includes(m.id))).length
    : v.options.reduce((a, o) => a + o.count, 0);
  const total = members.data?.length ?? 0;
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  const label = (c: T.Candidate | undefined) => {
    if (!c) return '';
    if (c.relaxation === 'SHORTEN') return `${Math.round((Date.parse(c.endsAt) - Date.parse(c.startsAt)) / 60000)}분으로 단축`;
    if (c.relaxation === 'LATE_JOIN' && c.lateJoinAt) {
      const n = nameOf(members.data, c.lateMemberId);
      const late = (Date.parse(c.lateJoinAt) - Date.parse(c.startsAt)) / 60000;
<<<<<<< HEAD
      return late >= 30 && c.lateMemberId === myMemberId(roomId) ? `${n}님 ${late}분 늦게 합류` : `${n}님 ${formatTime(c.lateJoinAt)} 합류`;
=======
      return late >= 30 && c.lateMemberId === myMemberId() ? `${n}님 ${late}분 늦게 합류` : `${n}님 ${formatTime(c.lateJoinAt)} 합류`;
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
    }
    return '모두 참석';
  };
  const opt = v.options.find((o) => o.id === selected);
<<<<<<< HEAD
  const isOwner = (members.data ?? []).some((m) => m.id === myMemberId(roomId) && m.role === 'OWNER');
  const needsPick = !isMock && v.status !== 'OPEN' && v.needsOwnerResolution && isOwner;
  const closed = !isMock && v.status !== 'OPEN' && !needsPick;
=======
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  const submit = async () => {
    if (!selected) return;
    setError(null);
    try {
<<<<<<< HEAD
      // 투표가 마감됐고 동률이면 방장이 골라요(A069). 아니면 내 표를 넣어요(A068).
      if (needsPick) await resolve.mutateAsync({ voteId: v.id, optionId: selected });
      else await cast.mutateAsync({ voteId: v.id, optionId: selected });
=======
      await cast.mutateAsync({ voteId: v.id, optionId: selected });
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      navigate(`/rooms/${roomId}/meetings/${meetingId}/confirmed`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
<<<<<<< HEAD
    <Screen title="회의 시간 투표" back={`/rooms/${roomId}/meetings/new`} footer={
      closed ? <Button onClick={() => navigate(`/rooms/${roomId}/meetings/${meetingId}/confirmed`)}>결과 보기</Button>
      : <Button onClick={submit} disabled={!selected || cast.isPending || resolve.isPending}>{needsPick ? '이 시간으로 정하기' : opt ? `${opt.label.split(' · ')[0].split(' ')[0]} ${opt.label.split(' · ')[1]?.split(' ')[0] ?? ''}에 투표하기` : '투표하기'}</Button>
    }>
      {needsPick && <Notice title="표가 같아서 방장이 골라야 해요">한 곳을 골라 정해 주세요.</Notice>}
      {closed && <Notice title="투표가 끝났어요">결과 보기에서 정해진 시간을 확인할 수 있어요.</Notice>}
      <AgentBubble>세 명이 모두 비는 1시간이 이번 주엔 없어요. 조건을 조금씩 풀어서 후보 {v.options.length}개를 찾았어요.</AgentBubble>
      <div className="row row--between small">
        <span className="muted">투표 마감 {formatDayWithWeekday(v.closesAt)} {formatTime(v.closesAt)}</span>
        <strong className="num">{voted.length} / {total}명 투표</strong>
=======
    <Screen title="회의 시간 투표" back={`/rooms/${roomId}/meetings/new`} footer={<Button onClick={submit} disabled={!selected || cast.isPending}>{opt ? `${opt.label.split(' · ')[0].split(' ')[0]} ${opt.label.split(' · ')[1]?.split(' ')[0] ?? ''}에 투표하기` : '투표하기'}</Button>}>
      <AgentBubble>{USE_MOCK ? '세 명이 모두 비는 1시간이 이번 주엔 없어요. 조건을 조금씩 풀어서 ' : ''}후보 {v.options.length}개를 찾았어요.</AgentBubble>
      <div className="row row--between small">
        <span className="muted">투표 마감 {formatDayWithWeekday(v.closesAt)} {formatTime(v.closesAt)}</span>
        <strong className="num">{voted} / {total || '–'}명 투표</strong>
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      </div>
      <ul className="list" role="radiogroup" aria-label="회의 후보">
        {v.options.map((o) => {
          const c = cands.data?.find((x) => x.id === o.id);
          const voters = extras.meetingVoters(o.id);
          const on = o.id === selected;
          return (
            <li key={o.id}>
              <button type="button" role="radio" aria-checked={on} className={`card option${on ? ' option--on' : ''}`} onClick={() => setPick(o.id)}>
                <span className={`radio${on ? ' radio--on' : ''}`} aria-hidden="true" />
                <span className="grow stack" style={{ gap: 4 }}>
                  <strong>{o.label}</strong>
                  {c && <Chip tone={c.relaxation === 'NONE' ? 'ok' : 'warn'}>{label(c)}</Chip>}
                </span>
                <span className="stack" style={{ alignItems: 'flex-end', gap: 4 }}>
                  <span className="avatars">{voters.map((id) => <Avatar key={id} name={nameOf(members.data, id)} size={22} tone={avatarTone(id)} />)}</span>
                  <span className="muted small num">{o.count}표</span>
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
<<<<<<< HEAD
  const cands = useCandidates(meetingId);
  const update = useUpdateAgenda(roomId, meetingId);
  const confirm = useConfirmMeeting(roomId, meetingId);
  const [place, setPlace] = useState('');
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [calError, setCalError] = useState<string | null>(null);
  if (!meeting.data) return <Screen title="" back={`/rooms/${roomId}`}><Loading /></Screen>;
  const m = meeting.data;
  const isOwner = (members.data ?? []).some((x) => x.id === myMemberId(roomId) && x.role === 'OWNER');
  // 백엔드 흐름: VOTING(투표 중) → 마감되면 시간이 채워짐 → 방장이 확정(A042) → SCHEDULED
  const waitingVote = !isMock && m.status === 'VOTING' && !m.startsAt;
  const waitingOwner = !isMock && (m.status === 'VOTING' || m.status === 'DRAFT') && !!m.startsAt;
  const doConfirm = async () => {
    setConfirmError(null);
    try {
      await confirm.mutateAsync({ version: m.version, location: place.trim() || undefined, agendaItems: m.agendaItems.map((a) => a.text) });
    } catch (e) {
      setConfirmError(errorMessage(e));
    }
  };
  if (waitingVote || waitingOwner) {
    return (
      <Screen
        title="회의 시간"
        back={`/rooms/${roomId}`}
        footer={
          waitingOwner && isOwner ? (
            <Button onClick={doConfirm} disabled={confirm.isPending}>이 시간으로 회의 확정하기</Button>
          ) : (
            <Button variant="secondary" onClick={() => navigate(`/rooms/${roomId}`)}>방 홈으로</Button>
          )
        }
      >
        {waitingVote ? (
          <Notice title="투표가 아직 진행 중이에요">마감되면 가장 많이 고른 시간이 정해지고, 이 화면에 바로 나와요.</Notice>
        ) : (
          <>
            <Card className="card--hero">
              <strong className="hero__text">{`${formatMonthDay(m.startsAt!)} ${formatTime(m.startsAt!)} – ${formatTime(m.endsAt ?? m.startsAt!)}`}</strong>
              <span className="row small"><Icon name="users" size={14} />{(members.data ?? []).map((x) => x.nickname).join(', ')}</span>
            </Card>
            {isOwner ? (
              <Card title="장소" desc="비워 두면 장소 미정으로 확정돼요">
                <input className="field" value={place} maxLength={200} placeholder="예: 도서관 3층 스터디룸" onChange={(e) => setPlace(e.target.value)} />
              </Card>
            ) : (
              <Notice title="방장이 확정하면 알려 드려요">투표로 시간이 정해졌고, 방장의 확정을 기다리고 있어요.</Notice>
            )}
            {confirmError && <Notice title="회의를 확정하지 못했어요">{confirmError}</Notice>}
          </>
        )}
      </Screen>
    );
  }
=======
  const cands = useCandidates();
  const update = useUpdateAgenda(roomId, meetingId);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  if (meeting.isError) return <Screen title="" back={`/rooms/${roomId}`}><ErrorBox message={errorMessage(meeting.error)} onRetry={() => meeting.refetch()} /></Screen>;
  if (!meeting.data) return <Screen title="" back={`/rooms/${roomId}`}><Loading /></Screen>;
  const m = meeting.data;
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  const late = cands.data?.find((c) => c.startsAt === m.startsAt && c.relaxation === 'LATE_JOIN');
  const addItem = async () => {
    const t = text.trim();
    if (!t) return setAdding(false);
    await update.mutateAsync({ version: m.version, items: [...m.agendaItems.map(({ id, text }) => ({ id, text })), { text: t }] });
    setText('');
    setAdding(false);
  };
<<<<<<< HEAD
  const calendar = async () => {
    if (USE_MOCK) return;
    setCalError(null);
    try {
      await api.downloadCalendar(roomId, meetingId);
    } catch (e) {
      setCalError(errorMessage(e));
    }
=======
  const calendar = () => {
    if (USE_MOCK) return;
    window.open(API_BASE_URL + api.calendarUrl(roomId, meetingId), '_blank');
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  };
  return (
    <Screen
      bare
      footer={
        <div className="btn-row">
          <Button variant="secondary" icon="calendar" onClick={calendar}>캘린더에 추가</Button>
          <Button onClick={() => navigate(`/rooms/${roomId}`)}>방 홈으로</Button>
        </div>
      }
    >
      <div className="done-hero">
        <span className="done-hero__icon"><Icon name="check" size={28} /></span>
        <h1>회의가 확정됐어요</h1>
        <p className="muted">방의 에이전트 대화창에 공유했어요</p>
      </div>
<<<<<<< HEAD
      {calError && <Notice title="캘린더 파일을 받지 못했어요">{calError}</Notice>}
=======
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      <Card className="card--hero">
        <strong className="hero__text">{m.startsAt ? `${formatMonthDay(m.startsAt)} ${formatTime(m.startsAt)} – ${formatTime(m.endsAt ?? m.startsAt)}` : '시간 미정'}</strong>
        <span className="row small"><Icon name="pin" size={14} />{m.location ?? '장소 미정'}</span>
        <span className="row small"><Icon name="users" size={14} />{(members.data ?? []).map((x) => x.nickname).join(', ')}</span>
        {late?.lateJoinAt && <Chip tone="outline">{nameOf(members.data, late.lateMemberId)} {formatTime(late.lateJoinAt)} 합류</Chip>}
      </Card>
      <Card title="안건 초안" desc="에이전트가 미리 정리했어요">
        <ol className="agenda">
          {m.agendaItems.map((a, i) => (
            <li key={a.id}>
              <span className="agenda__num">{i + 1}</span>
              <span className="grow stack" style={{ gap: 0 }}>
                <strong className="small">{a.text}</strong>
                <span className="muted small">{extras.agendaSourceLabel(a.sourceKind)}</span>
              </span>
            </li>
          ))}
        </ol>
        {adding ? (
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
<<<<<<< HEAD
  const cands = useCandidates(meetingId);
=======
  const cands = useCandidates();
  const startErr = meeting.isError ? meeting : parts.isError ? parts : null;
  if (startErr) return <Screen title="회의 시작 전" back={`/rooms/${roomId}`}><ErrorBox message={errorMessage(startErr.error)} onRetry={() => startErr.refetch()} /></Screen>;
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  if (!meeting.data || !parts.data) return <Screen title="회의 시작 전" back={`/rooms/${roomId}`}><Loading /></Screen>;
  const m = meeting.data;
  const list = parts.data;
  const agreed = list.filter((p) => p.recordingConsented).length;
<<<<<<< HEAD
  const mine = list.find((p) => p.memberId === myMemberId(roomId));
=======
  const mine = list.find((p) => p.memberId === myMemberId());
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  const allAgreed = agreed === list.length;
  const lateCand = cands.data?.find((c) => c.startsAt === m.startsAt && c.relaxation === 'LATE_JOIN');
  return (
    <Screen
      title="회의 시작 전"
      back={`/rooms/${roomId}`}
      footer={
        <div className="stack" style={{ gap: 6 }}>
          <Button icon="upload" onClick={() => navigate(`/rooms/${roomId}/meetings/${meetingId}/upload`)}>녹음 파일 올리기</Button>
          <Button variant="ghost" icon="mic" disabled={!allAgreed} onClick={() => navigate(`/rooms/${roomId}/meetings/${meetingId}/record`)}>앱으로 직접 녹음하기 (선택)</Button>
        </div>
      }
    >
      <Card className="card--hero">
        <strong className="hero__text">{m.startsAt ? `${formatShortDay(m.startsAt)} 정기 회의` : '회의'}</strong>
        <span className="small">오늘 {m.startsAt ? formatTime(m.startsAt) : ''} · {m.location ?? '장소 미정'}</span>
      </Card>
      <Card title="참석 체크와 녹음 동의" aside={<Chip tone={allAgreed ? 'ok' : 'warn'}>{agreed} / {list.length} 동의</Chip>}>
        <ul className="list list--divided">
          {list.map((p) => {
            const name = nameOf(members.data, p.memberId);
<<<<<<< HEAD
            const me = p.memberId === myMemberId(roomId);
=======
            const me = p.memberId === myMemberId();
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
            const lateAt = lateCand?.lateMemberId === p.memberId ? lateCand.lateJoinAt : null;
            return (
              <li key={p.memberId} className="row">
                <Avatar name={name} size={34} tone={avatarTone(p.memberId)} />
                <span className="grow stack" style={{ gap: 0 }}>
                  <strong className="small">{extras.fullName(p.memberId, name)}</strong>
                  <span className="muted small">
                    {p.arrivedAt ? `${formatTime(p.arrivedAt)} 도착 · 체크 완료` : lateAt ? `${formatTime(lateAt)} 합류 예정 · 도착 시 체크` : '도착 전'}
                  </span>
                </span>
                {me && !p.arrivedAt ? (
                  <Button small onClick={() => checkIn.mutate()} disabled={checkIn.isPending}>도착 체크</Button>
                ) : me && !p.recordingConsented ? (
                  <Button small onClick={() => consent.mutate()} disabled={consent.isPending}>녹음 동의</Button>
                ) : (
                  <Chip tone={p.recordingConsented ? 'ok' : 'gray'}>{p.recordingConsented ? '동의함' : '대기 중'}</Chip>
                )}
              </li>
            );
          })}
        </ul>
        <p className="muted small" style={{ marginBottom: 0 }}>체크한 시각이 도착 시각으로 기록돼요. 전원 동의 전에는 녹음을 시작할 수 없어요.</p>
        {mine && !mine.recordingConsented && mine.arrivedAt && null}
      </Card>
      <Card title="오늘 안건">
        <ol className="plain-list">
          {m.agendaItems.map((a, i) => <li key={a.id}>{i + 1}. {a.text.replace(/ \(.*\)$/, '').replace(/ 정하기$/, '')}</li>)}
        </ol>
      </Card>
      <Notice tone="info" icon="lock">녹음은 회의록을 만든 뒤 30일 동안만 보관하고 이 방 팀원만 들을 수 있어요. 따로 녹음할 때도 동의는 여기서 받아요.</Notice>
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
  const demo = USE_MOCK && !file;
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
      <Field label="어느 회의의 녹음인가요?">
        <div className="field field--static">{m?.startsAt ? `${formatDayWithWeekday(m.startsAt)} ${formatTime(m.startsAt)} 정기 회의` : '회의'}</div>
      </Field>
      <p className="muted small">휴대폰 녹음 앱이나 Zoom 녹음처럼 따로 녹음한 파일을 올려도 돼요. 올리면 받아쓰고 화자를 구분해 회의록을 만들어요.</p>
      <button type="button" className="dropzone" onClick={() => ref.current?.click()}>
        <Icon name="upload" size={24} />
        <strong>파일 고르기</strong>
        <span className="muted small">m4a · mp3 · wav · 최대 2시간</span>
      </button>
      <input ref={ref} type="file" hidden accept=".m4a,.mp3,.wav,audio/*" onChange={(e) => pick(e.target.files?.[0])} />
      {(file || demo) && (
        <Card className="card--flat row">
          <span className="icon-circle"><Icon name="mic" size={16} /></span>
          <span className="grow stack" style={{ gap: 2 }}>
            <strong className="small ellipsis">{file?.name ?? '회의_1125.m4a'}</strong>
            <span className="muted small">{file ? `${duration}${duration ? ' · ' : ''}${Math.round(file.size / 1024 / 1024)}MB` : '52분 10초 · 48MB'}</span>
          </span>
          <Chip tone="ok" icon="check">준비됨</Chip>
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
  const [error, setError] = useState<string | null>(null);
  const minutes = useMinutes(roomId, meetingId);
  useEffect(() => {
    let off = false;
    processRecording(roomId, meetingId, pendingRecording.file, (s, p) => !off && (setStage(s), setPct(p)))
      .then(() => !off && navigate(`/rooms/${roomId}/meetings/${meetingId}/minutes`, { replace: true }))
      .catch((e) => !off && setError(errorMessage(e)));
    return () => { off = true; };
  }, [roomId, meetingId]);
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
        <h2 className="reading__title">회의를 정리하고 있어요</h2>
        <p className="muted center">끝나면 팀원 모두에게 회의록과 할 일 배분안을 보내드려요.</p>
      </div>
      {error && <Notice title="회의록을 만들지 못했어요">{error}</Notice>}
      <div className="stats stats--cards">
        <div className="card"><strong className="num">{stage >= 2 ? decided : '–'}</strong><span>결정</span></div>
        <div className="card"><strong className="num">{stage >= 2 ? deferred : '–'}</strong><span>보류</span></div>
        <div className="card"><strong className="num">{stage >= 2 ? mn?.taskCandidates.length ?? 0 : '–'}</strong><span>할 일</span></div>
        <div className="card"><strong className="num">{USE_MOCK ? 52 : '–'}</strong><span>분 녹음</span></div>
      </div>
      <Card>
        <ol className="progress-steps">
          {steps.map((s, i) => (
            <li key={s.label} className={`progress-steps__item progress-steps__item--${i < stage ? 'done' : i === stage ? 'now' : 'todo'}`}>
              <span className="progress-steps__dot" aria-hidden="true">{i < stage ? <Icon name="check" size={12} /> : null}</span>
              <span className="grow stack" style={{ gap: 0 }}>
                <span>{s.label}</span>
                {i < stage && s.sub && USE_MOCK && <span className="muted small">{s.sub}</span>}
              </span>
              <span className="muted small">{i < stage ? '완료' : i === stage ? '진행 중' : ''}</span>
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
  const respond = useRespondDevil(roomId, meetingId);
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
      title={m.startsAt ? `${formatShortDay(m.startsAt)} 회의록` : '회의록'}
      back={`/rooms/${roomId}`}
      footer={<Button onClick={next} disabled={confirm.isPending}>할 일 배분안 보기</Button>}
      nav={{ roomId, active: 'minutes' }}
    >
      <p className="muted small" style={{ marginTop: -8 }}>
        {m.startsAt && `${formatTime(m.startsAt)} – ${USE_MOCK ? '15:52' : formatTime(m.endsAt ?? m.startsAt)}`} · {m.location?.replace('2층 ', '')} · {members.data?.length ?? 0}명
      </p>
      {error && <Notice title="회의록을 확정하지 못했어요">{error}</Notice>}

      {mn.summary && (
        <Card title="요약">
          <p style={{ margin: 0 }}>{mn.summary}</p>
        </Card>
      )}

      <Card title={<>결정 사항 <span className="num muted">{decided.length}</span></>}>
        <ul className="list list--bullets">
          {decided.map((d) => (
            <li key={d.id}>
              <span>{d.text}</span>
              {d.conflictsWithId && <Chip tone="warn" icon="refresh">{extras.conflictNote(d.conflictsWithId)}</Chip>}
            </li>
          ))}
        </ul>
      </Card>

      {deferred.length > 0 && (
        <Card title={<>보류 <span className="num muted">{deferred.length}</span></>}>
          <ul className="list list--bullets">
            {deferred.map((d) => (
              <li key={d.id} className="row row--between">
                <span>{d.text}</span>
                <Chip tone="outline">다음 안건</Chip>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title={<>할 일 <span className="num muted">{mn.taskCandidates.length}</span></>}>
        <ul className="list list--divided">
          {mn.taskCandidates.map((c) => (
            <li key={c.candidateKey} className="row row--between">
              <span className="small strong">{c.title}</span>
              <Chip tone={c.volunteerMemberId ? 'primary' : 'gray'}>
<<<<<<< HEAD
                {c.volunteerMemberId ? `${nameOf(members.data, c.volunteerMemberId)}${c.volunteerMemberId === myMemberId(roomId) ? ' 자원' : ''}` : '담당자 없음'}
=======
                {c.volunteerMemberId ? `${nameOf(members.data, c.volunteerMemberId)}${c.volunteerMemberId === myMemberId() ? ' 자원' : ''}` : '담당자 없음'}
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
              </Chip>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="누가 말했나요?" desc="한 번만 확인하면 돼요">
        <div className="chips">
          {mn.speakers.map((s) => (
            <button key={s.id} type="button" className={`pill${s.memberId ? '' : ' pill--warn'}`} onClick={() => setSpeakerSheet(s)}>
              {s.speakerKey} → {s.memberId ? nameOf(members.data, s.memberId) : '?'}
            </button>
          ))}
        </div>
        <p className="muted small" style={{ marginBottom: 0 }}>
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

      {open.map((c) => (
        <Card key={c.id} className="card--devil" title={<span className="row"><Icon name="flag" size={16} />악마의 변호인</span>} aside={<Chip tone="gray">빠르게 정해진 결정 · 회의당 1개</Chip>}>
          <p className="small strong">“{mn.decisions.find((d) => d.id === c.decisionId)?.text}”에 질문</p>
          <p>{c.question}</p>
          <p className="muted small">결정을 뒤집지 않고 질문만 던져요.</p>
          <div className="btn-row">
            <Button variant="secondary" small onClick={() => respond.mutate({ cardId: c.id, action: 'DISMISS' })}>괜찮아요, 그대로 가요</Button>
            <Button variant="secondary" small onClick={() => respond.mutate({ cardId: c.id, action: 'ADD_TO_AGENDA' })}>다음 회의 안건으로</Button>
          </div>
        </Card>
      ))}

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
