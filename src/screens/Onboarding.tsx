// 1-1 카카오 로그인, 2-1 ~ 2-5 시간표 등록·수업 외 일정
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { Avatar, Button, Card, Chip, ErrorBox, Field, Loading, Notice, Ring, Screen, Segmented } from '../components/ui';
import { api } from '../api/endpoints';
<<<<<<< HEAD
import { USE_MOCK, errorMessage, refreshAccessToken } from '../api/client';
import type * as T from '../api/types';
import { extras, readTimetable, useAddScheduleEvent, useConfirmTimetable, useScheduleEvents, useTimetableDraftQuery } from '../data/hooks';
=======
import { USE_MOCK, errorMessage } from '../api/client';
import type * as T from '../api/types';
import { TIMETABLE_DRAFT_KEY, extras, readTimetable, useAddScheduleEvent, useConfirmTimetable, useScheduleEvents, useTimetable, useTimetableById } from '../data/hooks';
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
import { formatDayWithWeekday, formatFullDate, fromDateInput } from '../lib/date';
import { navigate } from '../router';

/** 3-4에서 초대 링크로 들어왔다가 로그인하러 간 경우, 로그인 뒤 그 방으로 돌아가요. */
export const PENDING_INVITE_KEY = 'tm.pendingInvite';

// ── 1-1 ───────────────────────────────────────────────
<<<<<<< HEAD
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
=======
export function Login() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  const start = async () => {
    setError(null);
    setBusy(true);
    try {
      if (USE_MOCK) {
<<<<<<< HEAD
        navigate(afterLoginPath(), { replace: true });
        return;
      }
      const { authorizeUrl } = await api.kakaoAuthorizeUrl();
      // assign이 아니라 replace: 카카오에서 돌아온 뒤 뒤로 가기를 눌러도 로그인 화면으로 돌아오지 않게 해요.
      window.location.replace(authorizeUrl);
=======
        const invite = sessionStorage.getItem(PENDING_INVITE_KEY);
        navigate(invite ? `/invite/${invite}` : extras.firstLogin() ? '/profile' : '/');
        return;
      }
      const { authorizeUrl } = await api.kakaoAuthorizeUrl();
      window.location.assign(authorizeUrl);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  return (
    <Screen bare footer={
      <div className="stack" style={{ gap: 12 }}>
<<<<<<< HEAD
        <Button variant="kakao" icon="chat" onClick={start} disabled={busy || checking}>카카오로 시작하기</Button>
=======
        <Button variant="kakao" icon="chat" onClick={start} disabled={busy}>카카오로 시작하기</Button>
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
        <p className="muted small center">시작하면 이용약관과 개인정보 처리방침에 동의하는 것으로 봐요.</p>
      </div>
    }>
      <div className="login">
        <span className="blob blob--tr" aria-hidden="true" />
        <span className="blob blob--ml" aria-hidden="true" />
        <span className="blob blob--br" aria-hidden="true" />
        <h1 className="login__title">반가워요!<br />카카오로 바로 시작해요</h1>
        <p className="login__desc">따로 가입할 필요 없어요. 초대 링크로 들어왔다면 로그인 후 바로 그 방에 참여해요.</p>
        {error && <Notice title="로그인을 시작하지 못했어요">{error}</Notice>}
        <div className="login__art" aria-hidden="true">
          <div className="login-preview">
            <div className="row" style={{ gap: 8 }}>
              <Avatar name="A" tone="ai" size={34} />
              <div className="login-preview__lines"><i style={{ width: 125 }} /><i style={{ width: 78 }} /></div>
            </div>
            <div className="login-preview__bubble"><i style={{ width: 70 }} /><i style={{ width: 131 }} /></div>
            <div className="avatars">
              <Avatar name="민영" size={28} />
              <Avatar name="지훈" size={28} tone="gray" />
              <Avatar name="서연" size={28} tone="gray" />
            </div>
          </div>
        </div>
      </div>
    </Screen>
  );
}

// ── 시간표 편집 상태 (2-3 ↔ 2-4가 같은 초안을 봐요) ─────────────
function useTimetableDraft() {
  const qc = useQueryClient();
<<<<<<< HEAD
  // 방금 읽은 초안(작업 결과)을 보여줘요. 백엔드의 current는 확정된 시간표만 돌려줘요.
  const tt = useTimetableDraftQuery();
  const update = (fn: (events: T.ScheduleEvent[]) => T.ScheduleEvent[]) =>
    qc.setQueriesData<T.Timetable>({ queryKey: ['timetable-draft'] }, (old) => (old ? { ...old, events: fn(old.events) } : old));
=======
  // 실제 API에서는 읽기 작업이 만든 초안(DRAFT)을 ID로 불러요. 확정 전에는 A013(current)이 항상 404예요.
  // 초안 ID가 없으면(직접 입력, 시연 데이터) 확정된 시간표를 그대로 써요.
  const draftId = USE_MOCK ? null : sessionStorage.getItem(TIMETABLE_DRAFT_KEY);
  const draft = useTimetableById(draftId);
  const current = useTimetable(draftId === null);
  const tt = draftId !== null ? draft : current;
  const key = draftId !== null ? ['timetable', 'draft', draftId] : ['timetable'];
  const update = (fn: (events: T.ScheduleEvent[]) => T.ScheduleEvent[]) =>
    qc.setQueryData<T.Timetable>(key, (old) => (old ? { ...old, events: fn(old.events) } : old));
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
=======
        sessionStorage.removeItem(TIMETABLE_DRAFT_KEY); // 이전에 읽은 초안이 남아 있으면 지워요
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
          <Button variant="ghost" onClick={() => navigate('/timetable/review?manual=1')}>사진 없이 직접 입력할게요</Button>
        </div>
      }
    >
      <Field label="학기">
        <div className="field field--static">{SEMESTER}</div>
      </Field>
      <Card className="upload-card">
        <div className="upload-card__thumb" aria-hidden="true">
          {preview ? <img src={preview} alt="" /> : <Icon name="image" size={28} />}
        </div>
        <div className="upload-card__info">
          <Chip tone="ok" icon="check">{file || demo ? '선택됨' : '사진 없음'}</Chip>
          <strong className="ellipsis">{file?.name ?? (demo ? 'everytime_2026_2.png' : '에브리타임 시간표 캡처')}</strong>
          <span className="muted small">{file ? `${dims}${dims ? ' · ' : ''}${Math.round(file.size / 1024)}KB` : demo ? '1170 × 2532 · 812KB' : 'PNG · JPG'}</span>
          {(file || demo) && <button type="button" className="link-btn" onClick={() => albumRef.current?.click()}>다른 사진 고르기</button>}
        </div>
      </Card>
      <div className="btn-row">
        <Button variant="secondary" icon="camera" onClick={() => camRef.current?.click()}>카메라</Button>
        <Button variant="secondary" icon="image" onClick={() => albumRef.current?.click()}>앨범</Button>
      </div>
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
export function TimetableReading() {
  const [pct, setPct] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const cancelled = useRef(false);
  useEffect(() => {
    cancelled.current = false;
    const fileId = sessionStorage.getItem('tm.timetableFile') ?? '';
    readTimetable(fileId, (p) => !cancelled.current && setPct(p))
      .then((job) => {
        if (cancelled.current) return;
        if (job && job.status === 'FAILED') setError(job.manualEntryAvailable ? '사진을 읽지 못했어요. 직접 입력할 수 있어요.' : '사진을 읽지 못했어요. 다른 사진으로 다시 해주세요.');
<<<<<<< HEAD
        else navigate('/timetable/review', { replace: true });
=======
        else {
          // 읽기 작업이 만든 시간표 초안 ID(A010 resourceId)를 기억해 두면 2-3 화면이 그 초안을 불러와요.
          if (job?.resourceId) sessionStorage.setItem(TIMETABLE_DRAFT_KEY, job.resourceId);
          navigate('/timetable/review', { replace: true });
        }
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      })
      .catch((e) => !cancelled.current && setError(errorMessage(e)));
    return () => { cancelled.current = true; };
  }, []);
  const stage = pct < 15 ? 0 : pct < 45 ? 1 : pct < 85 ? 2 : 3;
  const steps = [
    { label: '사진 올리기', done: '완료' },
    { label: '글자 읽기', done: '수업 9개 발견' },
    { label: '수업 칸 정리', done: '완료' },
    { label: '흐린 칸 표시', done: '완료' },
  ];
  const remain = Math.max(1, Math.round(((100 - pct) / 100) * 26));
  return (
    <Screen title="시간표 읽는 중" back="/timetable/upload" steps={{ total: 3, current: 2 }} footer={<Button variant="secondary" onClick={() => ((cancelled.current = true), navigate('/timetable/upload'))}>취소</Button>}>
      {error ? (
        <>
          <Notice title="시간표를 읽지 못했어요">{error}</Notice>
          <Button variant="secondary" onClick={() => navigate('/timetable/review?manual=1')}>직접 입력하기</Button>
        </>
      ) : (
        <>
          <div className="reading">
            <Ring value={pct} size={132} stroke={10} label={<><strong className="reading__pct">{pct}%</strong><span className="muted small">약 {remain}초 남음</span></>} />
            <h2 className="reading__title">{['사진을 올리고 있어요', '글자를 읽고 있어요', '수업 칸을 정리하고 있어요', '흐린 칸을 표시하고 있어요'][stage]}</h2>
            <p className="muted center">AI가 캡처 속 과목명, 요일, 시간, 강의실을 읽어 표로 바꾸는 중이에요.</p>
          </div>
          <Card>
            <ol className="progress-steps">
              {steps.map((s, i) => (
                <li key={s.label} className={`progress-steps__item progress-steps__item--${i < stage ? 'done' : i === stage ? 'now' : 'todo'}`}>
                  <span className="progress-steps__dot" aria-hidden="true">{i < stage ? <Icon name="check" size={12} /> : null}</span>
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
const ROW = 34;
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);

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
  const save = async () => {
    setError(null);
    try {
      await confirm.mutateAsync({
        id: tt.data!.id,
        body: { version: tt.data!.version, events: events.map(({ id: _id, ...rest }) => ({ ...rest, validFrom: rest.validFrom ?? '2026-09-01', validUntil: rest.validUntil ?? '2026-12-21' })) },
      });
<<<<<<< HEAD
=======
      sessionStorage.removeItem(TIMETABLE_DRAFT_KEY); // 확정했으니 이제 확정본(current)을 써요
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
      <p className="lead">
        수업 {events.length}개를 읽었어요.{unsure.length > 0 && <> 주황 칸 {unsure.length}개는 흐려서 확인이 필요해요.</>}
      </p>
      {error && <Notice title="저장하지 못했어요">{error}</Notice>}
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
            return (
              <button
                key={e.id}
                type="button"
                className={`tt__block${isLow ? ' tt__block--low' : ''}`}
                style={{ top, height, left: `calc(22px + ${col} * (100% - 22px) / 5)`, width: 'calc((100% - 22px) / 5 - 3px)' }}
                onClick={() => navigate(`/timetable/class/${e.id}`)}
                aria-label={`${DAYS[col]} ${e.startTime} ${e.title}${isLow ? ', 확인 필요' : ''} 고치기`}
              >
                <strong>{e.title}</strong>
                {isLow ? <span className="tt__flag">확인 필요</span> : <span>{e.location}</span>}
              </button>
            );
          })}
        </div>
      </Card>
      <button type="button" className="card card--flat other-events" onClick={() => navigate('/schedule/new')}>
        <span className="other-events__icon"><Icon name="calendar" size={18} /></span>
        <span className="grow">
          <strong>수업 외 일정 {otherList.length}개</strong>
          <span className="muted small ellipsis">{otherList.map(describeOther).join(' · ') || '알바·시험처럼 바쁜 시간을 더해요'}</span>
        </span>
        <Icon name="plus" size={18} />
      </button>
    </Screen>
  );
}
function describeOther(e: T.ScheduleEvent) {
  if (e.recurrence === 'WEEKLY') return `${e.title} ${['일', '월', '화', '수', '목', '금', '토'][e.dayOfWeek ?? 0]} ${e.startTime}–${e.endTime}`;
  return `${e.startsAt ? formatDayWithWeekday(e.startsAt).split(' ')[0] : ''} ${e.title.replace(' 기말고사', ' 시험')}`;
}

// ── 2-4 ───────────────────────────────────────────────
export function TimetableClassEdit({ classId }: { classId: string }) {
  const { tt, update } = useTimetableDraft();
  const ev = tt.data?.events.find((e) => e.id === classId);
  const low = extras.lowConfidence()[classId];
  const [form, setForm] = useState<T.ScheduleEvent | null>(null);
  useEffect(() => { if (ev && !form) setForm({ ...ev, title: low?.readTitle ?? ev.title }); }, [ev, form, low]);
  if (!tt.data) return <Screen title="수업 칸 수정" back="/timetable/review"><Loading /></Screen>;
  if (!ev) return <Screen title="수업 칸 수정" back="/timetable/review"><Notice title="이 수업 칸을 찾지 못했어요" /></Screen>;
  if (!form) return <Screen title="수업 칸 수정" back="/timetable/review"><Loading /></Screen>;
  const valid = form.title.trim() && form.startTime && form.endTime && form.startTime < form.endTime;
  const done = () => {
    update((list) => list.map((e) => (e.id === classId ? { ...form, title: form.title.trim() } : e)));
    if (low) delete extras.lowConfidence()[classId];
    navigate('/timetable/review');
  };
  const remove = () => {
    update((list) => list.filter((e) => e.id !== classId));
    if (low) delete extras.lowConfidence()[classId];
    navigate('/timetable/review');
  };
  return (
    <Screen
      title="수업 칸 수정"
      back="/timetable/review"
      right={low ? <Chip tone="warn">AI 확신도 {low.confidence}%</Chip> : undefined}
      footer={
        <div className="btn-row">
          <Button variant="secondary" icon="trash" onClick={remove}>삭제</Button>
          <Button onClick={done} disabled={!valid}>저장</Button>
        </div>
      }
    >
      {low && (
        <Card className="crop">
          <span className="muted small">원본 캡처 일부</span>
          <div className="crop__img" aria-hidden="true">
            <span className="crop__blur">{low.readTitle}</span>
            <span className="crop__blur small">{form.location}</span>
          </div>
          <p className="small">캡처에서 이 부분이 흐리게 보였어요. 과목명과 강의실을 확인해주세요.</p>
        </Card>
      )}
      <Field label="과목명">
        <input className="field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </Field>
      <Field label="요일">
        <Segmented label="요일" options={DAYS.map((d, i) => ({ value: String(i + 1), label: d }))} value={String(form.dayOfWeek ?? 1)} onChange={(v) => setForm({ ...form, dayOfWeek: Number(v) })} />
      </Field>
      <div className="btn-row">
        <Field label="시작">
          <input type="time" className="field" value={form.startTime} step={1800} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
        </Field>
        <Field label="종료" error={form.startTime && form.endTime && form.startTime >= form.endTime ? '종료는 시작 뒤여야 해요' : undefined}>
          <input type="time" className="field" value={form.endTime} step={1800} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
        </Field>
      </div>
      <Field label="강의실">
        <input className="field" value={form.location ?? ''} onChange={(e) => setForm({ ...form, location: e.target.value })} />
      </Field>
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
  return (
    <Screen title="수업 외 일정 추가" back="/timetable/review" footer={<Button onClick={submit} disabled={!valid || add.isPending}>일정 추가</Button>}>
      <Field label="종류">
        <Segmented label="종류" options={KINDS.map((k) => ({ value: k.value, label: k.label }))} value={kind} onChange={setKind} />
      </Field>
      <Field label="제목">
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 편의점 알바" />
      </Field>
      <Field label="반복">
        <Segmented label="반복" options={[{ value: 'WEEKLY', label: '매주' }, { value: 'ONCE', label: '한 번' }]} value={rec} onChange={(v) => setRec(v as 'WEEKLY' | 'ONCE')} />
      </Field>
      {rec === 'ONCE' ? (
        <Field label="날짜" hint={date ? formatFullDate(date, true) : undefined}>
          <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      ) : (
        <Field label="요일">
          <Segmented label="요일" options={['월', '화', '수', '목', '금', '토', '일'].map((d, i) => ({ value: String((i + 1) % 7), label: d }))} value={dow} onChange={setDow} />
        </Field>
      )}
      <div className="btn-row">
        <Field label="시작">
          <input type="time" className="field" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="종료" error={start >= end ? '종료는 시작 뒤여야 해요' : undefined}>
          <input type="time" className="field" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>
      {kind === 'EXAM' && <Notice tone="info" icon="info">시험이 있는 주는 가용 시간을 줄여서 할 일을 덜 배정해요.</Notice>}
      {error && <Notice title="추가하지 못했어요">{error}</Notice>}
    </Screen>
  );
}
