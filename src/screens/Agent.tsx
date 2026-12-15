// 6-5 에이전트 대화창 (팔로업·재배분·규칙 제안), 6-5b 판단 기록 (바텀시트), 6-6 에이전트 1:1 대화 (고충 접수·게시 전 확인)
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Avatar, Button, Chip, ErrorBox, Loading, Notice, Screen, Sheet } from '../components/ui';
import { errorMessage } from '../api/client';
import type * as T from '../api/types';
import {
  extras,
  isMock,
  myMemberId,
  useApproval,
  useCastBallot,
  useDemoAdvance,
  useMembers,
  useMessages,
  usePrivateMessages,
  useRespondApproval,
  useRoom,
  useSendMessage,
  useSendPrivate,
  useTrace,
  useVotes,
} from '../data/hooks';
import { formatDayWithWeekday, formatTime } from '../lib/date';
import { navigate } from '../router';
import { avatarTone } from './Rooms';

const KIND_LABEL: Record<string, string> = {
  FOLLOWUP: '팔로업',
  REASSIGN_VOTE: '재배분 투표',
  RULE_PROPOSAL: '규칙 제안',
  MEETING_PROPOSAL: '다음 회의 제안',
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
        <Icon name="chevron-right" size={20} />
      </button>
    </form>
  );
}

function AgentHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <span className="row" style={{ gap: 8 }}>
      <Avatar name="AI" size={30} tone="ai" />
      <span className="stack" style={{ gap: 0 }}>
        <strong>{title}</strong>
        <span className="muted small" style={{ fontWeight: 400 }}>{sub}</span>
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
  const [traceFor, setTraceFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
<<<<<<< HEAD
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [messages.data?.length]);
=======
  // 중괄호 본문으로 써서 효과 함수가 값을 돌려주지 않게 해요. 화살표 식 본문이면 scrollIntoView의 반환값이
  // 정리 함수로 취급되어 "destroy is not a function"으로 화면이 죽을 수 있어요.
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.data?.length]);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  const list = messages.data ?? [];
  let lastDay = '';
  return (
    <Screen
      title={<AgentHeader title="팀플메이트" sub={`${room.data?.name ?? ''} · 팀원 ${members.data?.length ?? 0}`} />}
      back={`/rooms/${roomId}`}
      right={
        room.data?.isDemo ? (
          <Button variant="ghost" small icon="clock" onClick={() => demo.mutate(3)} disabled={demo.isPending}>데모 방 · 3일 뒤로</Button>
        ) : undefined
      }
      nav={{ roomId, active: 'agent' }}
      footer={<Composer placeholder="팀플메이트에게 답하기" busy={send.isPending} onSend={(text) => send.mutateAsync({ text }).catch((e) => setError(errorMessage(e)))} />}
    >
      {messages.isError && <ErrorBox message={errorMessage(messages.error)} onRetry={() => messages.refetch()} />}
      {!messages.data && !messages.isError && <Loading />}
<<<<<<< HEAD
=======
      {messages.data && list.length === 0 && <p className="muted small center">아직 에이전트와 나눈 대화가 없어요.</p>}
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      {error && <Notice title="보내지 못했어요">{error}</Notice>}
      <div className="chat">
        {list.map((m) => {
          const day = formatDayWithWeekday(m.createdAt);
          const showDay = day !== lastDay;
          lastDay = day;
<<<<<<< HEAD
          const mine = m.senderKind === 'MEMBER' && m.senderMemberId === myMemberId(roomId);
=======
          const mine = m.senderKind === 'MEMBER' && m.senderMemberId === myMemberId();
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
                <AgentMessage roomId={roomId} message={m} vote={vote} members={members.data} onTrace={() => setTraceFor(m.id)} />
              )}
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <TraceSheet roomId={roomId} messageId={traceFor} onClose={() => setTraceFor(null)} />
    </Screen>
  );
}

function AgentMessage({ roomId, message: m, vote, members, onTrace }: { roomId: string; message: T.Message; vote?: T.Vote; members?: T.Member[]; onTrace: () => void }) {
  const cast = useCastBallot(roomId);
  const target = m.kind === 'FOLLOWUP' ? members?.find((x) => m.body.startsWith(x.nickname)) : undefined;
  const label = KIND_LABEL[m.kind];
  return (
    <div className="agent-msg">
      <Avatar name="AI" size={28} tone="ai" />
      <div className="agent-msg__card card">
        <div className="row row--between">
          <span className="row" style={{ gap: 6 }}>
            {label && <Chip tone={m.kind === 'RULE_PROPOSAL' ? 'ai' : m.kind === 'REASSIGN_VOTE' ? 'warn' : 'primary'}>{label}{target ? ` · ${target.nickname}님에게` : ''}</Chip>}
            {m.kind === 'RULE_PROPOSAL' && <Chip tone="ok" icon="shield">검토 에이전트 통과</Chip>}
          </span>
          <span className="bubble-time">{formatTime(m.createdAt)}</span>
        </div>
        <p className="agent-msg__body">{m.body}</p>
        {vote && (
          <div className="vote">
            {vote.kind === 'REASSIGN' && (
              <span className="muted small">
<<<<<<< HEAD
                {vote.options.reduce((a, o) => a + o.count, 0)} / {(members?.length ?? 3) - 1}명 응답 · 오늘 {formatTime(vote.closesAt)} 마감
=======
                {vote.options.reduce((a, o) => a + o.count, 0)} / {members ? `${members.length - 1}명` : '–'} 응답 · 오늘 {formatTime(vote.closesAt)} 마감
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
              </span>
            )}
            <ul className="list">
              {vote.options.map((o) => {
                const on = vote.myOptionId === o.id;
                return (
                  <li key={o.id}>
                    <button type="button" className={`vote__opt${on ? ' vote__opt--on' : ''}`} aria-pressed={on} onClick={() => cast.mutate({ voteId: vote.id, optionId: o.id })} disabled={cast.isPending || vote.status !== 'OPEN'}>
                      <span className="grow">{o.label}</span>
                      {o.count > 0 && <span className="num small">{o.count}표</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
<<<<<<< HEAD
            {vote.kind === 'TEAM_RULE' && <p className="muted small" style={{ margin: 0 }}>{extras.ruleNote()}</p>}
=======
            {vote.kind === 'TEAM_RULE' && extras.ruleNote() && <p className="muted small" style={{ margin: 0 }}>{extras.ruleNote()}</p>}
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
          </div>
        )}
        {m.kind === 'MEETING_PROPOSAL' && (
          <Button variant="secondary" small icon="calendar" onClick={() => navigate(`/rooms/${roomId}/meetings/new`)}>회의 시간 찾기</Button>
        )}
        {m.traceAvailable && (
          <button type="button" className="link-btn small" onClick={onTrace}>
            <Icon name="info" size={12} /> 판단 기록 보기
          </button>
        )}
      </div>
    </div>
  );
}

// ── 6-5b ──────────────────────────────────────────────
function TraceSheet({ roomId, messageId, onClose }: { roomId: string; messageId: string | null; onClose: () => void }) {
  const trace = useTrace(roomId, messageId);
  return (
    <Sheet open={messageId !== null} onClose={onClose} title="판단 기록">
<<<<<<< HEAD
      {!trace.data && <Loading />}
=======
      {trace.isError && <ErrorBox message={errorMessage(trace.error)} onRetry={() => trace.refetch()} />}
      {!trace.data && !trace.isError && messageId !== null && <Loading />}
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      {trace.data && (
        <>
          <p className="muted small" style={{ marginTop: 0 }}>{trace.data.trigger}</p>
          <ol className="trace">
            {trace.data.steps.map((s) => {
              const rejected = s.reasonSummary.startsWith('반려');
              const passed = s.reasonSummary.startsWith('통과') || s.reasonSummary.includes('승인');
              return (
                <li key={s.sequence} className={`trace__item${rejected ? ' trace__item--warn' : passed ? ' trace__item--ok' : ''}`}>
                  <span className="trace__dot" aria-hidden="true">{s.sequence}</span>
                  <span className="stack" style={{ gap: 0 }}>
                    <strong className={`small${/^[a-z_]+$/.test(s.tool) ? ' mono' : ''}`}>{s.tool}</strong>
                    <span className="muted small">{s.reasonSummary}{s.resultSummary ? ` · ${s.resultSummary}` : ''}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          <Notice tone="info" icon="lock">고충 원문과 이름은 판단 기록에도 남기지 않아요. 말한 사람만 1:1 대화에서 볼 수 있어요.</Notice>
        </>
      )}
    </Sheet>
  );
}

// ── 6-6 ───────────────────────────────────────────────
export function AgentPrivate({ roomId }: { roomId: string }) {
  const messages = usePrivateMessages(roomId);
  const send = useSendPrivate(roomId);
  const approvalId = messages.data?.find((m) => m.approvalId)?.approvalId ?? null;
  const approval = useApproval(roomId, approvalId);
  const respond = useRespondApproval(roomId);
  const [error, setError] = useState<string | null>(null);
  const a = approval.data;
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
      right={<Chip tone="gray" icon="lock">비공개</Chip>}
      footer={<Composer placeholder="에이전트에게 말하기" busy={send.isPending} onSend={(text) => send.mutateAsync({ text }).catch((e) => setError(errorMessage(e)))} />}
    >
      <Notice tone="info" icon="lock">다른 팀원에게 보이지 않아요.</Notice>
<<<<<<< HEAD
      {!messages.data && <Loading />}
=======
      {messages.isError && <ErrorBox message={errorMessage(messages.error)} onRetry={() => messages.refetch()} />}
      {!messages.data && !messages.isError && <Loading />}
      {messages.data && messages.data.length === 0 && !a && <p className="muted small center">아직 나눈 1:1 대화가 없어요. 하고 싶은 말을 적어 주세요.</p>}
      {approvalId && approval.isError && <ErrorBox message={errorMessage(approval.error)} onRetry={() => approval.refetch()} />}
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      <div className="chat">
        {messages.data?.map((m) =>
          m.senderKind === 'MEMBER' ? (
            <div key={m.id} className="bubble-row bubble-row--me">
              <p className="bubble bubble--me">{m.body}</p>
              <span className="bubble-time">{formatTime(m.createdAt)}</span>
            </div>
          ) : (
            <div key={m.id} className="agent-msg">
              <Avatar name="AI" size={28} tone="ai" />
              <div className="agent-msg__card card">
                <p className="agent-msg__body">{m.body}</p>
                {m.approvalId && isMock && (
                  <div className="data-check">
                    <span className="muted small">데이터 확인</span>
                    <span className="small">· 최근 3회 회의 평균 시작 20분 늦음</span>
                    <span className="small">· 밀린 할 일 1건</span>
                  </div>
                )}
              </div>
            </div>
          ),
        )}
        {a && (
          <div className="agent-msg">
            <Avatar name="AI" size={28} tone="ai" />
            <div className="agent-msg__card card card--approval">
              <Chip tone="warn">게시 전 확인</Chip>
              <p className="agent-msg__body">이렇게 팀에 올릴게요. 괜찮아요?</p>
              <blockquote className="quote">
                {a.text}
                <span className="chips" style={{ marginTop: 8 }}>{a.options.map((o) => <Chip key={o} tone="outline">{o}</Chip>)}</span>
              </blockquote>
              <span className="row" style={{ gap: 6 }}>
                <Chip tone="ok" icon="check">이름·말투 없음</Chip>
                <Chip tone="ok" icon="shield">검토 에이전트 통과</Chip>
              </span>
              {a.status === 'PENDING' ? (
                <>
                  <p className="muted small" style={{ margin: 0 }}>승인하면 오늘 {formatTime(a.expiresAt)}에 이름 없이 팀 대화창에 올려요.</p>
                  <div className="btn-row">
                    <Button variant="secondary" small onClick={() => decide('REJECT')} disabled={respond.isPending}>올리지 않기</Button>
                    <Button small onClick={() => decide('APPROVE')} disabled={respond.isPending}>이렇게 올리기</Button>
                  </div>
                </>
              ) : (
                <Chip tone={a.status === 'APPROVED' ? 'ok' : 'gray'}>{a.status === 'APPROVED' ? `오늘 ${formatTime(a.expiresAt)}에 올릴게요` : a.status === 'REJECTED' ? '올리지 않았어요' : '시간이 지나 올리지 않았어요'}</Chip>
              )}
            </div>
          </div>
        )}
      </div>
      {error && <Notice title="처리하지 못했어요">{error}</Notice>}
      <p className="muted small center">괴롭힘처럼 심각한 일은 교수님이나 학교 상담센터에 직접 알려 주세요.</p>
    </Screen>
  );
}
