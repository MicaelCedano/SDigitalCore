import {
  api,
  currentSession,
  onSessionExpired,
  signIn,
  signOut,
} from '../src/api/client';

const user = { id: 'u1', name: 'Prueba', email: 'a@b.c' };
const json = (status: number, body: unknown) =>
  ({ ok: status < 400, status, json: async () => body } as Response);
const tokens = (n: number, expiresIn = 900) => ({
  accessToken: `access-${n}`,
  refreshToken: `refresh-${n}`,
  expiresIn,
  user,
  ...(n === 1 ? { widgetToken: 'widget-1' } : {}),
});
const fetchMock = jest.fn();
(globalThis as { fetch: unknown }).fetch = fetchMock;
const calls = () =>
  fetchMock.mock.calls.map(([url, options]) => [
    url.replace('https://sdigitalcore.vercel.app', ''),
    options.headers.Authorization,
  ]);

async function start(expiresIn?: number) {
  fetchMock.mockResolvedValueOnce(json(200, tokens(1, expiresIn)));
  await signIn('usuario', 'secreto123', 'Android');
  fetchMock.mockClear();
}

beforeEach(() => fetchMock.mockReset());

test('usa el token Bearer en cada consulta', async () => {
  await start();
  fetchMock.mockResolvedValueOnce(json(200, { ok: 1 }));
  await api('/api/movil/inicio');
  expect(calls()).toEqual([['/api/movil/inicio', 'Bearer access-1']]);
});

test('renueva una sola vez para consultas simultáneas y conserva el token del widget', async () => {
  await start(0);
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith('/auth/refresh') ? json(200, tokens(2)) : json(200, {}),
  );
  await Promise.all([api('/api/movil/inicio'), api('/api/movil/pendientes')]);
  expect(
    calls().filter(([url]) => url === '/api/movil/auth/refresh'),
  ).toHaveLength(1);
  expect(currentSession()).toMatchObject({
    refreshToken: 'refresh-2',
    widgetToken: 'widget-1',
  });
});

test('cierra la sesión local cuando el servidor rechaza la renovación', async () => {
  await start();
  const expired = jest.fn();
  onSessionExpired(expired);
  fetchMock.mockResolvedValue(json(401, { error: 'Sesión vencida' }));
  await expect(api('/api/movil/inicio')).rejects.toThrow('venció');
  expect(expired).toHaveBeenCalled();
  expect(currentSession()).toBeNull();
});

test('sin internet no se pierde la sesión', async () => {
  await start(0);
  fetchMock.mockRejectedValue(new Error('offline'));
  await expect(api('/api/movil/inicio')).rejects.toThrow('No se pudo conectar');
  expect(currentSession()).not.toBeNull();
});

test('cerrar sesión borra los tokens aunque no haya internet', async () => {
  await start();
  fetchMock.mockRejectedValue(new Error('offline'));
  await signOut('push');
  expect(currentSession()).toBeNull();
});
