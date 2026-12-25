jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-screens', () => {
  const actual = jest.requireActual('react-native-screens');
  return { ...actual, enableScreens: jest.fn() };
});
jest.mock(
  'lucide-react-native',
  () =>
    new Proxy(
      { __esModule: true },
      {
        get: (_target, property) =>
          property === '__esModule' ? true : () => null,
      },
    ),
);
jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    getItemAsync: jest.fn(async key => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key, value) => void store.set(key, value)),
    deleteItemAsync: jest.fn(async key => void store.delete(key)),
  };
});
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(async () => 3),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));
jest.mock('./src/services/native', () => {
  const actual = jest.requireActual('./src/services/native');
  return {
    ...actual,
    core: {
      qcList: jest.fn(),
      qcDetail: jest.fn(),
      saveQcReview: jest.fn(),
      uploadQcPhoto: jest.fn(),
      newCommandId: jest.fn(),
      scan: jest.fn().mockResolvedValue(null),
    },
  };
});
