/** Estado mínimo compartido por la barra superior y el menú lateral. */
type State = { drawer: boolean; pending: number; wallet: string | null };

let state: State = { drawer: false, pending: 0, wallet: null };
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach(listener => listener());
}

export const shell = {
  get: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  openDrawer: () => set({ drawer: true }),
  closeDrawer: () => set({ drawer: false }),
  setWallet: (wallet: string | null) => set({ wallet }),
  setPending: (pending: number) => set({ pending }),
};

/** App.tsx conecta aquí el navegador; así la barra no depende de un hook. */
export const nav: {
  go: (name: string, params?: object) => void;
} = { go: () => undefined };
