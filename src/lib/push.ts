// 웹 푸시 구독 (A086 공개키 → PushManager 구독 → A087 저장). 기술스택 v0.3: PWA + VAPID.
import { api } from '../api/endpoints';
import { USE_MOCK } from '../api/client';

function urlBase64ToUint8Array(base64: string) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** 알림을 켤 수 있으면 true. 브라우저가 지원하지 않거나 거절하면 false로 저장해요. */
export async function enablePush(): Promise<boolean> {
  if (USE_MOCK) return true;
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    const { publicKey } = await api.pushPublicKey();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
    const json = sub.toJSON();
    await api.subscribePush({ endpoint: json.endpoint ?? sub.endpoint, keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' } });
    return true;
  } catch {
    return false;
  }
}
