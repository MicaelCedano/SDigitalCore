import * as SecureStore from 'expo-secure-store';
import { ORIGIN } from '../config';

export type User = {
  id: string;
  name: string | null;
  email: string;
  roleCode: string;
  allowedModules: string[];
};
export type Session = {
  accessToken: string;
  refreshToken: string;
  widgetToken: string;
  expiresAt: number;
  user: User;
};
type TokenResponse = {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  widgetToken?: string;
  user: User;
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
  }
}

const KEY = 'sdc.session';
let session: Session | null = null;
let refreshing: Promise<boolean> | null = null;
let onExpired: () => void = () => undefined;

export const onSessionExpired = (listener: () => void) => {
  onExpired = listener;
};
export const currentSession = () => session;

async function save(next: Session | null) {
  session = next;
  if (next) await SecureStore.setItemAsync(KEY, JSON.stringify(next));
  else await SecureStore.deleteItemAsync(KEY);
}

export async function restoreSession(): Promise<Session | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    session = raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    session = null;
  }
  return session;
}

const toSession = (data: TokenResponse, widgetToken: string): Session => ({
  accessToken: data.accessToken,
  refreshToken: data.refreshToken,
  widgetToken: data.widgetToken ?? widgetToken,
  // Un minuto de margen para no usar un token a punto de vencer.
  expiresAt: Date.now() + (data.expiresIn - 60) * 1000,
  user: data.user,
});

type Options = {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
};

async function send(path: string, options: Options, token?: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    return await fetch(`${ORIGIN}${path}`, {
      method: options.method ?? 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(
      'No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.',
      0,
      'CORE_REQUEST',
    );
  } finally {
    clearTimeout(timer);
  }
}

async function read<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (response.ok && data) return data;
  const code =
    response.status === 401
      ? 'CORE_AUTH'
      : response.status === 403
      ? 'CORE_FORBIDDEN'
      : response.status === 409
      ? 'CORE_CONFLICT'
      : response.status === 400
      ? 'CORE_INVALID'
      : 'CORE_REQUEST';
  throw new ApiError(
    data?.error ?? 'El servidor no devolvió una respuesta válida.',
    response.status,
    code,
  );
}

/** Una sola renovación a la vez: el refresh token rota y solo sirve una vez. */
function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const current = session;
    if (!current) return false;
    const response = await send('/api/movil/auth/refresh', {
      method: 'POST',
      body: { refreshToken: current.refreshToken },
    });
    if (response.status === 401) {
      await save(null);
      onExpired();
      return false;
    }
    await save(
      toSession(await read<TokenResponse>(response), current.widgetToken),
    );
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

const expired = () =>
  new ApiError(
    'Tu sesión venció. Vuelve a iniciar sesión.',
    401,
    'CORE_AUTH',
  );

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  if (!session) throw expired();
  if (Date.now() >= session.expiresAt && !(await refresh())) throw expired();
  let response = await send(path, options, session?.accessToken);
  if (response.status === 401) {
    if (!(await refresh())) throw expired();
    response = await send(path, options, session?.accessToken);
  }
  return read<T>(response);
}

export async function signIn(
  username: string,
  password: string,
  deviceName: string,
) {
  const response = await send('/api/movil/auth/login', {
    method: 'POST',
    body: { username, password, deviceName },
  });
  await save(toSession(await read<TokenResponse>(response), ''));
  return session!;
}

/** Cerrar sesión funciona aunque no haya internet. */
export async function signOut(pushToken?: string) {
  if (session) {
    await api('/api/movil/auth/logout', {
      method: 'POST',
      body: { widgetToken: session.widgetToken, pushToken },
    }).catch(() => undefined);
  }
  await save(null);
}
