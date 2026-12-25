import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { AppState, useColorScheme } from 'react-native';
import type { WorkspaceModule } from '../../../../lib/mobile/workspace-contract';
import {
  currentSession,
  onSessionExpired,
  restoreSession,
  signIn,
  signOut,
  type User,
} from '../api/client';
import { getModules } from '../api/endpoints';
import { native } from '../native';
import { currentPushToken, registerPush } from '../push';
import { availableUpdate, type Release } from '../update';

export type Theme = 'system' | 'light' | 'dark';

type Value = {
  loading: boolean;
  user: User | null;
  dark: boolean;
  theme: Theme;
  modules: WorkspaceModule[];
  modulesError: string;
  version: { versionCode: number; versionName: string } | null;
  update: Release | null;
  instantPush: boolean | null;
  login: (username: string, password: string) => Promise<void>;
  leave: () => Promise<void>;
  reloadModules: () => void;
  setTheme: (theme: Theme) => void;
  checkUpdate: () => Promise<Release | null>;
};

const Context = createContext<Value | null>(null);

/** El widget y la revisión periódica usan un token de solo lectura. */
const syncWidget = () =>
  void native
    .setWidgetToken(currentSession()?.widgetToken ?? '')
    .catch(() => undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [theme, setThemeState] = useState<Theme>('system');
  const [modules, setModules] = useState<WorkspaceModule[]>([]);
  const [modulesError, setModulesError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [version, setVersion] = useState<Value['version']>(null);
  const [update, setUpdate] = useState<Release | null>(null);
  const [instantPush, setInstantPush] = useState<boolean | null>(null);
  const system = useColorScheme();

  useEffect(() => {
    onSessionExpired(() => {
      setUser(null);
      syncWidget();
    });
    void Promise.all([
      restoreSession(),
      native.getTheme().catch(() => 'system'),
      native.appVersion().catch(() => null),
    ]).then(([session, savedTheme, info]) => {
      setUser(session?.user ?? null);
      setThemeState((savedTheme || 'system') as Theme);
      setVersion(info);
      setLoading(false);
    });
  }, []);

  const checkUpdate = useCallback(async () => {
    const found = version
      ? await availableUpdate(version.versionCode).catch(() => null)
      : null;
    setUpdate(found);
    return found;
  }, [version]);

  useEffect(() => {
    void checkUpdate();
  }, [checkUpdate]);

  const reloadModules = useCallback(() => setAttempt(value => value + 1), []);

  useEffect(() => {
    if (!user) {
      setModules([]);
      return;
    }
    let active = true;
    setModulesError('');
    void getModules()
      .then(value => active && setModules(value))
      .catch(
        () =>
          active &&
          setModulesError(
            'No se pudieron cargar tus módulos. Revisa tu conexión.',
          ),
      );
    return () => {
      active = false;
    };
  }, [user, attempt]);

  useEffect(() => {
    if (!user?.id || !version) return;
    syncWidget();
    void registerPush(version.versionName)
      .then(setInstantPush)
      .catch(() => setInstantPush(false));
  }, [user?.id, version]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      void native.refreshWidget().catch(() => undefined);
      void checkUpdate();
      reloadModules();
    });
    return () => subscription.remove();
  }, [checkUpdate, reloadModules]);

  const login = useCallback(async (username: string, password: string) => {
    const session = await signIn(username, password, 'Android');
    setUser(session.user);
  }, []);

  const leave = useCallback(async () => {
    await signOut(currentPushToken());
    syncWidget();
    setUser(null);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    void native.setTheme(next).catch(() => undefined);
  }, []);

  return (
    <Context.Provider
      value={{
        loading,
        user,
        theme,
        dark: theme === 'system' ? system === 'dark' : theme === 'dark',
        modules,
        modulesError,
        version,
        update,
        instantPush,
        login,
        leave,
        reloadModules,
        setTheme,
        checkUpdate,
      }}>
      {children}
    </Context.Provider>
  );
}

export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error('AppProvider es obligatorio.');
  return value;
}
