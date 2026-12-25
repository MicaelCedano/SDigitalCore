import * as Notifications from 'expo-notifications';
import { api } from './api/client';

export const CHANNEL = 'sdigitalcore';
let token: string | null = null;

export const currentPushToken = () => token ?? undefined;

export type Target = { kind: string; id: string };

export function targetFrom(data: unknown): Target | null {
  const value = (data ?? {}) as Record<string, unknown>;
  return typeof value.pendingKind === 'string' &&
    typeof value.pendingId === 'string'
    ? { kind: value.pendingKind, id: value.pendingId }
    : null;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function upload(value: string, appVersion: string) {
  token = value;
  await api('/api/movil/push', {
    method: 'POST',
    body: { token: value, platform: 'ANDROID', appVersion },
  });
}

/**
 * Pide el permiso y registra este teléfono. Devuelve `false` si no hay entrega
 * al instante (sin permiso o sin google-services.json); la revisión periódica
 * del teléfono sigue avisando.
 */
export async function registerPush(appVersion: string): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Pendientes',
    importance: Notifications.AndroidImportance.MAX,
  });
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return false;
  try {
    const device = await Notifications.getDevicePushTokenAsync();
    await upload(String(device.data), appVersion);
    return true;
  } catch {
    return false;
  }
}

/** Token renovado por Firebase y avisos tocados con la app abierta. */
export function listenPush(
  appVersion: string,
  open: (target: Target) => void,
) {
  const rotated = Notifications.addPushTokenListener(device => {
    void upload(String(device.data), appVersion).catch(() => undefined);
  });
  const tapped = Notifications.addNotificationResponseReceivedListener(
    response => {
      const target = targetFrom(response.notification.request.content.data);
      if (target) open(target);
    },
  );
  return () => {
    rotated.remove();
    tapped.remove();
  };
}
