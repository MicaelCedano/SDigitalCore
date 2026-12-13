import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppState as NativeAppState, useColorScheme } from 'react-native';
import { core, parseSession, type Account } from '../services/native';
import { parseWorkspaceCatalog } from '../services/workspace';
import { WORKSPACE_MODULES, type WorkspaceModule } from '../../../../lib/mobile/workspace-contract';
import {
  EMPTY_PREFERENCES,
  readPreferences,
  replaceDraft,
  type Draft,
  type Preferences,
} from '../data/demo';
import { recentsFor, withRecent, withoutRecents } from '../data/recents';

export type Mode = 'demo' | 'live';
type AppState = {
  loading: boolean;
  mode: Mode | null;
  user: Account | null;
  dark: boolean;
  preferences: Preferences;
  modules: readonly WorkspaceModule[];
  modulesLoading: boolean;
  modulesError: string;
  reloadModules: () => void;
  enterDemo: () => void;
  connected: (account: Account) => void;
  leave: () => Promise<void>;
  setTheme: (theme: Preferences['theme']) => Promise<void>;
  saveDraft: (draft: Draft) => Promise<void>;
  resetDemo: () => Promise<void>;
  recentSearches: string[];
  addRecentSearch: (query: string) => Promise<void>;
  clearRecentSearches: () => Promise<void>;
};
const Context = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode | null>(null);
  const [user, setUser] = useState<Account | null>(null);
  const [catalog, setCatalog] = useState<readonly WorkspaceModule[]>([]);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [modulesError, setModulesError] = useState('');
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const reloadModules = useCallback(() => setCatalogAttempt(value => value + 1), []);
  useEffect(() => {
    if (mode !== 'live') return;
    const subscription = NativeAppState.addEventListener('change', state => { if (state === 'active') reloadModules(); });
    return () => subscription.remove();
  }, [mode, reloadModules]);
  useEffect(() => {
    let active = true;
    setCatalog([]);
    setModulesError('');
    if (mode !== 'live') { setModulesLoading(false); return; }
    setModulesLoading(true);
    void core.workspace('', '', 1).then(parseWorkspaceCatalog)
      .then(value => { if (active) setCatalog(value.modules); })
      .catch(() => { if (active) setModulesError('No se pudieron cargar tus módulos. Revisa tu conexión.'); })
      .finally(() => { if (active) setModulesLoading(false); });
    return () => { active = false; };
  }, [mode, user?.id, catalogAttempt]);
  const [preferences, setPreferences] =
    useState<Preferences>(EMPTY_PREFERENCES);
  const preferencesRef = useRef(preferences);
  const system = useColorScheme();
  useEffect(() => {
    let disposed = false;
    void Promise.all([
      core
        .getPreferences()
        .then(readPreferences)
        .catch(() => EMPTY_PREFERENCES),
      core
        .getSession()
        .then(raw => (raw ? parseSession(raw) : null))
        .catch(() => null),
    ]).then(([prefs, session]) => {
      if (disposed) return;
      preferencesRef.current = prefs;
      setPreferences(prefs);
      if (session) {
        setUser(session.user);
        setMode('live');
      }
      setLoading(false);
    });
    return () => {
      disposed = true;
    };
  }, []);
  const persist = useCallback(async (next: Preferences) => {
    await core.setPreferences(JSON.stringify(next));
    preferencesRef.current = next;
    setPreferences(next);
  }, []);
  const saveDraft = useCallback(
    (draft: Draft) =>
      persist({
        ...preferencesRef.current,
        drafts: replaceDraft(preferencesRef.current.drafts, draft),
      }),
    [persist],
  );
  const setTheme = useCallback(
    (theme: Preferences['theme']) =>
      persist({ ...preferencesRef.current, theme }),
    [persist],
  );
  const resetDemo = useCallback(
    () => persist({ ...preferencesRef.current, drafts: [] }),
    [persist],
  );
  const addRecentSearch = useCallback(
    (query: string) => {
      const recents = withRecent(
        preferencesRef.current.recents,
        mode,
        user?.id,
        query,
      );
      if (recents === preferencesRef.current.recents) return Promise.resolve();
      return persist({ ...preferencesRef.current, recents });
    },
    [mode, user?.id, persist],
  );
  const clearRecentSearches = useCallback(
    () =>
      persist({
        ...preferencesRef.current,
        recents: withoutRecents(preferencesRef.current.recents, mode),
      }),
    [mode, persist],
  );
  const leave = useCallback(async () => {
    if (mode === 'live') {
      // Las búsquedas de la cuenta real no deben sobrevivir al cierre de sesión.
      await persist({
        ...preferencesRef.current,
        recents: withoutRecents(preferencesRef.current.recents, 'live'),
      }).catch(() => undefined);
      await core.logout();
    }
    setUser(null);
    setMode(null);
  }, [mode, persist]);
  const dark =
    preferences.theme === 'system'
      ? system === 'dark'
      : preferences.theme === 'dark';
  return (
    <Context.Provider
      value={{
        loading,
        mode,
        user,
        preferences,
        modules: mode === 'demo' ? WORKSPACE_MODULES : catalog,
        modulesLoading,
        modulesError,
        reloadModules,
        dark,
        setTheme,
        saveDraft,
        resetDemo,
        recentSearches: recentsFor(preferences.recents, mode, user?.id),
        addRecentSearch,
        clearRecentSearches,
        leave,
        enterDemo: () => {
          setUser({ id: 'demo', name: 'Equipo SDigital', email: '' });
          setMode('demo');
        },
        connected: account => {
          setUser(account);
          setMode('live');
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error('AppProvider es obligatorio.');
  return value;
}
