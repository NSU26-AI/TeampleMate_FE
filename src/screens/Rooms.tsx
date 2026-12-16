// 3-1 홈, 3-2 방 만들기, 3-3 팀원 초대, 3-4 초대 링크로 입장, 3-5 방 홈, 3-6 과제 안내문 업로드
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Avatar, Button, Card, Chip, ErrorBox, Field, Loading, Notice, Progress, QrCode, Screen, SectionLabel, Sheet, Toggle, comingSoon } from '../components/ui';
import { api } from '../api/endpoints';
import { ApiError, USE_MOCK, errorMessage } from '../api/client';
import type * as T from '../api/types';
import {
  extras,
  importAssignment,
  myMemberId,
  useCreateRoom,
  useInvite,
  useRenameMyRoomNickname,
  useInvitePreview,
  useJoinRoom,
  useMe,
  useMeetings,
  useMembers,
  isMock,
  useMessages,
  usePlan,
  useReadiness,
  useRoom,
  useRooms,
  useTasks,
  useTimetable,
  useUpdateRoom,
  useScheduleEvents,
} from '../data/hooks';
import { CONTRIBUTION_NOTICE, INVITE_OWNER_ONLY_MESSAGE } from '../lib/messages';
import { NICKNAME_ERROR, checkNickname } from '../lib/nickname';
import { dLabel, formatDayWithWeekday, formatFullDate, formatRange, formatShortDay, formatTime, fromDateInput, today } from '../lib/date';
import { Link, navigate } from '../router';
import { OnbMark, PENDING_INVITE_KEY } from './Onboarding';
import { heatLevel } from '../lib/heat';
import { canCreateReport, recalledReportId } from '../lib/reportMemory';

const memberTone = (id: string): 'primary' | 'ai' | 'gray' => (id === 'm2' ? 'ai' : id === 'm3' ? 'gray' : 'primary');
export const avatarTone = memberTone;

// ── 방 아바타·진행 링 공통 ─────────────────────────────
// 시안의 방 아바타는 이름 첫 글자를 파스텔 4색(분홍·보라·주황·초록)으로 돌려가며 써요.
// 색은 방의 순서(index)로 정해서, 같은 방은 어느 화면에서나 같은 색이에요(CSS .room-avatar--0~3).
// 둥글기는 크기의 28%예요(36px→10, 32px→9, 64px→18).
function RoomAvatar({ name, size, index = 0 }: { name: string; size: number; index?: number }) {
  return (
    <span className={`room-avatar room-avatar--${index % 4}`} style={{ width: size, height: size, borderRadius: Math.round(size * 0.28), fontSize: Math.round(size * 0.4) }} aria-hidden="true">
      {(name.trim() || 'A').slice(0, 1)}
    </span>
  );
}
// 방 행 오른쪽 링 색(시안: 분홍 → 보라 → 주황 순환)
const RING_COLORS = ['#f478b8', '#9260f4', '#ff9142'];

// ── 3-1 ───────────────────────────────────────────────
export function Home() {
  const me = useMe();
  const rooms = useRooms();
  // 첫 로그인 안내: 확정된 시간표가 아직 없는 사용자는 온보딩(프로필 → 시간표 등록)으로 보내요(기획서 1-2 → 2-1).
  // 프로필을 이미 저장했으면 바로 시간표 올리기로, 아니면 닉네임 확인(1-2)부터예요. 시연 모드는 시안 데이터라 건너뛰어요.
  const timetable = useTimetable(!isMock);
  const noTimetable = timetable.error instanceof ApiError && timetable.error.status === 404;
  useEffect(() => {
    if (isMock || !noTimetable || !me.data) return;
    navigate(localStorage.getItem(`tm.profileDone.${me.data.id}`) ? '/timetable/upload' : '/profile', { replace: true });
  }, [noTimetable, me.data]);
  const firstRoom = rooms.data?.[0];
  // 방이 아직 없으면(실제 서버) 할 일·멤버를 부르지 않아요. 없는 방 ID로 부르면 오류가 나요.
  const tasks = useTasks(firstRoom?.id ?? 'r1', !!firstRoom || isMock);
  useMembers(firstRoom?.id ?? 'r1', !!firstRoom || isMock); // 내 멤버 ID를 알아내려고 불러요
  const meId = myMemberId(firstRoom?.id);
  const myToday = (tasks.data ?? []).filter((t) => !!meId && t.assigneeMemberId === meId);
  const doneCount = myToday.filter((t) => t.status === 'DONE').length;
  const todayTotal = Math.min(3, myToday.length);
  const todayDone = Math.min(doneCount, todayTotal);
  const pct = todayTotal ? Math.round((todayDone / todayTotal) * 100) : 0;
  const name = me.data?.nickname ?? '';
  return (
    <Screen bare>
      <OnbMark id="3-1" />
      <div className="home-head">
        <Avatar name={name || '나'} size={46} />
        <div className="grow">
          <span className="muted small">안녕하세요!</span>
          <strong className="home-head__name">{extras.fullName(meId, name.replace(/[^\p{L}\p{N} ]/gu, ''))}</strong>
        </div>
        <button type="button" className="icon-btn" aria-label="프로필 설정" onClick={() => navigate('/profile')}>
          <Icon name="calendar" size={22} />
        </button>
      </div>

      {/* 히어로 카드(시안 1:415): 왼쪽 문구+"할 일 보기", 오른쪽 흰 링 안에 보라 원+오늘 진행 % */}
      <section className="home-hero">
        <div className="home-hero__main">
          <strong className="home-hero__text">
            오늘 할 일 {todayTotal}개 중<br />
            {todayDone}개를 끝냈어요!
          </strong>
          <button type="button" className="home-hero__btn" onClick={() => firstRoom && navigate(`/rooms/${firstRoom.id}/tasks`)}>
            할 일 보기
          </button>
        </div>
        <span className="home-hero__ring" role="img" aria-label={`오늘 할 일 진행률 ${pct}%`}>
          <span className="home-hero__ring-in">{pct}%</span>
        </span>
      </section>

      <SectionLabel aside={<Chip tone="gray">{upcomingMeetings(rooms.data ?? []).length}</Chip>}>다가오는 회의</SectionLabel>
      <div className="h-scroll">
        {/* 시안: 파스텔 배경 카드(파랑 → 주황 순환). 위 줄에 방 이름과 작은 네모, 아래에 일시·장소(굵게), 맨 아래 D-day 글자예요. */}
        {upcomingMeetings(rooms.data ?? []).map((m, i) => (
          <Link key={m.room.id} to={`/rooms/${m.room.id}/meetings/${m.meetingId}/confirmed`} className={`card meeting-mini meeting-mini--${i % 2}`}>
            <span className="meeting-mini__top">
              <span className="meeting-mini__name ellipsis">{m.room.name}</span>
              <span className="meeting-mini__dot" aria-hidden="true" />
            </span>
            <strong className="meeting-mini__when">{m.when}</strong>
            <strong className="meeting-mini__where">{m.where}</strong>
            <span className="meeting-mini__badge">{m.badge}</span>
          </Link>
        ))}
      </div>

      <SectionLabel aside={<Chip tone="gray">{rooms.data?.length ?? 0}</Chip>}>내 팀플 방</SectionLabel>
      {rooms.isError && <ErrorBox message={errorMessage(rooms.error)} onRetry={() => rooms.refetch()} />}
      {!rooms.data && !rooms.isError && <Loading />}
      <ul className="list list--cards">
        {rooms.data?.map((r, i) => {
          const meta = extras.roomMeta(r.id);
          const pctText = Math.round(r.progressPercent);
          return (
            <li key={r.id}>
              <Link to={`/rooms/${r.id}`} className="card room-row">
                <RoomAvatar name={r.name} size={36} index={i} />
                <span className="room-row__text">
                  <strong className="room-row__name ellipsis">{r.name}</strong>
                  <span className="room-row__sub ellipsis">
                    {meta ? `${meta.memberCount}명 · 할 일 ${meta.taskCount}개 · ` : ''}마감 {dLabel(r.deadlineAt)}
                  </span>
                </span>
                {/* 진행률 링: 바깥 44px 색 원(방마다 다른 색) + 안쪽 36px 흰 원에 % */}
                <span className="room-ring" style={{ background: RING_COLORS[i % RING_COLORS.length] }} role="img" aria-label={`${r.name} 진행률 ${pctText}%`}>
                  <span className="room-ring__in">{pctText}%</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {/* 방 만들기: 시안의 오른쪽 아래 둥근 + 버튼. position: fixed지만 화면 틀(430px) 안쪽에 맞춰 둬요(.fab) */}
      <button type="button" className="fab" aria-label="방 만들기" onClick={() => navigate('/rooms/new')}>
        <Icon name="plus" size={26} />
      </button>
    </Screen>
  );
}
function upcomingMeetings(rooms: T.Room[]) {
  // 다가오는 회의 카드: API로는 방마다 회의 목록(A038)을 따로 불러야 해서, 시연용 데이터에서는 시안 값을 써요.
  if (!USE_MOCK) return rooms.filter((r) => r.nextMeetingId).map((r) => ({ room: r, meetingId: r.nextMeetingId!, when: '', where: '', badge: '회의 예정' }));
  return [
    { room: rooms[0], meetingId: 'm1', when: '11/25 (수) 15:00', where: '3공학관 라운지', badge: 'D-3 · 안건 3개' },
    { room: rooms[1], meetingId: 'm1', when: '11/27 (금) 21:00', where: '온라인', badge: 'D-5 · 안건 1개' },
  ].filter((m) => m.room);
}

// ── 3-2 ───────────────────────────────────────────────
export function RoomNew() {
  const create = useCreateRoom();
  const me = useMe();
  // 시연 모드만 예시 값으로 채워요. 실제 서버에서는 이름도 마감일도 비워 두고 사용자가 직접 정해요
  // (사용자가 준 적 없는 날짜를 미리 채워 두면 마감일을 아는 것처럼 보여요).
  const [name, setName] = useState(USE_MOCK ? 'AI 경진대회 팀' : '');
  const [deadline, setDeadline] = useState(USE_MOCK ? '2026-12-17' : '');
  const [error, setError] = useState<string | null>(null);
  const valid = name.trim().length > 0 && name.trim().length <= 30 && deadline >= today();
  const submit = async () => {
    setError(null);
    try {
      const nick = me.data?.nickname ?? '';
      const room = await create.mutateAsync({
        name: name.trim(),
        deadlineAt: fromDateInput(deadline),
        timezone: 'Asia/Seoul',
        nickname: checkNickname(nick).ok ? nick : nick.slice(0, 10),
        shareSchedule: true,
        acceptContributionNotice: true,
      });
      // 과제 안내문 올리기(A031~A036)는 백엔드에 없어서 방을 만든 뒤에는 항상 초대 화면으로 가요.
      navigate(`/rooms/${room.id}/invite`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <Screen title="방 만들기" back="/" footer={<Button onClick={submit} disabled={!valid || create.isPending}>방 만들고 초대하기</Button>}>
      <OnbMark id="3-2" />
      {/* 시안 3-2: 라벨이 카드 안쪽 위에 작게 들어가고, 마감일은 깃발 아이콘 + 큰 날짜 카드예요. */}
      <label className="rn-card">
        <span className="rn-card__label">방 이름</span>
        <input className="rn-card__input" value={name} maxLength={30} placeholder="예: AI 경진대회 팀" onChange={(e) => setName(e.target.value)} />
      </label>
      {/* 날짜 선택은 브라우저 기본 달력을 쓰려고 투명한 date input을 카드 전체에 덮어 두었어요(누르면 달력이 열림). */}
      <label className={`rn-card rn-card--date${deadline && deadline < today() ? ' rn-card--error' : ''}`}>
        <span className="rn-card__flag"><Icon name="flag" size={18} /></span>
        <span className="rn-card__body">
          <span className="rn-card__label">최종 마감일</span>
          <span className="rn-card__value">{deadline ? formatFullDate(deadline) : '날짜를 골라 주세요'}</span>
        </span>
        <Icon name="chevron-down" size={18} />
        <input type="date" className="rn-card__native" aria-label="최종 마감일" value={deadline} min={today()} onChange={(e) => setDeadline(e.target.value)} />
      </label>
      {deadline && deadline < today() && <p className="form-field__error">오늘 이후 날짜를 골라주세요</p>}
      <Card className="card--tint upload-promo">
        <span className="upload-promo__icon"><Icon name="doc" size={18} /></span>
        <div className="upload-promo__body">
          <strong>과제 안내문이 있나요?</strong>
          <p className="muted small" style={{ margin: 0 }}>올리면 마감일과 계획이 자동으로 채워져요.</p>
          <button type="button" className="upload-promo__btn" onClick={comingSoon}>안내문 올리기</button>
        </div>
      </Card>
      <p className="muted small">방을 만들면 내 시간표를 팀원과 “바쁨 / 비어 있음”으로만 공유하고, 기여 기록 안내에 동의한 것으로 봐요.</p>
      {error && <Notice title="방을 만들지 못했어요">{error}</Notice>}
    </Screen>
  );
}

// ── 3-3 ───────────────────────────────────────────────
const MAX_MEMBERS = 6;
export function RoomInvite({ roomId }: { roomId: string }) {
  const room = useRoom(roomId);
  const members = useMembers(roomId);
  // 내가 방장인지 멤버 목록으로 판정해요(myMemberId는 멤버 목록을 받은 뒤에 정해져요).
  // 초대 발급은 방장만 되므로 방장일 때만 요청하고, 멤버 목록이 오기 전에는 요청하지 않아요.
  const isOwner = members.data?.find((m) => m.id === myMemberId(roomId))?.role === 'OWNER';
  const invite = useInvite(roomId, isOwner);
  const rename = useRenameMyRoomNickname(roomId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const url = invite.data?.url ?? '';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${room.data?.name ?? '팀플'} 초대`, text: '팀플메이트 방에 들어와 주세요', url });
      } catch {
        /* 공유 창을 닫은 경우 */
      }
    } else copy();
  };
  const list = members.data ?? [];
  return (
    <Screen title="팀원 초대" back={`/rooms/${roomId}`} backIcon="close" footer={
      <Button onClick={share} disabled={!url}>
        {/* 시안: 점 3개를 선으로 이은 '공유' 모양이에요. */}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></svg>
        링크 공유하기
      </Button>
    }>
      <OnbMark id="3-3" />
      <Card className="center stack" >
        {/* 방 이름이 길면 한 줄 말줄임(.invite-title) */}
        <div className="invite-title">
          <RoomAvatar name={room.data?.name ?? 'A'} size={32} />
          <strong>{room.data?.name}</strong>
        </div>
        {members.data && !isOwner ? (
          <Notice tone="info" icon="lock" title="링크는 방장만 만들 수 있어요">{INVITE_OWNER_ONLY_MESSAGE}</Notice>
        ) : (
          <>
            {invite.isError && <ErrorBox message={errorMessage(invite.error)} onRetry={() => invite.refetch()} />}
            <div className="invite-qr">
              <QrCode value={url} label={`${room.data?.name ?? '팀플'} 초대 QR 코드`} />
            </div>
            <div className="invite-link">
              <span className="ellipsis">{url.replace(/^https?:\/\//, '') || '링크를 만드는 중이에요'}</span>
              <Button variant="secondary" small onClick={copy} disabled={!url}>{copied ? '복사됨' : '복사'}</Button>
            </div>
          </>
        )}
        {invite.data && <span className="muted small">{formatDayWithWeekday(invite.data.expiresAt)} {formatTime(invite.data.expiresAt)} 만료 · 최대 {MAX_MEMBERS}명</span>}
      </Card>
      {/* 시안: '참여한 팀원' 제목과 인원 수가 카드 안쪽 위에 있어요. */}
      <Card className="inv-members">
        <div className="inv-members__head">
          <h2>참여한 팀원</h2>
          <span className="num">{list.length} / {MAX_MEMBERS}</span>
        </div>
        <ul className="list list--divided">
          {list.map((m) => {
            const shared = extras.scheduleShared(m.id);
            return (
              <li key={m.id} className="row">
                <Avatar name={m.nickname} size={36} tone={memberTone(m.id)} />
                <span className="grow stack" style={{ gap: 0 }}>
                  <strong className="ellipsis">{extras.fullName(m.id, m.nickname)}{m.role === 'OWNER' ? ' (방장)' : ''}</strong>
                  <span className="muted small ellipsis">{m.skills.join(' · ') || '할 줄 아는 것 없음'}</span>
                </span>
                {shared !== undefined && <Chip tone={shared ? 'ok' : 'warn'}>{shared ? '시간표 공유' : '시간표 대기'}</Chip>}
                {m.id === myMemberId(roomId) && (
                  <Button variant="secondary" small onClick={() => { setDraft(m.nickname); setRenameError(null); setEditing(true); }}>이름 변경</Button>
                )}
              </li>
            );
          })}
        </ul>
        {editing && (
          // 이 방에서만 쓰는 이름이에요(프로필 이름과는 따로). 2~10자, 같은 방에서 겹치면 서버가 409로 거절해요.
          <form
            className="stack"
            style={{ gap: 8, marginTop: 12 }}
            onSubmit={async (e) => {
              e.preventDefault();
              const check = checkNickname(draft);
              if (!check.ok) return setRenameError(NICKNAME_ERROR[check.reason]);
              setRenameError(null);
              try {
                await rename.mutateAsync({ nickname: draft.trim() });
                setEditing(false);
              } catch (err) {
                setRenameError(err instanceof ApiError && err.code === 'NICKNAME_TAKEN' ? '이 방에 같은 이름이 있어요. 다른 이름으로 바꿔 주세요.' : errorMessage(err));
              }
            }}
          >
            <input className="field" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="이 방에서 쓸 이름" maxLength={20} autoFocus />
            {renameError && <p className="form-field__error">{renameError}</p>}
            <div className="row">
              <Button variant="secondary" type="button" onClick={() => setEditing(false)}>취소</Button>
              <Button type="submit" disabled={rename.isPending}>저장</Button>
            </div>
          </form>
        )}
      </Card>
    </Screen>
  );
}

// ── 3-4 ───────────────────────────────────────────────
// PRD F-04: 시간표 공유 동의 후 입장, 시간표가 없으면 등록 화면으로 안내.
// PRD 1-2 기준: 닉네임이 같은 방 안에서 겹치면 입장할 때 바꾸도록 안내(A029 409 NICKNAME_TAKEN).
export function InviteJoin({ token }: { token: string }) {
  const preview = useInvitePreview(token);
  const me = useMe();
  const tt = useTimetable();
  const others = useScheduleEvents();
  const join = useJoinRoom();
  const [share, setShare] = useState(true);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string | null>(null);
  const [nicknameTaken, setNicknameTaken] = useState(false);
  const [needTimetable, setNeedTimetable] = useState(false);
  useEffect(() => {
    if (me.isError) {
      sessionStorage.setItem(PENDING_INVITE_KEY, token);
      navigate('/login', { replace: true });
    }
  }, [me.isError, token]);
  if (preview.isError) return <Screen title="초대 링크" back="/"><Notice title="이 초대 링크는 쓸 수 없어요">{errorMessage(preview.error)}</Notice></Screen>;
  if (!preview.data || (!tt.data && !tt.isError)) return <Screen bare><Loading /></Screen>;
  const p = preview.data;
  const hasTimetable = !needTimetable && tt.data?.state === 'CONFIRMED';
  const classes = tt.data?.events.filter((e) => e.kind === 'CLASS').length ?? 0;
  const works = others.data?.filter((e) => e.kind === 'WORK').length ?? 0;
  const name = nickname ?? (me.data?.nickname ?? '').slice(0, 10);
  const nickCheck = checkNickname(name);
  const goRegister = () => {
    sessionStorage.setItem(PENDING_INVITE_KEY, token);
    navigate('/timetable/upload');
  };
  const submit = async () => {
    setError(null);
    try {
      const room = await join.mutateAsync({ token, nickname: name.trim(), shareSchedule: true, acceptContributionNotice: true });
      sessionStorage.removeItem(PENDING_INVITE_KEY);
      navigate(`/rooms/${room.id}`, { replace: true });
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'NICKNAME_TAKEN') {
        setNicknameTaken(true);
        setNickname(name);
        return;
      }
      if (code === 'TIMETABLE_REQUIRED') {
        setNeedTimetable(true);
        return;
      }
      setError(errorMessage(e));
    }
  };
  const footer = hasTimetable ? (
    <Button onClick={submit} disabled={!share || !agree || !nickCheck.ok || join.isPending}>참여하기</Button>
  ) : (
    <Button icon="calendar" onClick={goRegister}>시간표 등록하기</Button>
  );
  return (
    <Screen bare footer={footer}>
      <OnbMark id="3-4" />
      <div className="invite-hero">
        <RoomAvatar name={p.roomName} size={64} />
        <span className="muted">{USE_MOCK ? '안민영님이 초대했어요' : '팀플 방에 초대받았어요'}</span>
        <h1 className="invite-hero__title">{p.roomName}</h1>
        {/* 시안: 팀 설명과 기간이 두 줄로 나뉘어요. */}
        {USE_MOCK && <span className="invite-hero__sub">AI Agent 경진대회 출품 팀</span>}
        <span className="invite-hero__sub">{USE_MOCK ? '11/22 – ' : ''}{formatShortDay(p.deadlineAt)} · 마감 {dLabel(p.deadlineAt)}</span>
        {USE_MOCK && (
          <div className="row" style={{ justifyContent: 'center' }}>
            <span className="avatars"><Avatar name="민" size={26} /><Avatar name="지" size={26} tone="gray" /></span>
            <span className="muted small">2명 참여 중</span>
          </div>
        )}
      </div>
      {hasTimetable ? (
        <Card>
          <div className="row">
            <span className="icon-circle"><Icon name="calendar" size={18} /></span>
            <div className="grow">
              <strong>내 시간표 공유</strong>
              <p className="muted small" style={{ margin: 0 }}>2026년 2학기 · 수업 {classes}개 · 알바 {works}개</p>
            </div>
            <Toggle checked={share} onChange={setShare} label="내 시간표 공유" />
          </div>
          {/* 시안 1:791: 잠금 아이콘이 붙은 회색 안내 박스 */}
          <p className="lock-note"><Icon name="lock" size={16} /><span>팀원에게는 과목명 없이 “바쁨 / 비어 있음”만 보여요.{!share && ' 회의 시간을 찾으려면 공유가 필요해요.'}</span></p>
        </Card>
      ) : (
        <Notice tone="info" icon="calendar" title="먼저 시간표를 등록해 주세요">
          회의 시간을 찾으려면 시간표가 필요해요. 등록을 마치면 이 초대 화면으로 다시 돌아와요.
        </Notice>
      )}
      {nicknameTaken && (
        <Card className="stack">
          <Notice title="이 방에 같은 닉네임이 있어요">팀원이 헷갈리지 않게 다른 이름으로 바꿔 주세요.</Notice>
          <Field label="이 방에서 쓸 닉네임" hint="2~10자" error={nickCheck.ok ? undefined : NICKNAME_ERROR[nickCheck.reason]}>
            <input className="field" value={name} maxLength={20} onChange={(e) => setNickname(e.target.value)} />
          </Field>
        </Card>
      )}
      <label className="card check-row">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span className="small">{CONTRIBUTION_NOTICE}</span>
      </label>
      {/* 시안 1:805: 홈 화면 추가 안내 카드 */}
      <div className="card tip-card">
        <span className="tip-card__icon"><Icon name="home" size={18} /></span>
        <span className="tip-card__text">
          <strong>홈 화면에 추가하면 알림을 받을 수 있어요.</strong>
          <span>아이폰은 iOS 16.4 이상, 사파리에서 가능해요.</span>
        </span>
      </div>
      {error && <Notice title="참여하지 못했어요">{error}</Notice>}
    </Screen>
  );
}

// ── 3-5 ───────────────────────────────────────────────
const PHASES = ['계획', '일정', '회의', '정리', '진행', '점검', '마무리'];
// 방 단계 막대의 7칸과 BE rooms.phase 값(기획서 v3 '방 상태 흐름')의 대응이에요.
// BE: PLANNING → SCHEDULING → MEETING_SCHEDULED → PROCESSING → IN_PROGRESS → REVIEW → WRAP_UP → CLOSED
// 예전에는 'PLAN/SCHEDULE/…'로 비교해서 어떤 값이 와도 첫 칸(계획)만 켜졌어요. CLOSED는 마지막 칸으로 보여요.
const PHASE_KEYS = ['PLANNING', 'SCHEDULING', 'MEETING_SCHEDULED', 'PROCESSING', 'IN_PROGRESS', 'REVIEW', 'WRAP_UP'];
export function RoomHome({ roomId }: { roomId: string }) {
  const room = useRoom(roomId);
  const meetings = useMeetings(roomId);
  const tasks = useTasks(roomId);
  const plan = usePlan(roomId);
  const readiness = useReadiness(roomId);
  const messages = useMessages(roomId);
  const members = useMembers(roomId);
  // 고충 처리 시각 설정 시트(방장 전용)와 기여 기록 리포트 띠의 안내 문구 상태
  const [timeOpen, setTimeOpen] = useState(false);
  const [reportNote, setReportNote] = useState<string | null>(null);
  if (room.isError) return <Screen title="방" back="/"><ErrorBox message={errorMessage(room.error)} onRetry={() => room.refetch()} /></Screen>;
  if (!room.data) return <Screen title="" back="/"><Loading /></Screen>;
  const r = room.data;
  const phaseIdx = r.phase === 'CLOSED' ? PHASE_KEYS.length - 1 : Math.max(0, PHASE_KEYS.indexOf(r.phase));
  const next = meetings.data?.find((m) => m.id === r.nextMeetingId) ?? meetings.data?.[0];
  const iAmOwner = (members.data ?? []).some((m) => m.id === myMemberId(roomId) && m.role === 'OWNER');
  // 후보 투표가 진행 중이라 아직 시간이 정해지지 않은 회의. 서버는 투표가 끝나야 startsAt을 채우고,
  // 방장이 확정(A042)해야 SCHEDULED가 돼요. 이 회의가 있으면 "다음 회의" 카드 대신 투표 카드를 보여줘요.
  // 후보 검색을 누를 때마다 회의가 하나씩 생기므로(서버 규칙) 가장 최근 것(id가 가장 큰 것)을 골라요.
  const voting = (meetings.data ?? [])
    .filter((m) => m.status === 'VOTING' && !m.startsAt)
    .sort((a, b) => Number(b.id) - Number(a.id))[0];
  const list = tasks.data ?? [];
  const counts = { all: list.length, done: list.filter((t) => t.status === 'DONE').length, doing: list.filter((t) => t.status === 'IN_PROGRESS' && !t.overdue).length, late: list.filter((t) => t.overdue && t.status !== 'DONE').length };
  const nextMs = plan.data?.milestones.find((m) => m.id === r.nextMilestoneId);
  const ready = readiness.data?.items.filter((i) => i.status === 'READY').length ?? 0;
  const alert = [...(messages.data ?? [])].reverse().find((m) => m.kind === 'REASSIGN_VOTE');
  // 기여 기록 리포트 진입(기획서 시연 8번 "제출 전 점검 → 기여 기록 리포트"). 제출 전 점검(7-1)은 BE 에 없어서 이 띠가 7-2 로 가는 길이에요.
  // BE 에 리포트 목록 API 가 없고 reportId 가 어떤 응답에도 실리지 않아서(lib/reportMemory.ts 참고),
  // 이 기기에서 만들었거나 공유 주소로 열어 본 리포트만 id 를 기억해 바로 열 수 있어요.
  const rememberedReport = USE_MOCK ? null : recalledReportId(roomId);
  const openReport = () => {
    setReportNote(null);
    // 시연 모드: 시연용 리포트(7-2)가 바로 열려요.
    if (USE_MOCK) return navigate(`/rooms/${roomId}/reports/${extras.demoReportId()}`);
    // 기억한 id 가 있으면 방 단계와 상관없이 연다(이미 만든 리포트 조회는 팀원 누구나 가능해요, A082).
    if (rememberedReport) return navigate(`/rooms/${roomId}/reports/${rememberedReport}`);
    // 생성(A081)은 방장만 가능하고, 방 단계가 마무리(WRAP_UP·CLOSED)일 때만 열려요(아니면 409 INVALID_STATE).
    if (!iAmOwner) return setReportNote('방장이 만든 리포트를 이 기기에서는 찾을 수 없어요. 방장에게 리포트 주소를 받아 열어 주세요.');
    if (!canCreateReport(r.phase, r.isDemo)) return setReportNote('프로젝트가 마무리 단계가 되면 만들 수 있어요.');
    navigate(`/rooms/${roomId}/report/new`);
  };
  return (
    <Screen
      title={
        <>
          <span className="rh-title">{r.name}</span>
          {/* 시안: 이름 아래에 작게 "마감 12/17 · D-25"가 같은 제목 영역에 두 줄로 들어가요. */}
          <span className="rh-sub">마감 {formatShortDay(r.deadlineAt)} · {dLabel(r.deadlineAt)}</span>
        </>
      }
      back="/"
      right={
        <button type="button" className="icon-btn" aria-label="팀원 초대" onClick={() => navigate(`/rooms/${roomId}/invite`)}>
          {/* 시안: 사람 + 더하기 모양이에요. */}
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 20v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 10a4 4 0 100-8 4 4 0 000 8zM19 8v6M22 11h-6" /></svg>
        </button>
      }
      nav={{ roomId, active: 'home' }}
    >
      <OnbMark id="3-5" />
      <ol className="phase" aria-label="진행 단계">
        {PHASES.map((p, i) => (
          <li key={p} className={`phase__item${i < phaseIdx ? ' phase__item--done' : i === phaseIdx ? ' phase__item--now' : ''}`} aria-current={i === phaseIdx ? 'step' : undefined}>
            <span className="phase__dot" />
            <span>{p}</span>
          </li>
        ))}
      </ol>

      {next?.startsAt && (
        <Card className="card--hero rh-hero" title={<span className="hero__label">다음 회의 · {dLabel(next.startsAt)}</span>} aside={<Chip tone="outline">안건 {next.agendaItems.length}개</Chip>}>
          {/* 투표가 끝나면 BE는 status를 VOTING으로 둔 채 startsAt만 채우고, 방장이 확정(A042)해야 SCHEDULED가 돼요.
              그래서 startsAt이 있다고 바로 회의 시작 전(5-1)으로 보내면 확정 전 회의가 녹음 화면으로 가요.
              확정 전이면 방장은 확정 화면으로, 다른 팀원은 확정 대기 안내만 보여요. */}
          {next.status === 'VOTING' ? (
            iAmOwner ? (
              <Link to={`/rooms/${roomId}/meetings/${next.id}/confirmed`} className="hero__body">
                <strong className="hero__text">{formatRange(next.startsAt, next.endsAt ?? next.startsAt)}</strong>
                <span className="rh-hero__where">투표가 끝났어요. 눌러서 회의를 확정해 주세요</span>
              </Link>
            ) : (
              <div className="hero__body">
                <strong className="hero__text">{formatRange(next.startsAt, next.endsAt ?? next.startsAt)}</strong>
                <span className="rh-hero__where">방장이 확정하면 알려 드려요</span>
              </div>
            )
          ) : (
            <Link to={`/rooms/${roomId}/meetings/${next.id}/start`} className="hero__body">
              <strong className="hero__text">{formatRange(next.startsAt, next.endsAt ?? next.startsAt)}</strong>
              <span className="rh-hero__where">{next.location ?? '장소 미정'}</span>
            </Link>
          )}
        </Card>
      )}
      {!next?.startsAt && voting && (
        <Card className="card--hero rh-hero" title={<span className="hero__label">회의 시간 투표 중</span>}>
          <Link to={`/rooms/${roomId}/meetings/${voting.id}/vote`} className="hero__body">
            <strong className="hero__text">투표하러 가기</strong>
            <span className="rh-hero__where">시간이 정해지면 여기서 녹음 파일을 올릴 수 있어요</span>
          </Link>
        </Card>
      )}
      {!next?.startsAt && !voting && (
        <Card title="다음 회의" desc="팀원이 모두 비는 시간을 찾아 드려요">
          <Button variant="secondary" small icon="calendar" onClick={() => navigate(`/rooms/${roomId}/meetings/new`)}>회의 시간 찾기</Button>
        </Card>
      )}

      {nextMs && (
        <Card className="rh-ms">
          <div className="row">
            <span className="rh-ms__icon"><Icon name="flag" size={18} /></span>
            <div className="grow">
              <strong>다음 마일스톤 · {nextMs.title} 준비</strong>
              <p className="muted small" style={{ margin: 0 }}>과제 계획에서 가져왔어요</p>
            </div>
            <span className="rh-ms__due">{dLabel(nextMs.dueOn)}</span>
          </div>
        </Card>
      )}

      {/* 시안: 섹션 제목(18px)은 카드 밖에, 링크는 제목 줄 오른쪽 끝에 있어요. */}
      <div className="rh-sec">
        <h2>진행 상황</h2>
        <Link to={`/rooms/${roomId}/tasks`} className="rh-sec__link">할 일 보드</Link>
      </div>
      <Card className="rh-stats">
        {/* PRD F-04: 방 홈에 진행률이 보여야 해요. 방 전체 진행률(서버가 계산한 progressPercent)을 한 줄로 보여줘요. */}
        <div className="rh-progress">
          <span>방 진행률</span>
          <strong className="num">{Math.round(r.progressPercent)}%</strong>
        </div>
        <Progress value={r.progressPercent} tone="primary" label="방 진행률" />
        <div className="stats">
          <div><strong className="num">{counts.all}</strong><span>전체</span></div>
          <div><strong className="num" style={{ color: 'var(--c-ok)' }}>{counts.done}</strong><span>완료</span></div>
          <div><strong className="num" style={{ color: 'var(--c-primary)' }}>{counts.doing}</strong><span>진행 중</span></div>
          <div><strong className="num" style={{ color: '#b5520a' }}>{counts.late}</strong><span>지연</span></div>
        </div>
      </Card>

      {/* 겹침 표는 시연용 값이라, 실제 모드에서는 '회의 시간 찾기'(busy-slots 계산) 화면에서만 보여줘요. */}
      {USE_MOCK && (
        <>
          <div className="rh-sec">
            <h2>이번 주 공통 빈 시간</h2>
            <Link to={`/rooms/${roomId}/meetings/new`} className="rh-sec__link">자세히</Link>
          </div>
          <Card className="rh-heat">
            <FreeHeat compact />
          </Card>
        </>
      )}

      {/* 시안: 에이전트 알림은 흰 카드(검은 AI 네모 + 분홍 점)로 표 아래에, 점검 진입은 연보라 띠로 맨 아래에 있어요. */}
      {alert && (
        <button type="button" className="rh-alert" onClick={() => navigate(`/rooms/${roomId}/agent`)}>
          <span className="rh-alert__ai">AI</span>
          <span className="grow">{USE_MOCK ? 'API 명세서가 하루 밀렸어요. 재배분 투표에 참여해주세요.' : alert.body}</span>
          <span className="rh-alert__dot" aria-hidden="true" />
        </button>
      )}

      {readiness.data && (
        // 제출 전 점검(A079~A080)은 백엔드에 없어서 화면을 옮기지 않고 안내만 보여줘요(모양은 시안 그대로).
        <button type="button" className="rh-ready" onClick={comingSoon}>
          <Icon name="flag" size={16} />
          <span className="grow">제출 전 점검 · 평가 항목 {readiness.data.items.length}개 중 {ready}개 준비</span>
          <Icon name="chevron-right" size={18} strokeWidth={2.6} />
        </button>
      )}

      {/* 기여 기록 리포트(7-2) 진입. 제출 전 점검 띠와 같은 연보라 띠 모양을 써요. */}
      <button type="button" className="rh-ready rh-ready--next" onClick={openReport}>
        <Icon name="doc" size={16} />
        <span className="grow">기여 기록 리포트 · {USE_MOCK || rememberedReport ? '열어 보기' : iAmOwner ? '만들기' : '확인하기'}</span>
        <Icon name="chevron-right" size={18} strokeWidth={2.6} />
      </button>
      {reportNote && <Notice tone="info" icon="alert" title={reportNote} />}

      {/* 방장만 보이는 설정 줄(시안에 없는 항목). 화면 맨 아래에 둬서 시안의 위쪽 흐름을 해치지 않아요. PRD F-13: 기본 21:00, 방장이 바꿀 수 있어요. */}
      {iAmOwner && (
        <div className="rh-setting">
          <span className="grow">고충 처리 시각 · <strong className="num">{r.complaintBatchTime}</strong></span>
          <button type="button" className="rh-sec__link rh-setting__btn" aria-label="고충 처리 시각 변경" onClick={() => setTimeOpen(true)}>변경</button>
        </div>
      )}
      <ComplaintTimeSheet open={timeOpen} onClose={() => setTimeOpen(false)} room={r} onStale={() => { void room.refetch(); void members.refetch(); }} />
    </Screen>
  );
}

/**
 * 고충 처리 시각 변경 시트(방장 전용, A023 PATCH /rooms/{roomId}).
 * 요청 본문은 version 과 complaintBatchTime 두 필드만 보내요(BE 는 정의 안 된 필드를 400 으로 거절).
 * 실패하면 시트를 닫지 않고 이유를 보여주고, 방 정보(version)·팀원(역할)을 다시 불러와요.
 * 409 면 다시 불러온 최신 version 으로 같은 값을 그대로 다시 저장할 수 있어요.
 */
function ComplaintTimeSheet({ open, onClose, room, onStale }: { open: boolean; onClose: () => void; room: T.Room; onStale: () => void }) {
  const update = useUpdateRoom(room.id);
  const [time, setTime] = useState(room.complaintBatchTime);
  const [error, setError] = useState<string | null>(null);
  // 시트를 열 때마다 현재 저장된 값으로 시작해요(닫았다 열면 이전에 고치다 만 값을 지워요).
  useEffect(() => {
    if (open) {
      setTime(room.complaintBatchTime);
      setError(null);
    }
    // 열릴 때만 초기화해요. room 이 다시 불러와져도 입력 중인 값을 덮어쓰면 안 돼요.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // BE 규칙 (?:[01][0-9]|2[0-3]):[0-5][0-9] 와 같은 24시간 HH:mm 만 보내요.
  const valid = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(time);
  const save = async () => {
    setError(null);
    try {
      await update.mutateAsync({ version: room.version, complaintBatchTime: time });
      onClose();
    } catch (e) {
      setError(e instanceof ApiError && e.status === 403 ? '방장만 바꿀 수 있어요.' : errorMessage(e));
      onStale(); // 최신 version·역할을 다시 불러와요.
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="고충 처리 시각">
      <div className="stack">
        <p className="muted small" style={{ margin: 0 }}>익명 고충은 접수 즉시가 아니라 하루 한 번, 이 시각에 묶어서 팀에 꺼내요. 기본값은 21:00이에요.</p>
        <Field label="처리 시각">
          <input type="time" className="field" value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
        {error && <Notice title="저장하지 못했어요">{error}</Notice>}
        <Button onClick={save} disabled={!valid || update.isPending}>저장</Button>
      </div>
    </Sheet>
  );
}

/** 요일×시간 겹침 표. 진할수록 비는 사람이 많아요. */
export type FreeGrid = { hours: number[]; counts: number[][] };
export function FreeHeat({ compact, total = 3, grid }: { compact?: boolean; total?: number; grid?: FreeGrid }) {
  const g = grid ?? extras.freeGrid();
  const hours = compact ? g.hours.filter((_, i) => i % 2 === 0) : g.hours;
  const rows = compact ? g.counts.filter((_, i) => i % 2 === 0) : g.counts;
  return (
    <div className={`heat${compact ? ' heat--compact' : ''}`} role="table" aria-label="요일별 시간대에 비는 사람 수">
      <div className="heat__row heat__row--head" role="row">
        <span role="columnheader" />
        {['월', '화', '수', '목', '금'].map((d) => <span key={d} role="columnheader">{d}</span>)}
      </div>
      {hours.map((h, i) => (
        <div key={h} className="heat__row" role="row">
          <span className="heat__hour" role="rowheader">{h}</span>
          {rows[i].map((n, j) => (
            <span key={j} role="cell" className={`heat__cell heat__cell--${heatLevel(n, total)}`} aria-label={`${n}명`}>
              {!compact && n > 0 ? n : ''}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

// ── 3-6 ───────────────────────────────────────────────
type Picked = { file: File | null; name: string; size: string; kind: 'ASSIGNMENT' | 'RUBRIC' };
export function AssignmentUpload({ roomId }: { roomId: string }) {
  const [files, setFiles] = useState<Picked[]>(
    USE_MOCK
      ? [
          { file: null, name: '과제안내문_AI Agent.pdf', size: '1.2MB', kind: 'ASSIGNMENT' },
          { file: null, name: '평가기준표.png', size: '640KB', kind: 'RUBRIC' },
        ]
      : [],
  );
  const [text, setText] = useState('');
  const [pasteMode, setPasteMode] = useState(false);
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const hasMain = files.some((f) => f.kind === 'ASSIGNMENT') || text.trim().length > 20;
  const pick = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      if (/\.hwp$/i.test(f.name)) {
        setError('HWP 파일은 PDF로 저장해서 올려 주세요.');
        continue;
      }
      next.push({ file: f, name: f.name, size: f.size > 1024 * 1024 ? `${(f.size / 1024 / 1024).toFixed(1)}MB` : `${Math.round(f.size / 1024)}KB`, kind: next.some((x) => x.kind === 'ASSIGNMENT') ? 'RUBRIC' : 'ASSIGNMENT' });
    }
    setFiles(next);
  };
  const start = async () => {
    setError(null);
    setPct(0);
    try {
      const ids: string[] = [];
      if (!USE_MOCK) for (const f of files) if (f.file) ids.push((await api.uploadFile(f.file, f.kind, roomId)).id);
      await importAssignment(roomId, { sourceFileIds: ids.length ? ids : undefined, sourceText: text.trim() || undefined }, setPct);
      navigate(`/rooms/${roomId}/plan`);
    } catch (e) {
      setPct(null);
      setError(errorMessage(e));
    }
  };
  // 지금 백엔드에는 안내문 읽기(A031~A036)가 없어요. 실제 서버 모드에서는 먼저 알려 주고 방으로 보내요.
  if (!USE_MOCK)
    return (
      <Screen title="과제 안내문 올리기" back={`/rooms/${roomId}`} footer={<Button onClick={() => navigate(`/rooms/${roomId}`, { replace: true })}>방 홈으로</Button>}>
        <Notice title="안내문 읽기는 아직 준비 중이에요">서버에 과제 안내문 읽기와 계획 만들기 기능이 아직 없어요. 방은 만들어졌으니 팀원 초대와 할 일부터 시작할 수 있어요.</Notice>
      </Screen>
    );
  return (
    <Screen title="과제 안내문 올리기" back={`/rooms/${roomId}`} footer={<Button onClick={start} disabled={!hasMain || pct !== null}>{pct !== null ? `안내문 읽는 중 ${pct}%` : '안내문 읽기'}</Button>}>
      <OnbMark id="3-6" />
      <p className="lead">안내문과 평가기준표를 올리면 마감일에서 거꾸로 계획을 세워드려요. 평가기준표는 없어도 돼요.</p>
      {/* 시안: 점선 상자 하나가 파일 고르기이고, 그 안의 흰 알약이 "텍스트로 붙여넣기"예요(두 동작은 그대로). */}
      <div className="as-drop" role="button" tabIndex={0} onClick={() => ref.current?.click()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && ref.current?.click()}>
        <Icon name="upload" size={26} />
        <strong>파일 고르기</strong>
        <span>PDF · 이미지(캡처) · 텍스트 붙여넣기</span>
        <button type="button" className="as-drop__paste" onClick={(e) => { e.stopPropagation(); setPasteMode((v) => !v); }}>텍스트로 붙여넣기</button>
      </div>
      <input ref={ref} type="file" hidden multiple accept="application/pdf,image/png,image/jpeg" onChange={(e) => pick(e.target.files)} />
      {pasteMode && (
        <Field label="안내문 내용">
          <textarea className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="과제 안내문을 붙여넣어 주세요" />
        </Field>
      )}
      <ul className="as-files">
        {files.map((f, i) => (
          <li key={f.name + i} className="as-file">
            <span className="as-file__icon"><Icon name="doc" size={18} /></span>
            <span className="as-file__text">
              <strong>{f.name}</strong>
              <span>{f.kind === 'RUBRIC' ? '평가기준표(선택)' : '안내문'} · {f.size}</span>
            </span>
            <span className={`as-file__chip as-file__chip--${f.kind === 'RUBRIC' ? 'opt' : 'ok'}`}>{f.kind === 'RUBRIC' ? '선택' : '완료'}</span>
            <button type="button" className="as-file__x" aria-label={`${f.name} 빼기`} onClick={() => setFiles(files.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
          </li>
        ))}
      </ul>
      {pct !== null && <Progress value={pct} label="안내문 읽기 진행률" />}
      <Notice tone="orange" icon="alert">HWP 파일은 PDF로 저장해서 올려주세요. 날짜를 못 읽으면 직접 입력할 수 있어요.</Notice>
      {error && <Notice title="안내문을 읽지 못했어요">{error}</Notice>}
    </Screen>
  );
}

