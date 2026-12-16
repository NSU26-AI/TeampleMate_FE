// 6-5 에이전트 대화창 (팔로업·재배분·규칙 제안), 6-5b 판단 기록 (바텀시트), 6-6 에이전트 1:1 대화 (고충 접수·게시 전 확인)
import { useEffect, useRef, useState } from 'react';
// 이 화면 전용 모양(말풍선·카드·입력창·시트). 공통 global.css 규칙은 .screen 아래 선택자로 덮어써요.
import '../styles/agent.css';
import { Icon } from '../components/Icon';
import { Avatar, Button, Chip, ErrorBox, Loading, Notice, Screen, Sheet } from '../components/ui';
import { ApiError, errorMessage } from '../api/client';
import type * as T from '../api/types';
import {
  isMock,
  myMemberId,
  useApproval,
  useCastBallot,
  useDemoAdvance,
  useDemoNext,
  useMembers,
  useMessages,
  useMyComplaints,
  usePrivateMessages,
  useRespondApproval,
  useRoom,
  useSendMessage,
  useSendPrivate,
  useTrace,
  useVotes,
} from '../data/hooks';
import { formatDayTime, formatDayWithWeekday, formatTime, nowIso } from '../lib/date';
import { closesLabel, complaintCategoryLabel, complaintStatusText, isStepRejected, publishTimeText, reviewReasonLabel, traceSubtitle, voteBadges } from '../lib/agentView';
import { navigate } from '../router';
import { avatarTone } from './Rooms';

// 투표가 아닌 에이전트 메시지의 칩 글자. BE MessageKind는 CHAT·FOLLOWUP·ASSIGNMENT·VOTE·APPROVAL_CARD·SUMMARY·PRIVATE_REPLY예요.
// 재배분·규칙 투표는 모두 kind=VOTE + voteId라서 칩 글자와 색은 투표(Vote.kind)로 정해요(voteBadges).
// MEETING_PROPOSAL은 BE 메시지 종류가 아니에요(다음 회의 제안 F-12는 P1이라 시연용 데이터에만 있고, 아직 건드리지 않아요).
const KIND_LABEL: Record<string, string> = {
  FOLLOWUP: '팔로업',
  MEETING_PROPOSAL: '다음 회의 제안',
  SUMMARY: '요약',
};

function Composer({ placeholder, onSend, busy }: { placeholder: string; onSend: (text: string) => Promise<unknown>; busy: boolean }) {
  const [text, setText] = useState('');
  const send = async () => {
    const t = text.trim();
    if (!t) return;
    await onSend(t);
    setText('');
  };
  return (
    <form className="composer" onSubmit={(e) => (e.preventDefault(), send())}>
      <input className="field" value={text} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="composer__send" aria-label="보내기" disabled={busy || !text.trim()}>
        {/* 시안의 보내기 버튼은 꺾쇠(>)가 아니라 오른쪽 화살표(→)라 공통 아이콘 대신 직접 그려요. */}
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>
    </form>
  );
}

function AgentHeader({ title, sub }: { title: string; sub: string }) {
  return (
    // 시안: 검은 둥근 사각형 "AI" 아바타 + 왼쪽 정렬된 제목(큰 글씨)·부제(작은 회색 글씨).
    <span className="agent-head">
      <span className="agent-head__ai" aria-hidden="true">AI</span>
      <span className="agent-head__text">
        <strong>{title}</strong>
        <span>{sub}</span>
      </span>
    </span>
  );
}

// ── 6-5 ───────────────────────────────────────────────
export function AgentRoom({ roomId }: { roomId: string }) {
  const room = useRoom(roomId);
  const members = useMembers(roomId);
  const messages = useMessages(roomId);
  const votes = useVotes(roomId);
  const send = useSendMessage(roomId);
  const demo = useDemoAdvance(roomId);
  const demoNext = useDemoNext(roomId);
  const [traceFor, setTraceFor] = useState<T.Message | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 데모 시간 이동 결과(성공이면 이동한 시각, 실패면 이유)
  const [demoNote, setDemoNote] = useState<{ ok: boolean; text: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  // 새 메시지가 오면 맨 아래로. 효과 함수가 값을 반환하면 React가 정리 함수로 착각하므로 중괄호로 감싸 반환하지 않아요.
  // 투표 카드는 메시지가 먼저 오고 투표 정보(votes)가 나중에 와서 카드가 그려지며 높이가 늘어나요.
  // 메시지 개수만 보면 그 뒤에 스크롤이 맨 아래로 가지 않아 새 카드가 화면 밖에 남아서, 투표 개수도 함께 봐요.
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.data?.length, votes.data?.length]);
  const list = messages.data ?? [];
  let lastDay = '';
  // 팔로업 답장 연결: BE는 replyToMessageId가 있어야 이 글을 팔로업의 첫 답장으로 기록하고 답장 분류(막힘·완료 등)를 시작해요.
  // 값이 없으면 그냥 대화로만 저장돼 재배분이 시작되지 않아요.
  // 메시지 응답에는 "이 질문이 누구에게 간 것인지"가 없고(BE MessageResponse 확인), 질문 문장에도 이름이 항상 들어가진 않아요.
  // 그래서 이름으로 추정하지 않고, 최근 팔로업 질문을 새것부터 하나씩 붙여 보내요.
  // BE ReplyService는 대상이 아닌 사람이 답하면 아무것도 저장하지 않고 403만 돌려주고, 이미 답한 질문에 다시 답하면 평범한 대화로 저장해요.
  // 그래서 403이면 다음 질문으로 넘어가고, 모두 403이면(내게 온 질문이 없으면) 그냥 대화로 보내요.
  const me = members.data?.find((x) => x.id === myMemberId(roomId));
  // A089(데모 시간 이동)는 방장만 할 수 있어요(아니면 403). 처음부터 방장에게만 버튼을 보여요.
  const isOwner = me?.role === 'OWNER';
  const followupCandidates = list.filter((m) => m.kind === 'FOLLOWUP').slice(-5).reverse();
  const sendMessage = async (text: string) => {
    for (const q of followupCandidates) {
      try {
        return await send.mutateAsync({ text, replyToMessageId: q.id });
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 403)) throw e;
      }
    }
    return send.mutateAsync({ text });
  };
  return (
    <Screen
      title={<AgentHeader title="팀플메이트" sub={`${room.data?.name ?? ''} · 팀원 ${members.data?.length ?? 0}`} />}
      back={`/rooms/${roomId}`}
      nav={{ roomId, active: 'agent' }}
      footer={
        <>
          {/* 6-6(1:1 대화)으로 가는 입구. 시안 6-5에는 입구가 그려져 있지 않아, 가장 눈에 덜 띄고 대화 입력과 가까운 입력창 바로 위 글자 버튼으로 뒀어요. */}
          <button type="button" className="agent-private-link" onClick={() => navigate(`/rooms/${roomId}/agent/private`)}>
            <Icon name="lock" size={14} strokeWidth={2.2} /> 1:1 대화
            <span>나와 에이전트만 볼 수 있어요</span>
          </button>
          <Composer placeholder="팀플메이트에게 답하기" busy={send.isPending} onSend={(text) => sendMessage(text).catch((e) => setError(errorMessage(e)))} />
        </>
      }
    >
      {/* 데모 방 전용 시간 이동. 헤더 오른쪽에 두면 가운데 제목과 겹쳐서 본문 맨 위 한 줄로 뺐어요. */}
      {room.data?.isDemo && isOwner && (
        <div className="demo-strip">
          <span>데모 방</span>
          <Button
            variant="secondary"
            small
            icon="clock"
            disabled={demo.isPending || demoNext.isPending}
            onClick={() => {
              setDemoNote(null);
              demo.mutate(3, {
                // 응답 DemoResult: roomNow(이동한 뒤의 방 시각), triggerCount(그 사이 실행된 트리거 수)
                onSuccess: (r) => setDemoNote({ ok: true, text: `3일 뒤(${formatDayTime(r.roomNow)})로 이동했어요. 그동안 에이전트가 ${r.triggerCount}건 실행됐어요.` }),
                // 일반 방(404)·방장 아님(403)·서버에서 데모가 꺼진 경우를 사용자에게 알려요.
                onError: (e) => setDemoNote({ ok: false, text: errorMessage(e) }),
              });
            }}
          >
            3일 뒤로
          </Button>
          {/* 다음 예정 상황(투표 마감·할 일 마감 이틀 전·마감·정기 점검)의 시각으로 바로 이동해요. 두 버튼 중 하나가 진행 중이면 둘 다 잠가요. */}
          <Button
            variant="secondary"
            small
            icon="clock"
            disabled={demo.isPending || demoNext.isPending}
            onClick={() => {
              setDemoNote(null);
              demoNext.mutate(undefined, {
                onSuccess: (r) => {
                  // eventKind가 null이면 건너뛸 예정이 없어 시각이 움직이지 않은 거라, 실패가 아닌 안내로 보여줘요.
                  if (!r.eventKind) return setDemoNote({ ok: true, text: '지금은 건너뛸 예정된 상황이 없어요.' });
                  // 정기 점검은 고충 유무가 드러나지 않게 "정기 점검"으로만 부르고, 문구에 내용을 더하지 않아요.
                  const where = {
                    VOTE_CLOSE: '투표 마감 시각',
                    TASK_DUE_SOON: '할 일 마감 이틀 전',
                    TASK_OVERDUE: '할 일 마감 시각',
                    // 담당자가 있는 위험한 할 일이 있어 에이전트가 팔로업을 보낼 시각(다음 정각 또는 다음 날 0시)
                    TASK_RISKY: '에이전트가 위험한 할 일을 확인할 시각',
                    SCHEDULED_CHECK: '정기 점검 시각',
                  }[r.eventKind] ?? '다음 예정 시각'; // 서버가 새 종류를 추가해도 'undefined'가 보이지 않게 해요
                  setDemoNote({ ok: true, text: `${where}(${formatDayTime(r.roomNow)})으로 이동했어요. 그동안 에이전트가 ${r.triggerCount}건 실행됐어요.` });
                },
                onError: (e) => setDemoNote({ ok: false, text: errorMessage(e) }),
              });
            }}
          >
            다음 상황으로
          </Button>
        </div>
      )}
      {demoNote && <Notice tone={demoNote.ok ? 'ok' : 'warn'} title={demoNote.ok ? '시간을 옮겼어요' : '옮기지 못했어요'}>{demoNote.text}</Notice>}
      {messages.isError && <ErrorBox message={errorMessage(messages.error)} onRetry={() => messages.refetch()} />}
      {!messages.data && !messages.isError && <Loading />}
      {error && <Notice title="보내지 못했어요">{error}</Notice>}
      <div className="chat">
        {list.map((m) => {
          const day = formatDayWithWeekday(m.createdAt);
          const showDay = day !== lastDay;
          lastDay = day;
          const mine = m.senderKind === 'MEMBER' && m.senderMemberId === myMemberId(roomId);
          const vote = m.voteId ? votes.data?.find((v) => v.id === m.voteId) : undefined;
          return (
            <div key={m.id}>
              {showDay && <div className="chat__day">{day}</div>}
              {m.senderKind === 'MEMBER' ? (
                <div className={`bubble-row${mine ? ' bubble-row--me' : ''}`}>
                  {!mine && <Avatar name={members.data?.find((x) => x.id === m.senderMemberId)?.nickname ?? '?'} size={26} tone={avatarTone(m.senderMemberId ?? '')} />}
                  <p className={`bubble${mine ? ' bubble--me' : ''}`}>{m.body}</p>
                  <span className="bubble-time">{formatTime(m.createdAt)}</span>
                </div>
              ) : (
                <AgentMessage roomId={roomId} message={m} vote={vote} members={members.data} onTrace={() => setTraceFor(m)} />
              )}
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <TraceSheet roomId={roomId} message={traceFor} onClose={() => setTraceFor(null)} />
    </Screen>
  );
}

function AgentMessage({ roomId, message: m, vote, members, onTrace }: { roomId: string; message: T.Message; vote?: T.Vote; members?: T.Member[]; onTrace: () => void }) {
  const cast = useCastBallot(roomId);
  // 투표 실패(마감 후 투표, 네트워크 오류 등)를 카드 안에 알려요. 조용히 사라지면 눌렀는데 아무 일도 없는 것처럼 보여요.
  const [castError, setCastError] = useState<string | null>(null);
  const target = m.kind === 'FOLLOWUP' ? members?.find((x) => m.body.startsWith(x.nickname)) : undefined;
  // 칩: 투표 카드는 투표 종류(재배분/규칙)로, 그 밖의 메시지는 메시지 종류로 정해요.
  const badges = vote ? voteBadges(vote) : undefined;
  const label = badges?.label ?? KIND_LABEL[m.kind];
  const chipText = `${label ?? ''}${target ? ` · ${target.nickname}님에게` : ''}`;
  // 팔로업·일반 메시지는 카드 없이 "흰 말풍선" 하나로 보여요(시안 6-5 맨 위). 투표(voteId가 있는 메시지)와 회의 제안은 카드예요.
  const plain = !m.voteId && m.kind !== 'MEETING_PROPOSAL';
  // 판단 기록 링크는 BE가 traceAvailable=true로 준 메시지에만 만들어요. 규칙 투표 메시지는 BE가 일부러 false로 둬요(고충 출처 추측 방지).
  const traceLink = m.traceAvailable && (
    <button type="button" className="agent-trace" onClick={onTrace}>
      판단 기록 <Icon name="chevron-right" size={12} strokeWidth={2.4} />
    </button>
  );
  if (plain) {
    return (
      <div className="agent-msg">
        {label && <span className="agent-msg__label"><Chip tone="primary">{chipText}</Chip></span>}
        <p className="agent-msg__bubble">{m.body}</p>
        {traceLink}
      </div>
    );
  }
  return (
    <div className="agent-msg">
      <div className="agent-msg__card card">
        <div className="row row--between">
          <span className="row" style={{ gap: 6 }}>
            {label && <Chip tone={badges?.tone ?? 'primary'}>{chipText}</Chip>}
          </span>
          {/* 규칙 투표는 BE가 검토 에이전트 통과 기록이 있어야만 열어서(RulePublishPolicy), 이 칩은 게시된 규칙 투표에서는 사실이에요. */}
          {badges?.reviewed && <Chip tone="ok">검토 에이전트 통과</Chip>}
          {vote?.kind === 'REASSIGN' && (
            <span className="agent-msg__meta">
              {/* 분모는 활성 팀원 수예요. BE VoteService.open이 방의 활성 팀원 전원(담당자 포함)을 투표 자격자로 넣어요.
                  VoteResponse에는 대상 수 필드가 없어 팀원 수로 세요(BE에 대상 수 필드가 생기면 교체). */}
              {vote.options.reduce((a, o) => a + o.count, 0)} / {members ? `${members.filter((x) => x.status === 'ACTIVE').length}명` : '–'} 응답 · {closesLabel(vote.closesAt, nowIso())}
            </span>
          )}
        </div>
        {/* 회의 제안은 본문 오른쪽에 "회의 시간 찾기" 알약 버튼이 나란히 놓여요. */}
        <div className={m.kind === 'MEETING_PROPOSAL' ? 'agent-msg__split' : undefined}>
          <p className="agent-msg__body">{m.body}</p>
          {m.kind === 'MEETING_PROPOSAL' && (
            <button type="button" className="agent-pill" onClick={() => navigate(`/rooms/${roomId}/meetings/new`)}>회의 시간 찾기</button>
          )}
        </div>
        {vote && (
          <div className="vote">
            <ul className="list">
              {vote.options.map((o) => {
                const on = vote.myOptionId === o.id;
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      className={`vote__opt${on ? ' vote__opt--on' : ''}`}
                      aria-pressed={on}
                      onClick={() => {
                        setCastError(null);
                        cast.mutate({ voteId: vote.id, optionId: o.id }, { onError: (e) => setCastError(errorMessage(e)) });
                      }}
                      disabled={cast.isPending || vote.status !== 'OPEN'}
                    >
                      <span className="grow">{o.label}</span>
                      {o.count > 0 && <span className="num small">{o.count}표</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            {castError && <Notice title="투표하지 못했어요">{castError}</Notice>}
            {/* 규칙 제안의 익명성 안내. 서버 값이 아니라 고정 문구라 실제 서버에서도 항상 보여요(시안 6-5). */}
            {vote.kind === 'TEAM_RULE' && <p className="agent-msg__note">팀 전체 데이터로 만든 제안이에요. 작성자는 표시되지 않아요.</p>}
          </div>
        )}
      </div>
      {traceLink}
    </div>
  );
}

// ── 6-5b ──────────────────────────────────────────────
/** 판단 기록(A078) 바텀시트. message는 "판단 기록" 링크를 누른 메시지예요(부제의 날짜·시각에 써요). 6-5와 6-6이 함께 써요. */
function TraceSheet({ roomId, message, onClose }: { roomId: string; message: T.Message | null; onClose: () => void }) {
  const trace = useTrace(roomId, message?.id ?? null);
  const t = trace.data;
  return (
    <Sheet open={message !== null} onClose={onClose} title="판단 기록">
      {trace.isError && <ErrorBox message={errorMessage(trace.error)} onRetry={() => trace.refetch()} />}
      {!t && !trace.isError && <Loading />}
      {t && message && (
        <>
          {/* 시안: "규칙 제안 · 11/27 21:00 · 에이전트가 거친 순서예요". trigger 원문(enum) 대신 한국어 라벨을 써요. */}
          <p className="trace-sub">{traceSubtitle(t.trigger, message.createdAt)}</p>
          <ol className="trace">
            {t.steps.map((s) => {
              // 실패 판정은 BE가 주는 resultSummary("성공" 또는 "거절: 코드")로만 해요. reasonSummary 문장을 추측하지 않아요.
              const rejected = isStepRejected(s);
              return (
                <li key={s.sequence} className={`trace__item${rejected ? ' trace__item--warn' : ''}`}>
                  <span className="trace__dot" aria-hidden="true">
                    <Icon name={rejected ? 'x' : 'check'} size={13} strokeWidth={3} />
                  </span>
                  <span className="stack" style={{ gap: 0 }}>
                    <strong className={/^[a-z_]+$/.test(s.tool) ? 'mono' : undefined}>{s.tool}</strong>
                    <span>{s.reasonSummary}{rejected ? ` · ${s.resultSummary}` : ''}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          {/* 최종 행동과 검토 결과(PRD F-14·F-20: 판단 기록에 검토 통과/실패와 이유가 남는다). review가 null이면(검토 없음, 또는 고충에서 나온 제안) 줄을 만들지 않아요. */}
          <div className="trace-result">
            <p><strong>최종 행동</strong> {t.finalAction}</p>
            {t.review && (
              <p className={t.review.passed ? 'trace-result--ok' : 'trace-result--warn'}>
                <strong>검토 에이전트</strong> {t.review.passed ? '통과' : `반려 · ${reviewReasonLabel(t.review.reasonCategory)}`}
              </p>
            )}
          </div>
          <p className="trace-foot">고충 원문과 이름은 판단 기록에도 남기지 않아요.</p>
        </>
      )}
    </Sheet>
  );
}

// ── 6-6 ───────────────────────────────────────────────
export function AgentPrivate({ roomId }: { roomId: string }) {
  const room = useRoom(roomId);
  const messages = usePrivateMessages(roomId);
  const complaints = useMyComplaints(roomId);
  const send = useSendPrivate(roomId);
  const [traceFor, setTraceFor] = useState<T.Message | null>(null);
  // 답해야 하는 승인 카드: A074 응답에 approvalId가 있으면(기한 안의 PENDING만 와요) 그것을, 없으면 가장 최근에 받은 확인 카드를 써요.
  // 목록은 오래된 순이라 마지막이 가장 최근이에요(예전에는 find로 가장 오래된 카드를 골랐어요).
  const approvalId = complaints.data?.find((c) => c.approvalId)?.approvalId ?? messages.data?.filter((m) => m.approvalId).at(-1)?.approvalId ?? null;
  const approval = useApproval(roomId, approvalId);
  const respond = useRespondApproval(roomId);
  const [error, setError] = useState<string | null>(null);
  const a = approval.data;
  // 게시 시각은 방 설정의 고충 처리 시각이에요(기본 21:00). Approval.expiresAt은 "응답 기한"이라 다른 값이에요.
  const batchTime = room.data?.complaintBatchTime ?? '21:00';
  const now = nowIso();
  const expired = a ? Date.parse(a.expiresAt) <= Date.parse(now) : false;
  const decide = async (decision: 'APPROVE' | 'REJECT') => {
    if (!a) return;
    setError(null);
    try {
      await respond.mutateAsync({ approval: a, decision });
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <Screen
      title={<AgentHeader title="에이전트 1:1" sub="나와 에이전트만 볼 수 있어요" />}
      back={`/rooms/${roomId}/agent`}
      right={<Chip tone="ok">비공개</Chip>}
      footer={<Composer placeholder="에이전트에게 말하기" busy={send.isPending} onSend={(text) => send.mutateAsync({ text }).catch((e) => setError(errorMessage(e)))} />}
    >
      <Notice tone="ai" icon="lock">다른 팀원에게 보이지 않아요. 원문은 팀에 전달되지 않아요.</Notice>
      {/* 내 고충 처리 상태(A074). 원문은 응답에 없고, 분류 이름과 상태 문구만 보여요. */}
      {complaints.data && complaints.data.length > 0 && (
        <section className="complaint-status" aria-label="내 고충 상태">
          <strong className="complaint-status__title">내 고충 상태</strong>
          {complaints.data.slice(0, 3).map((c) => {
            const st = complaintStatusText(c, batchTime);
            return (
              <div key={c.id} className="complaint-status__item">
                <span className="chips">
                  <Chip tone="outline">{complaintCategoryLabel(c.category)}</Chip>
                  <Chip tone={st.tone}>{st.label}</Chip>
                </span>
                <p className="agent-msg__note">{st.detail}</p>
              </div>
            );
          })}
        </section>
      )}
      {messages.isError && <ErrorBox message={errorMessage(messages.error)} onRetry={() => messages.refetch()} />}
      {!messages.data && !messages.isError && <Loading />}
      {messages.data && messages.data.length === 0 && !a && <p className="muted small center">아직 나눈 1:1 대화가 없어요. 하고 싶은 말을 적어 주세요.</p>}
      {approvalId && approval.isError && <ErrorBox message={errorMessage(approval.error)} onRetry={() => approval.refetch()} />}
      <div className="chat">
        {messages.data?.map((m) =>
          m.senderKind === 'MEMBER' ? (
            <div key={m.id} className="bubble-row bubble-row--me">
              <p className="bubble bubble--me">{m.body}</p>
              <span className="bubble-time">{formatTime(m.createdAt)}</span>
            </div>
          ) : (
            <div key={m.id} className="agent-msg">
              <p className="agent-msg__bubble">{m.body}</p>
              {m.approvalId && isMock && (
                <div className="agent-msg__card card data-check">
                  <Chip tone="primary">데이터 확인</Chip>
                  <span className="data-check__row"><i className="data-check__ok"><Icon name="check" size={11} strokeWidth={3.2} /></i>최근 3회 회의 평균 시작 20분 지연</span>
                  <span className="data-check__row"><i className="data-check__ok"><Icon name="check" size={11} strokeWidth={3.2} /></i>밀린 할 일 1건</span>
                </div>
              )}
              {/* 1:1 메시지도 본인 것은 판단 기록을 열 수 있어요(A078). BE가 traceAvailable=true로 준 메시지에만 링크를 만들어요. */}
              {m.traceAvailable && (
                <button type="button" className="agent-trace" onClick={() => setTraceFor(m)}>
                  판단 기록 <Icon name="chevron-right" size={12} strokeWidth={2.4} />
                </button>
              )}
            </div>
          ),
        )}
        {a && (
          <div className="agent-msg">
            <div className="agent-msg__card card card--approval">
              <span className="agent-msg__label"><Chip tone="warn">게시 전 확인</Chip></span>
              <p className="agent-msg__body agent-msg__body--title">이렇게 팀에 올릴게요. 괜찮아요?</p>
              <blockquote className="quote">
                {a.text}
                <span className="chips" style={{ marginTop: 8 }}>{a.options.map((o) => <Chip key={o} tone="outline">{o}</Chip>)}</span>
              </blockquote>
              <span className="approval-checks">
                <span><i className="data-check__ok"><Icon name="check" size={11} strokeWidth={3.2} /></i>이름·말투 없음</span>
                <span><i className="data-check__ok"><Icon name="check" size={11} strokeWidth={3.2} /></i>검토 에이전트 통과</span>
              </span>
              {a.status === 'PENDING' ? (
                <>
                  <p className="agent-msg__note">승인하면 {publishTimeText(batchTime, now)}에 이름 없이 팀 대화창에 올려요.</p>
                  <p className="agent-msg__note">{expired ? '답할 수 있는 시간이 지났어요.' : `${formatDayTime(a.expiresAt)}까지 답해 주세요.`}</p>
                  <div className="btn-row approval-btns">
                    <Button variant="secondary" small onClick={() => decide('REJECT')} disabled={respond.isPending}>올리지 않기</Button>
                    <Button small onClick={() => decide('APPROVE')} disabled={respond.isPending}>이렇게 올리기</Button>
                  </div>
                </>
              ) : (
                <Chip tone={a.status === 'APPROVED' ? 'ok' : 'gray'}>{a.status === 'APPROVED' ? `다음 고충 처리 시각(${batchTime})에 올릴게요` : a.status === 'REJECTED' ? '올리지 않았어요' : '시간이 지나 올리지 않았어요'}</Chip>
              )}
            </div>
          </div>
        )}
      </div>
      {error && <Notice title="처리하지 못했어요">{error}</Notice>}
      <p className="agent-foot">괴롭힘처럼 심각한 일은 교수님이나 학교 상담센터에 직접 알려 주세요.</p>
      <TraceSheet roomId={roomId} message={traceFor} onClose={() => setTraceFor(null)} />
    </Screen>
  );
}
