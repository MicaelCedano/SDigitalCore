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
jest.mock('./src/services/native', () => {
  const actual = jest.requireActual('./src/services/native');
  return {
    ...actual,
    core: {
      getPreferences: jest.fn().mockResolvedValue('{}'),
      getSession: jest.fn().mockResolvedValue(null),
      setPreferences: jest.fn().mockResolvedValue(undefined),
      login: jest.fn(),
      logout: jest.fn().mockResolvedValue(undefined),
      searchImei: jest.fn(),
      notifications: jest.fn(),
      workspace: jest.fn(),
      qcList: jest.fn(),
      qcDetail: jest.fn(),
      saveQcReview: jest.fn(),
      uploadQcPhoto: jest.fn(),
      newCommandId: jest.fn(),
      scan: jest.fn().mockResolvedValue(null),
      pickPhoto: jest.fn().mockResolvedValue(null),
    },
  };
});
