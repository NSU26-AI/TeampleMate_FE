// 1-1 카카오 로그인, 2-1 ~ 2-5 시간표 등록·수업 외 일정
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { Button, Card, Chip, ErrorBox, Loading, Notice, Ring, Screen, Segmented, comingSoon } from '../components/ui';
import { api } from '../api/endpoints';
import { USE_MOCK, errorMessage, refreshAccessToken } from '../api/client';
import type * as T from '../api/types';
import { TIMETABLE_DRAFT_KEY, extras, readTimetable, retryTimetableRead, useAddScheduleEvent, useConfirmTimetable, useScheduleEvents, useTimetable, useTimetableById } from '../data/hooks';
import { formatDayWithWeekday, formatFullDate, fromDateInput, termRange, today } from '../lib/date';
import { navigate } from '../router';
import '../styles/onboard.css';

/**
 * 시안 대조용 표식(화면에 보이지 않아요).
 * 시작·시간표·방 화면(1-1 ~ 3-7)은 시안 프레임이 모두 같은 틀을 써요: 제목이 상태 표시줄만큼(약 10px) 아래에 놓이고,
 * 아래 버튼이 화면 바닥에서 더 떨어져 있어요. 공통 틀(global.css, ui.tsx)은 다른 화면도 같이 쓰므로 바꾸지 않고,
 * 이 표식이 들어 있는 화면에서만 onboard.css가 `.screen:has(.onb)`로 그 차이를 덮어써요.
 * `data-s`는 화면 번호이고, 화면마다 다른 배경 얼룩 색·위치를 고를 때 써요.
 */
export function OnbMark({ id }: { id: string }) {
  return <i className="onb" data-s={id} hidden />;
}

/** 3-4에서 초대 링크로 들어왔다가 로그인하러 간 경우, 로그인 뒤 그 방으로 돌아가요. */
export const PENDING_INVITE_KEY = 'tm.pendingInvite';

// ── 1-1 ───────────────────────────────────────────────
/** 로그인한 뒤 갈 곳. 초대 링크로 왔으면 그 방, 처음이면 프로필, 아니면 홈이에요. */
function afterLoginPath() {
  const invite = sessionStorage.getItem(PENDING_INVITE_KEY);
  return invite ? `/invite/${invite}` : extras.firstLogin() ? '/profile' : '/';
}

export function Login() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // 이미 로그인한 상태(refresh 쿠키가 살아 있음)에서 뒤로 가기로 이 화면에 오면 홈으로 보내요.
  // replace라서 로그인 화면이 방문 기록에 남지 않아, 다시 뒤로 가도 로그인 화면이 나오지 않아요.
  const [checking, setChecking] = useState(!USE_MOCK);
  useEffect(() => {
    if (USE_MOCK) return;
    let alive = true;
    refreshAccessToken()
      .catch(() => false)
      .then((ok) => {
        if (!alive) return;
        if (ok) navigate(afterLoginPath(), { replace: true });
        else setChecking(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  const start = async () => {
    setError(null);
    setBusy(true);
    try {
      if (USE_MOCK) {
        navigate(afterLoginPath(), { replace: true });
        return;
      }
      const { authorizeUrl } = await api.kakaoAuthorizeUrl();
      // assign이 아니라 replace: 카카오에서 돌아온 뒤 뒤로 가기를 눌러도 로그인 화면으로 돌아오지 않게 해요.
      window.location.replace(authorizeUrl);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  return (
    <Screen bare footer={
      <div className="stack" style={{ gap: 16 }}>
        {/* 시안: 말풍선이 속이 찬 진한 색이에요(Icon의 선 말풍선 대신 직접 그려요). */}
        <Button variant="kakao" onClick={start} disabled={busy || checking}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.8 5.3 4.6 6.7L5.6 21l4.1-2.4c.7.1 1.5.2 2.3.2 5.5 0 10-3.6 10-8S17.5 3 12 3z" /></svg>
          카카오로 시작하기
        </Button>
        <p className="muted small center">시작하면 이용약관과 개인정보 처리방침에 동의하는 것으로 봐요.</p>
      </div>
    }>
      <div className="login">
        <OnbMark id="1-1" />
        <span className="blob blob--tr" aria-hidden="true" />
        <span className="blob blob--ml" aria-hidden="true" />
        <span className="blob blob--br" aria-hidden="true" />
        <h1 className="login__title">반가워요!<br />카카오로 바로 시작해요</h1>
        <p className="login__desc">따로 가입할 필요 없어요. 초대 링크로 들어왔다면 로그인 후 바로 그 방에 참여해요.</p>
        {error && <Notice title="로그인을 시작하지 못했어요">{error}</Notice>}
        <div className="login__art" aria-hidden="true">
          {/* 시안: 분홍 둥근 네모에 "A", 보라 말풍선(안에 막대 2개), 겹친 동그라미 3개(보라·초록·분홍) */}
          <div className="login-preview">
            <div className="login-preview__row">
              <span className="lp-ai">A</span>
              <div className="login-preview__lines"><i style={{ width: 125 }} /><i style={{ width: 78 }} /></div>
            </div>
            <div className="login-preview__bubble"><i /><i /></div>
            <div className="lp-dots"><i /><i /><i /></div>
          </div>
        </div>
      </div>
    </Screen>
  );
}

// ── 시간표 편집 상태 (2-3 ↔ 2-4가 같은 초안을 봐요) ─────────────
function useTimetableDraft() {
  const qc = useQueryClient();
  // 실제 API에서는 읽기 작업이 만든 초안(DRAFT)을 ID로 불러요. 확정 전에는 A013(current)이 항상 404예요.
  // 초안 ID가 없으면(직접 입력, 시연 데이터) 확정된 시간표를 그대로 써요.
  const draftId = USE_MOCK ? null : sessionStorage.getItem(TIMETABLE_DRAFT_KEY);
  const draft = useTimetableById(draftId);
  const current = useTimetable(draftId === null);
  const tt = draftId !== null ? draft : current;
  const key = draftId !== null ? ['timetable', 'draft', draftId] : ['timetable'];
  const update = (fn: (events: T.ScheduleEvent[]) => T.ScheduleEvent[]) =>
    qc.setQueryData<T.Timetable>(key, (old) => (old ? { ...old, events: fn(old.events) } : old));
  return { tt, update };
}
const SEMESTER = '2026년 2학기';
const DAYS = ['월', '화', '수', '목', '금'];

// ── 2-1 ───────────────────────────────────────────────
export function TimetableUpload() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dims, setDims] = useState<string>('');
  const camRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);
  const preview = file ? URL.createObjectURL(file) : null;
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(png|jpe?g)$/.test(f.type)) return setError('PNG나 JPG 사진만 올릴 수 있어요.');
    if (f.size > 10 * 1024 * 1024) return setError('10MB 이하 사진만 올릴 수 있어요.');
    setError(null);
    setFile(f);
    const img = new Image();
    img.onload = () => setDims(`${img.naturalWidth} × ${img.naturalHeight}`);
    img.src = URL.createObjectURL(f);
  };
  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!USE_MOCK && file) {
        const uploaded = await api.uploadFile(file, 'TIMETABLE');
        sessionStorage.setItem('tm.timetableFile', uploaded.id);
      }
      navigate('/timetable/reading');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  const demo = USE_MOCK && !file;

  return (
    <Screen
      title="시간표 등록"
      back="/profile"
      steps={{ total: 3, current: 2 }}
      footer={
        <div className="stack" style={{ gap: 6 }}>
          <Button onClick={start} disabled={(!file && !demo) || busy}>시간표 읽기</Button>
          {/* 사진이 없으면 시간표 초안이 없어 2-3이 막혀요(파일 없이 빈 초안을 만드는 API가 없음). 추후 고도화로 넘겨 안내만 해요.
              읽기 실패 때 2-2에 나오는 "직접 입력하기"(실패한 작업의 초안을 여는 동작)와는 다른 버튼이에요. */}
          <Button variant="ghost" onClick={comingSoon}>사진 없이 직접 입력할게요</Button>
        </div>
      }
    >
      <OnbMark id="2-1" />
      {/* 시안(1:101): 학기 카드(파란 달력 아이콘 + ⌄) → 점선 사진 영역과 카메라·앨범 버튼이 한 카드 안에 있어요. */}
      <Card className="semester">
        <span className="semester__icon"><Icon name="calendar" size={18} /></span>
        <span className="grow">
          <span className="semester__label">학기</span>
          <strong className="semester__value">{SEMESTER}</strong>
        </span>
        <Icon name="chevron-down" size={20} />
      </Card>
      <Card className="upload-card">
        <div className="upload-drop">
          <div className="upload-card__thumb" aria-hidden="true">
            {preview ? <img src={preview} alt="" /> : <Icon name="image" size={28} />}
          </div>
          <div className="upload-card__info">
            <Chip tone="ok" icon="check">{file || demo ? '선택됨' : '사진 없음'}</Chip>
            <strong className="ellipsis">{file?.name ?? (demo ? 'everytime_2026_2.png' : '에브리타임 시간표 캡처')}</strong>
            <span className="muted small">{file ? `${dims}${dims ? ' · ' : ''}${Math.round(file.size / 1024)}KB` : demo ? '1170 × 2532 · 812KB' : 'PNG · JPG'}</span>
            {(file || demo) && <button type="button" className="link-btn" onClick={() => albumRef.current?.click()}>다른 사진 고르기</button>}
          </div>
        </div>
        <div className="btn-row">
          <Button variant="secondary" icon="camera" onClick={() => camRef.current?.click()}>카메라</Button>
          <Button variant="secondary" icon="image" onClick={() => albumRef.current?.click()}>앨범</Button>
        </div>
      </Card>
      <input ref={camRef} type="file" accept="image/png,image/jpeg" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <input ref={albumRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {error && <Notice title="이 사진은 쓸 수 없어요">{error}</Notice>}
      <ul className="tips">
        <li>월~금 전체가 한 화면에 보이게 캡처해주세요</li>
        <li>과목명이 잘리지 않으면 더 정확하게 읽어요</li>
      </ul>
    </Screen>
  );
}

// ── 2-2 ───────────────────────────────────────────────
// 시간표 읽기 작업(BE)은 상태만 알려 줘요(대기 → 진행 → 완료, stage는 EXTRACT 하나). 그 값을 그대로 쓰면 15% → 60% → 100%로
// 세 번만 뛰어서 화면이 멈춘 것처럼 보여요. 그래서 걸린 시간에 따라 서서히 차오르는 값을 쓰고, 서버 상태로 위·아래 한계를 둬요.
const READ_TYPICAL_SEC = 10; // 보통 6~14초 걸려요(실측). "남은 시간" 안내에만 써요.

export function TimetableReading() {
  const [serverPct, setServerPct] = useState(0); // 서버가 알려 준 단계: 대기 15 · 진행 60 · 완료 100
  const [pct, setPct] = useState(0); // 화면에 보이는 값(부드럽게 차올라요)
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(Date.now());
  const [error, setError] = useState<string | null>(null);
  // 마지막으로 실패한 읽기 작업. "다시 읽기"(A011)는 이 작업의 ID로 재시도하고, "직접 입력하기"는 이 작업이 만든 초안을 열어요.
  const [failedJob, setFailedJob] = useState<T.Job | null>(null);
  const qc = useQueryClient();
  const cancelled = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => {
      const t = (Date.now() - startedAt.current) / 1000;
      setElapsed(t);
      const eased = 92 * (1 - Math.exp(-t / 6)); // 시간이 갈수록 92%에 가까워지지만 완료 전에는 넘지 않아요
      const target =
        serverPct >= 100 ? 100 : serverPct >= 60 ? Math.max(40, Math.min(eased, 92)) : Math.min(eased, 30); // 대기 중엔 30%까지만
      // 한 번에 크게 뛰지 않게 조금씩 올려요(완료되면 빨리 100%까지 채워요). 줄어들지는 않아요.
      setPct((p) => Math.max(p, Math.min(target, p + (serverPct >= 100 ? 8 : 2))));
    }, 150);
    return () => clearInterval(timer);
  }, [serverPct]);
  /**
   * 읽기 작업(처음 읽기 또는 다시 읽기)을 돌리고 결과를 화면에 반영해요.
   * 진행 표시를 처음으로 되돌리고 시작하므로 "다시 읽기"도 같은 화면에서 이어져요.
   */
  const run = (task: (onProgress: (p: number) => void) => Promise<T.Job | null>) => {
    cancelled.current = false;
    startedAt.current = Date.now();
    setError(null);
    setFailedJob(null);
    setServerPct(0);
    setPct(0);
    setElapsed(0);
    task((p) => !cancelled.current && setServerPct(p))
      .then((job) => {
        if (cancelled.current) return;
        if (job && job.status === 'FAILED') {
          setFailedJob(job);
          setError(job.manualEntryAvailable ? '사진을 읽지 못했어요. 다시 읽거나 직접 입력할 수 있어요.' : '사진을 읽지 못했어요. 다른 사진으로 다시 해주세요.');
        } else {
          // 읽기 작업이 만든 시간표 초안 ID(A010 resourceId)는 hooks의 rememberDraft가 이미 기억해 뒀어요(2-3이 그 초안을 불러와요).
          // 같은 초안을 이미 연 적이 있으면(직접 입력으로 갔다가 돌아와 다시 읽은 경우) 캐시에 빈 초안이 남아 있으니 비워요.
          qc.removeQueries({ queryKey: ['timetable', 'draft'] });
          // 링이 100%까지 차오르는 걸 잠깐 보여주고 넘어가요.
          setServerPct(100);
          setTimeout(() => !cancelled.current && navigate('/timetable/review', { replace: true }), 900);
        }
      })
      .catch((e) => !cancelled.current && setError(errorMessage(e)));
  };
  useEffect(() => {
    const fileId = sessionStorage.getItem('tm.timetableFile') ?? '';
    run((onProgress) => readTimetable(fileId, onProgress));
    return () => { cancelled.current = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면이 열릴 때 한 번만 읽기를 시작해요.
  }, []);
  const stage = pct < 10 ? 0 : pct < 40 ? 1 : pct < 80 ? 2 : 3;
  const steps = [
    { label: '사진 올리기', done: '완료' },
    { label: '글자 읽기', done: '수업 9개 발견' },
    { label: '수업 칸 정리', done: '완료' },
    { label: '흐린 칸 표시', done: '완료' },
  ];
  const remain = Math.max(1, Math.round(READ_TYPICAL_SEC - elapsed));
  const shownPct = Math.round(pct);
  return (
    <Screen title="시간표 읽는 중" back="/timetable/upload" backIcon="close" steps={{ total: 3, current: 2 }} footer={<Button variant="secondary" onClick={() => ((cancelled.current = true), navigate('/timetable/upload'))}>취소</Button>}>
      <OnbMark id="2-2" />
      {error ? (
        <>
          <Notice title="시간표를 읽지 못했어요">{error}</Notice>
          {failedJob ? (
            <>
              {/* A011: 같은 사진으로 다시 읽어요. 칸이 하나도 없는 실패 초안에서만 BE가 받아 줘요. */}
              <Button onClick={() => run((onProgress) => retryTimetableRead(failedJob.id, onProgress))}>다시 읽기</Button>
              {/* 실패한 작업이 만든 초안(칸 없음)을 2-3에서 열어 직접 채워요. 초안 ID는 이미 기억돼 있어요. */}
              {failedJob.manualEntryAvailable && <Button variant="secondary" onClick={() => navigate('/timetable/review')}>직접 입력하기</Button>}
            </>
          ) : (
            // 작업 자체를 못 만든 오류(네트워크 등)는 초안이 없어서 다시 사진부터 올려요.
            <Button variant="secondary" onClick={() => navigate('/timetable/upload')}>사진 다시 올리기</Button>
          )}
        </>
      ) : (
        <>
          <div className="reading">
            <Ring value={shownPct} size={168} stroke={15} label={<><strong className="reading__pct">{shownPct}%</strong><span className="muted small">{pct >= 100 ? '다 읽었어요' : elapsed > READ_TYPICAL_SEC + 4 ? '거의 다 됐어요' : `약 ${remain}초 남음`}</span></>} />
            <h2 className="reading__title">{['사진을 올리고 있어요', '글자를 읽고 있어요', '수업 칸을 정리하고 있어요', '흐린 칸을 표시하고 있어요'][stage]}</h2>
            <p className="muted center">AI가 캡처 속 과목명, 요일, 시간, 강의실을 읽어 표로 바꾸는 중이에요.</p>
          </div>
          <Card>
            <ol className="progress-steps">
              {steps.map((s, i) => (
                <li key={s.label} className={`progress-steps__item progress-steps__item--${i < stage ? 'done' : i === stage ? 'now' : 'todo'}`}>
                  <span className="progress-steps__dot" aria-hidden="true">{i < stage ? <Icon name="check" size={14} /> : null}</span>
                  <span className="grow">{s.label}</span>
                  <span className="muted small">{i < stage ? (USE_MOCK || i !== 1 ? s.done : '완료') : i === stage ? '진행 중' : ''}</span>
                </li>
              ))}
            </ol>
          </Card>
        </>
      )}
    </Screen>
  );
}

// ── 2-3 ───────────────────────────────────────────────
const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const ROW = 36; // 시안(1:200): 한 시간 36px
/** 같은 과목은 늘 같은 색이 되게 과목명으로 4가지 색(분홍·주황·파랑·초록) 중 하나를 골라요. */
const courseTone = (title: string) => [...title].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 4;
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);

/** 수업 칸 격자. 2-3(눌러서 고치기)과 2-4(시트 뒤에 흐리게 깔리는 배경)가 같이 써요. onSelect가 없으면 누를 수 없어요. */
function TimetableGrid({ events, low, onSelect }: { events: T.ScheduleEvent[]; low: ReturnType<typeof extras.lowConfidence>; onSelect?: (id: string) => void }) {
  return (
      <Card className="tt">
        <div className="tt__grid" style={{ height: HOURS.length * ROW + 24 }}>
          <div className="tt__head">
            <span />
            {DAYS.map((d) => <span key={d}>{d}</span>)}
          </div>
          {HOURS.map((h, i) => (
            <span key={h} className="tt__hour" style={{ top: 24 + i * ROW }}>{h}</span>
          ))}
          {events.map((e) => {
            const top = 24 + ((toMin(e.startTime!) - 9 * 60) / 60) * ROW;
            const height = ((toMin(e.endTime!) - toMin(e.startTime!)) / 60) * ROW - 2;
            const col = (e.dayOfWeek ?? 1) - 1;
            const isLow = Boolean(low[e.id]);
            // 과목명 줄 수: 칸 높이에서 위아래 여백(8px)과 강의실 한 줄(12px)을 뺀 만큼만 보여줘요(과목명 한 줄 13px). 넘치면 말줄임이에요.
            const nameLines = Math.max(1, Math.floor((height - 20) / 13));
            return (
              <button
                key={e.id}
                type="button"
                className={`tt__block tt__block--c${courseTone(e.title)}${isLow ? ' tt__block--low' : ''}`}
                style={{ top, height, left: `calc(22px + ${col} * (100% - 22px) / 5)`, width: 'calc((100% - 22px) / 5 - 3px)', ['--name-lines' as string]: nameLines }}
                onClick={() => onSelect?.(e.id)}
                disabled={!onSelect}
                aria-label={`${DAYS[col]} ${e.startTime} ${e.title}${isLow ? ', 확인 필요' : ''} 고치기`}
              >
                <strong>{e.title}</strong>
                {isLow ? <span className="tt__flag">확인 필요</span> : <span>{e.location}</span>}
              </button>
            );
          })}
        </div>
      </Card>
  );
}

export function TimetableReview() {
  const { tt } = useTimetableDraft();
  const others = useScheduleEvents();
  const confirm = useConfirmTimetable();
  const [error, setError] = useState<string | null>(null);
  const low = extras.lowConfidence();
  if (tt.isError) return <Screen title="이렇게 읽었어요" back="/timetable/upload"><ErrorBox message={errorMessage(tt.error)} onRetry={() => tt.refetch()} /></Screen>;
  if (!tt.data) return <Screen title="이렇게 읽었어요" back="/timetable/upload"><Loading /></Screen>;
  const events = tt.data.events.filter((e) => e.kind === 'CLASS' && e.recurrence === 'WEEKLY');
  const unsure = events.filter((e) => low[e.id]);
  // 칸은 서버 id가 아니라 BE가 정한 필드만 보내요(id를 빼요). 직접 추가한 칸의 임시 id(new-…)도 여기서 같이 빠져요.
  const save = async () => {
    setError(null);
    try {
      // 반복 기간이 없는 칸에는 확정하는 날부터 15주를 채워요(BE가 이 기간으로 반복 수업을 펼쳐 빈 시간을 계산해요).
      const term = termRange(today());
      await confirm.mutateAsync({
        id: tt.data!.id,
        body: { version: tt.data!.version, events: events.map(({ id: _id, ...rest }) => ({ ...rest, validFrom: rest.validFrom ?? term.validFrom, validUntil: rest.validUntil ?? term.validUntil })) },
      });
      // 3-4 초대 화면에서 시간표 등록하러 왔다면 그 초대 화면으로 돌아가요.
      const invite = sessionStorage.getItem(PENDING_INVITE_KEY);
      navigate(invite ? `/invite/${invite}` : '/');
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const otherList = others.data ?? [];
  return (
    <Screen
      title="이렇게 읽었어요"
      back="/timetable/upload"
      steps={{ total: 3, current: 3 }}
      footer={<Button onClick={save} disabled={confirm.isPending || unsure.length > 0}>이대로 저장하기</Button>}
    >
      <OnbMark id="2-3" />
      {unsure.length > 0 ? (
        <Notice tone="orange">수업 {events.length}개를 읽었어요. 주황 칸 {unsure.length}개는 흐려서 확인이 필요해요.</Notice>
      ) : events.length === 0 ? (
        // 못 읽었거나 사진이 잘린 경우에도 직접 채울 수 있게 안내해요(PRD F-02).
        <p className="lead">읽은 수업이 없어요. 아래 '수업 칸 추가'로 직접 채워 주세요.</p>
      ) : (
        <p className="lead">수업 {events.length}개를 읽었어요.</p>
      )}
      {error && <Notice title="저장하지 못했어요">{error}</Notice>}
      <TimetableGrid events={events} low={low} onSelect={(id) => navigate(`/timetable/class/${id}`)} />
      {/* PRD F-02: 칸을 추가할 수 있어요. 수정 때 쓰는 2-4 시트를 추가 모드(/timetable/class/new)로 열어요. */}
      <Button variant="secondary" icon="plus" onClick={() => navigate(`/timetable/class/${NEW_CLASS_ID}`)}>수업 칸 추가</Button>
      {/* 수업 외 일정(A016~A019)은 백엔드에 없어서 화면을 옮기지 않고 안내만 보여줘요. */}
      <button type="button" className="card other-events" onClick={comingSoon}>
        <span className="other-events__icon"><Icon name="plus" size={18} /></span>
        <span className="grow">
          <strong>수업 외 일정 {otherList.length}개</strong>
          <span className="muted small ellipsis">{otherList.map(describeOther).join(' · ') || '알바·시험처럼 바쁜 시간을 더해요'}</span>
        </span>
        <Icon name="chevron-right" size={18} />
      </button>
    </Screen>
  );
}
function describeOther(e: T.ScheduleEvent) {
  if (e.recurrence === 'WEEKLY') return `${e.title} ${['일', '월', '화', '수', '목', '금', '토'][e.dayOfWeek ?? 0]} ${e.startTime}–${e.endTime}`;
  return `${e.startsAt ? formatDayWithWeekday(e.startsAt).split(' ')[0] : ''} ${e.title.replace(' 기말고사', ' 시험')}`;
}

// ── 2-4 ───────────────────────────────────────────────
/** 주소 /timetable/class/new 로 열면 수정이 아니라 '새 칸 추가' 모드예요(수정 때 쓰는 시트를 그대로 다시 써요). */
const NEW_CLASS_ID = 'new';
/** 새로 만든 칸의 임시 id. 서버 id와 겹치지 않게 접두어를 붙이고, 확정(A015)을 보낼 때 id를 모두 빼서 서버에는 가지 않아요. */
let newClassSeq = 0;
const newClassId = () => `new-${Date.now()}-${++newClassSeq}`;
/** 추가 시트의 처음 값: 월요일 9시 ~ 10시 30분. 과목명만 비어 있어서 적기 전에는 저장할 수 없어요. */
const blankClass = (): T.ScheduleEvent => ({ id: '', kind: 'CLASS', title: '', recurrence: 'WEEKLY', dayOfWeek: 1, startTime: '09:00', endTime: '10:30', timezone: 'Asia/Seoul' });

export function TimetableClassEdit({ classId }: { classId: string }) {
  const { tt, update } = useTimetableDraft();
  const adding = classId === NEW_CLASS_ID;
  const ev = adding ? undefined : tt.data?.events.find((e) => e.id === classId);
  const low = adding ? undefined : extras.lowConfidence()[classId];
  const [form, setForm] = useState<T.ScheduleEvent | null>(() => (adding ? blankClass() : null));
  useEffect(() => { if (ev && !form) setForm({ ...ev, title: low?.readTitle ?? ev.title }); }, [ev, form, low]);
  const sheetTitle = adding ? '수업 칸 추가' : '수업 칸 수정';
  if (!tt.data) return <Screen title={sheetTitle} back="/timetable/review"><Loading /></Screen>;
  if (!adding && !ev) return <Screen title={sheetTitle} back="/timetable/review"><Notice title="이 수업 칸을 찾지 못했어요" /></Screen>;
  if (!form) return <Screen title={sheetTitle} back="/timetable/review"><Loading /></Screen>;
  const valid = form.title.trim() && form.startTime && form.endTime && form.startTime < form.endTime;
  const done = () => {
    const saved = { ...form, title: form.title.trim() };
    // 추가 모드는 새 임시 id로 목록 끝에 더하고, 수정 모드는 같은 id의 칸을 바꿔요.
    if (adding) update((list) => [...list, { ...saved, id: newClassId() }]);
    else update((list) => list.map((e) => (e.id === classId ? saved : e)));
    if (low) delete extras.lowConfidence()[classId];
    navigate('/timetable/review');
  };
  const remove = () => {
    update((list) => list.filter((e) => e.id !== classId));
    if (low) delete extras.lowConfidence()[classId];
    navigate('/timetable/review');
  };
  const back = () => navigate('/timetable/review');
  const timesBad = Boolean(form.startTime && form.endTime && form.startTime >= form.endTime);
  return (
    <Screen bare>
      {/* 시안(1:294): 흐리게 눌린 시간표 위로 시트가 올라와요. 배경을 누르면 저장 없이 닫혀요. */}
      <div aria-hidden="true">
        <TimetableGrid events={tt.data.events.filter((e) => e.kind === 'CLASS' && e.recurrence === 'WEEKLY')} low={extras.lowConfidence()} />
      </div>
      <div className="slot-scrim" onClick={back} />
      <section className="slot" role="dialog" aria-modal="true" aria-label={sheetTitle}>
        <div className="slot__handle" aria-hidden="true" />
        <div className="slot__head">
          <h2>{sheetTitle}</h2>
          {low && <span className="slot-chip">AI 확신도 {low.confidence}%</span>}
        </div>
        {low && (
          <div className="slot-note">
            <span className="slot-crop" aria-hidden="true">원본<br />캡처 일부</span>
            <p>캡처에서 이 부분이 흐리게 보였어요. 과목명과 강의실을 확인해주세요.</p>
          </div>
        )}
        <label className="slot-field">
          <span>과목명</span>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <span className="slot-label">요일</span>
        <div className="slot-days" role="radiogroup" aria-label="요일">
          {DAYS.map((d, i) => (
            <button key={d} type="button" role="radio" aria-checked={(form.dayOfWeek ?? 1) === i + 1} onClick={() => setForm({ ...form, dayOfWeek: i + 1 })}>{d}</button>
          ))}
        </div>
        <div className="slot-times">
          <label className={`slot-field${timesBad ? ' slot-field--error' : ''}`}>
            <span>시작</span>
            <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          </label>
          <label className={`slot-field${timesBad ? ' slot-field--error' : ''}`}>
            <span>종료</span>
            <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
          </label>
        </div>
        {timesBad && <p className="slot-error">종료는 시작 뒤여야 해요</p>}
        <label className="slot-field">
          <span>강의실</span>
          <input value={form.location ?? ''} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        </label>
        <div className="slot__actions">
          {/* 추가 모드에는 지울 칸이 없어서 삭제 대신 취소(저장 없이 닫기)를 둬요. */}
          {adding ? <Button variant="secondary" onClick={back}>취소</Button> : <Button variant="danger" onClick={remove}>삭제</Button>}
          <Button onClick={done} disabled={!valid}>저장</Button>
        </div>
      </section>
    </Screen>
  );
}

// ── 2-5 ───────────────────────────────────────────────
const KINDS: { value: T.ScheduleEventInput['kind']; label: string }[] = [
  { value: 'WORK', label: '알바' },
  { value: 'CLUB', label: '동아리' },
  { value: 'EXAM', label: '시험' },
  { value: 'ETC', label: '기타' },
];
export function ScheduleNew() {
  const add = useAddScheduleEvent();
  const [kind, setKind] = useState<T.ScheduleEventInput['kind']>('EXAM');
  const [title, setTitle] = useState('자료구조 기말고사');
  const [rec, setRec] = useState<'WEEKLY' | 'ONCE'>('ONCE');
  const [date, setDate] = useState('2026-12-02');
  const [dow, setDow] = useState('3');
  const [start, setStart] = useState('10:30');
  const [end, setEnd] = useState('12:00');
  const [error, setError] = useState<string | null>(null);
  const valid = title.trim() && start < end && (rec === 'WEEKLY' || date);
  const submit = async () => {
    setError(null);
    const base = { kind, title: title.trim(), recurrence: rec, timezone: 'Asia/Seoul' } as const;
    const body: T.ScheduleEventInput =
      rec === 'ONCE'
        ? { ...base, startsAt: fromDateInput(date, start), endsAt: fromDateInput(date, end) }
        : { ...base, dayOfWeek: Number(dow), startTime: start, endTime: end, validFrom: '2026-09-01', validUntil: '2026-12-21' };
    try {
      await add.mutateAsync(body);
      navigate('/timetable/review');
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const kindLabel = KINDS.find((k) => k.value === kind)?.label ?? '';
  return (
    <Screen title="수업 외 일정 추가" back="/timetable/review" footer={<Button onClick={submit} disabled={!valid || add.isPending}>일정 추가</Button>}>
      <OnbMark id="2-5" />
      {/* 시안 2-5: 종류·날짜·시간은 작은 라벨 + 큰 값이 카드 하나에 들어가요. 값을 고르는 칸(select·date·time)은
          투명하게 카드 전체에 덮어 두어서, 누르면 기본 선택 창이 열려요(동작은 그대로예요). */}
      <label className="sc-card sc-card--icon">
        <span className="sc-card__icon sc-card__icon--pink"><Icon name="doc" size={18} /></span>
        <span className="sc-card__body">
          <span className="sc-card__label">종류</span>
          <span className="sc-card__value">{kindLabel}</span>
        </span>
        <Icon name="chevron-down" size={20} />
        <select className="sc-card__native" aria-label="종류" value={kind} onChange={(e) => setKind(e.target.value as T.ScheduleEventInput['kind'])}>
          {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
      </label>
      <label className="sc-card">
        <span className="sc-card__label">제목</span>
        <input className="sc-card__input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 편의점 알바" />
      </label>
      <div className="sc-group">
        <span className="sc-group__label">반복</span>
        <Segmented label="반복" options={[{ value: 'WEEKLY', label: '매주' }, { value: 'ONCE', label: '한 번' }]} value={rec} onChange={(v) => setRec(v as 'WEEKLY' | 'ONCE')} />
      </div>
      {rec === 'ONCE' ? (
        <label className="sc-card sc-card--icon">
          <span className="sc-card__icon"><Icon name="calendar" size={18} /></span>
          <span className="sc-card__body">
            <span className="sc-card__label">날짜</span>
            <span className="sc-card__value">{date ? formatFullDate(date, true) : '날짜를 골라 주세요'}</span>
          </span>
          <Icon name="chevron-down" size={20} />
          <input type="date" className="sc-card__native" aria-label="날짜" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      ) : (
        <div className="sc-group">
          <span className="sc-group__label">요일</span>
          <Segmented label="요일" options={['월', '화', '수', '목', '금', '토', '일'].map((d, i) => ({ value: String((i + 1) % 7), label: d }))} value={dow} onChange={setDow} />
        </div>
      )}
      <div className="sc-times">
        <label className="sc-card sc-card--time">
          <span className="sc-card__label">시작</span>
          <span className="sc-card__value sc-card__value--sm">{start}</span>
          <input type="time" className="sc-card__native" aria-label="시작" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className={`sc-card sc-card--time${start >= end ? ' sc-card--error' : ''}`}>
          <span className="sc-card__label">종료</span>
          <span className="sc-card__value sc-card__value--sm">{end}</span>
          <input type="time" className="sc-card__native" aria-label="종료" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      {start >= end && <p className="form-field__error">종료는 시작 뒤여야 해요</p>}
      {kind === 'EXAM' && <Notice tone="info" icon="info">시험이 있는 주는 가용 시간을 줄여서 할 일을 덜 배정해요.</Notice>}
      {error && <Notice title="추가하지 못했어요">{error}</Notice>}
    </Screen>
  );
}
