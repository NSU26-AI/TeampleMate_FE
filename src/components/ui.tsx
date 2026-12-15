import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { COMING_SOON_MESSAGE } from '../lib/messages';
import { makeQr } from '../lib/qr';
import { Icon, type IconName } from './Icon';
import { goBack, navigate } from '../router';
import { useMeetings } from '../data/hooks';

/** 375px 모바일 화면 틀. footer는 아래에 붙는 버튼 영역, nav는 방 아래 탭이에요. */
export function Screen({
  title,
  back,
  right,
  children,
  footer,
  nav,
  steps,
  bare,
  backIcon = 'back',
}: {
  title?: ReactNode;
  back?: string | boolean;
  right?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  nav?: { roomId: string; active: TabKey };
  steps?: { total: number; current: number };
  bare?: boolean;
  /** 시안에서 진행 중인 작업 화면(2-2)은 왼쪽이 '<'가 아니라 '×'(닫기)예요. */
  backIcon?: 'back' | 'close';
}) {
  return (
    <div className="screen">
      <div className="blob blob--a" aria-hidden="true" />
      <div className="blob blob--b" aria-hidden="true" />
      {!bare && (
        <header className="header">
          {back !== undefined && back !== false && (
            <button
              type="button"
              className="header__back"
              onClick={() => (typeof back === 'string' ? navigate(back) : goBack())}
              aria-label={backIcon === 'close' ? '닫기' : '뒤로 가기'}
            >
              <Icon name={backIcon === 'close' ? 'x' : 'chevron-left'} size={24} />
            </button>
          )}
          {title && <h1 className="header__title">{title}</h1>}
          {right && <div className="header__right">{right}</div>}
        </header>
      )}
      {steps && <StepBar {...steps} />}
      <main className="screen__body">{children}</main>
      {footer && <footer className="screen__footer">{footer}</footer>}
      {nav && <TabBar roomId={nav.roomId} active={nav.active} />}
    </div>
  );
}

export function StepBar({ total, current }: { total: number; current: number }) {
  return (
    <div className="steps" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`steps__bar${i < current ? ' steps__bar--on' : ''}`} />
      ))}
    </div>
  );
}

export type TabKey = 'home' | 'tasks' | 'minutes' | 'agent';
const TABS: { key: TabKey; label: string; icon: IconName; path: (r: string) => string }[] = [
  { key: 'home', label: '방 홈', icon: 'home', path: (r) => `/rooms/${r}` },
  { key: 'tasks', label: '할 일', icon: 'list', path: (r) => `/rooms/${r}/tasks` },
  // 회의록 탭의 경로는 TabBar가 방의 실제 회의 id로 채워요(여기 값은 회의가 하나도 없을 때의 대체 경로).
  { key: 'minutes', label: '회의록', icon: 'doc', path: (r) => `/rooms/${r}/meetings/new` },
  { key: 'agent', label: '에이전트', icon: 'chat', path: (r) => `/rooms/${r}/agent` },
];

export function TabBar({ roomId, active }: { roomId: string; active: TabKey }) {
  // 회의록 탭: 회의록이 만들어진 회의(완료·정리 중)가 있으면 가장 최근 것으로, 없으면 회의 시간 찾기로 보내요.
  // (예전에는 회의 id를 m1로 고정해 두어 실제 서버에서는 링크가 깨졌어요.)
  const meetings = useMeetings(roomId);
  const minutesMeeting = (meetings.data ?? []).filter((m) => m.status === 'COMPLETED' || m.status === 'PROCESSING').at(-1);
  const pathOf = (t: (typeof TABS)[number]) => (t.key === 'minutes' && minutesMeeting ? `/rooms/${roomId}/meetings/${minutesMeeting.id}/minutes` : t.path(roomId));
  return (
    <nav className="tabbar" aria-label="방 메뉴">
      {TABS.map((t) => (
        <a key={t.key} href={'#' + pathOf(t)} className={`tabbar__item${t.key === active ? ' tabbar__item--on' : ''}`} aria-current={t.key === active ? 'page' : undefined}>
          <Icon name={t.icon} size={22} />
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  );
}

export function Card({ children, className = '', title, aside, desc, as: As = 'section' }: {
  children?: ReactNode;
  className?: string;
  title?: ReactNode;
  aside?: ReactNode;
  desc?: ReactNode;
  as?: 'section' | 'div' | 'li';
}) {
  return (
    <As className={`card ${className}`}>
      {(title || aside) && (
        <div className="card__head">
          <div className="card__head-text">
            {title && <h2 className="card__title">{title}</h2>}
            {desc && <p className="card__desc">{desc}</p>}
          </div>
          {aside && <div className="card__aside">{aside}</div>}
        </div>
      )}
      {children}
    </As>
  );
}

export type Tone = 'primary' | 'outline' | 'warn' | 'ok' | 'danger' | 'ai' | 'gray';
export function Chip({ children, tone = 'primary', icon }: { children: ReactNode; tone?: Tone; icon?: IconName }) {
  return (
    <span className={`chip chip--${tone}`}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  icon,
  onClick,
  disabled,
  type = 'button',
  small,
}: {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'kakao' | 'danger';
  icon?: IconName;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  small?: boolean;
}) {
  return (
    <button type={type} className={`btn btn--${variant}${small ? ' btn--small' : ''}`} onClick={onClick} disabled={disabled}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="toggle" onClick={() => onChange(!checked)} />;
}

export function Avatar({ name, size = 32, tone = 'primary' }: { name: string; size?: number; tone?: 'primary' | 'ai' | 'gray' }) {
  return (
    <span className={`avatar avatar--${tone}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden="true">
      {name.slice(0, name === 'AI' ? 2 : 1)}
    </span>
  );
}

export function Progress({ value, tone = 'primary', height = 6, label }: { value: number; tone?: 'primary' | 'warn' | 'ok' | 'danger'; height?: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="progress" style={{ height }} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <span className={`progress__fill progress__fill--${tone}`} style={{ width: `${v}%` }} />
    </div>
  );
}

export function Ring({ value, size = 56, stroke = 6, label }: { value: number; size?: number; stroke?: number; label?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--c-line)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="var(--c-primary)"
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ring__label">{label ?? `${Math.round(value)}%`}</span>
    </span>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={`segmented__item${o.value === value ? ' segmented__item--on' : ''}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children, error }: { label: string; hint?: ReactNode; children: ReactNode; error?: string }) {
  return (
    <label className="form-field">
      <span className="form-field__label">
        {label}
        {hint && <span className="form-field__hint">{hint}</span>}
      </span>
      {children}
      {error && <span className="form-field__error">{error}</span>}
    </label>
  );
}

export function Notice({ tone = 'warn', icon = 'alert', title, children }: { tone?: 'warn' | 'info' | 'ok' | 'ai' | 'orange'; icon?: IconName; title?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`notice notice--${tone}`} role="status">
      <span className="notice__icon">
        <Icon name={icon} size={18} />
      </span>
      <div className="notice__text">
        {title && <strong>{title}</strong>}
        {children && <span>{children}</span>}
      </div>
    </div>
  );
}

export function AgentBubble({ children, label }: { children: ReactNode; label?: ReactNode }) {
  return (
    <div className="agent-note">
      <Avatar name="AI" size={28} tone="ai" />
      <div className="agent-note__body">
        {label && <span className="agent-note__label">{label}</span>}
        <p>{children}</p>
      </div>
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
      <button type="button" className="sheet__backdrop" aria-label="닫기" onClick={onClose} />
      <div className="sheet__panel">
        <span className="sheet__grip" aria-hidden="true" />
        <div className="sheet__head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Loading({ label = '불러오는 중이에요' }: { label?: string }) {
  return (
    <p className="muted" style={{ textAlign: 'center', padding: 24 }} role="status">
      {label}
    </p>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Notice tone="warn" title="불러오지 못했어요">
      {message} {onRetry && <button type="button" className="link-btn" onClick={onRetry}>다시 시도</button>}
    </Notice>
  );
}

export function SectionLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="section-label">
      <span>{children}</span>
      {aside}
    </div>
  );
}

/** 3-3 초대 QR. 링크를 바로 QR로 그려요(외부 패키지 없이 lib/qr). */
export function QrCode({ value, size = 176, label }: { value: string; size?: number; label: string }) {
  const cells = value ? makeQr(value) : null;
  if (!cells) return <div className="qr qr--empty" style={{ width: size, height: size }} aria-label={label} />;
  const n = cells.length;
  const quiet = 2;
  const total = n + quiet * 2;
  let d = '';
  cells.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
  }));
  return (
    <svg className="qr" width={size} height={size} viewBox={`0 0 ${total} ${total}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={total} height={total} fill="#fff" />
      <path d={d} fill="var(--c-ink)" />
    </svg>
  );
}

// ── 토스트(화면 아래에 잠깐 뜨는 안내) ───────────────────────────
// 비P0(이번 범위 밖) 기능의 진입점을 누르면 화면을 옮기거나 API를 부르지 않고 이 안내만 보여줘요.
// 상태를 React 컨텍스트가 아니라 모듈 안에 두어서, 어느 화면의 이벤트 핸들러에서든 comingSoon()만 부르면 돼요.

/** 토스트가 떠 있는 시간(밀리초) */
export const TOAST_DURATION_MS = 2500;

let toastMessage: string | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
const toastListeners = new Set<() => void>();

function emitToast() {
  toastListeners.forEach((fn) => fn());
}

/** 토스트를 보여줘요. 이미 떠 있으면 문구를 바꾸고 2.5초를 처음부터 다시 세요. */
export function showToast(message: string) {
  if (toastTimer) clearTimeout(toastTimer);
  toastMessage = message;
  emitToast();
  toastTimer = setTimeout(() => {
    toastMessage = null;
    toastTimer = null;
    emitToast();
  }, TOAST_DURATION_MS);
}

/** 비P0 기능 안내. 문구는 lib/messages.ts의 COMING_SOON_MESSAGE 한 곳에서만 정해요. */
export function comingSoon() {
  showToast(COMING_SOON_MESSAGE);
}

/** 테스트에서 토스트 상태를 비울 때 써요(타이머도 같이 정리). */
export function resetToast() {
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = null;
  toastMessage = null;
  emitToast();
}

/**
 * 토스트를 그리는 곳. 앱 루트(App.tsx)에서 한 번만 렌더해요.
 * role="status"라서 화면 낭독기가 문구를 읽어 줘요. 떠 있지 않을 때는 아무것도 그리지 않아요.
 */
export function ToastHost() {
  const message = useSyncExternalStore(
    (cb) => {
      toastListeners.add(cb);
      return () => toastListeners.delete(cb);
    },
    () => toastMessage,
  );
  if (!message) return null;
  return (
    <div className="toast" role="status">
      {message}
    </div>
  );
}
