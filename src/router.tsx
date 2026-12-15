// 아주 작은 해시 라우터. 정적 배포(Nginx)에서 새로고침해도 404가 나지 않도록 #/경로를 써요.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

type Params = Record<string, string>;
type Route = { pattern: string; render: (params: Params) => ReactNode };

const RouterCtx = createContext<{ path: string; params: Params }>({ path: '/', params: {} });

function currentPath() {
  const h = window.location.hash.replace(/^#/, '');
  return h.startsWith('/') ? h.split('?')[0] : '/';
}

export function match(pattern: string, path: string): Params | null {
  const p = pattern.split('/').filter(Boolean);
  const s = path.split('/').filter(Boolean);
  if (p.length !== s.length) return null;
  const params: Params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const url = '#' + to;
  if (opts.replace) window.location.replace(url);
  else window.location.hash = to;
  window.scrollTo(0, 0);
}

export function goBack(fallback = '/') {
  if (window.history.length > 1) window.history.back();
  else navigate(fallback, { replace: true });
}

export function Router({ routes, notFound }: { routes: Route[]; notFound: ReactNode }) {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const on = () => setPath(currentPath());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const hit = useMemo(() => {
    for (const r of routes) {
      const params = match(r.pattern, path);
      if (params) return { r, params };
    }
    return null;
  }, [routes, path]);
  return (
    <RouterCtx.Provider value={{ path, params: hit?.params ?? {} }}>{hit ? hit.r.render(hit.params) : notFound}</RouterCtx.Provider>
  );
}

export function useRoute() {
  return useContext(RouterCtx);
}

export function Link({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <a href={'#' + to} className={className}>
      {children}
    </a>
  );
}
