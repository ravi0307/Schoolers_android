/* Jest global setup for Schoolers Android. */

jest.mock('react-native-safe-area-context', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const inset = {top: 0, right: 0, bottom: 0, left: 0};
  const frame = {x: 0, y: 0, width: 390, height: 844};
  const passthrough = ({children}: {children: React.ReactNode}) =>
    ReactActual.createElement(ReactActual.Fragment, null, children);
  return {
    SafeAreaProvider: passthrough,
    SafeAreaView: passthrough,
    SafeAreaInsetsContext: ReactActual.createContext(inset),
    SafeAreaFrameContext: ReactActual.createContext(frame),
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: {insets: inset, frame},
  };
});

jest.mock('@react-native-async-storage/async-storage', () => {
  const mock = require('@react-native-async-storage/async-storage/jest');
  return {__esModule: true, default: mock.default, ...mock};
});

// lucide-react-native ships ESM-only icons; replace every icon with a light
// placeholder so component tests stay fast and deterministic.
jest.mock('lucide-react-native', () => {
  const ReactActual = require('react');
  const {Text: RNText} = require('react-native');
  const Icon = ({size}: {size?: number}) =>
    ReactActual.createElement(
      RNText,
      {accessible: false, style: {width: size ?? 16, height: size ?? 16}},
      '',
    );
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') {
          return true;
        }
        if (prop === 'then') {
          return undefined;
        }
        return Icon;
      },
    },
  );
});

// In-memory Android Keystore / Keychain double. Tests inspect it through
// tests/helpers/testUtils.ts helpers.
jest.mock('react-native-keychain', () => {
  let entries: Record<
    string,
    {username: string; password: string; service: string; storage: string}
  > = {};

  const serviceKey = (options?: {service?: string}) =>
    options?.service ?? 'default';

  return {
    ACCESSIBLE: {
      WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
    },
    STORAGE_TYPE: {
      AES_GCM_NO_AUTH: 'KeystoreAESGCM_NoAuth',
      AES_GCM: 'KeystoreAESGCM',
    },
    SECURITY_LEVEL: {
      SECURE_SOFTWARE: 'SECURE_SOFTWARE',
      SECURE_HARDWARE: 'SECURE_HARDWARE',
      ANY: 'ANY',
    },
    setGenericPassword: jest.fn(
      async (
        username: string,
        password: string,
        options?: {service?: string},
      ) => {
        const service = serviceKey(options);
        entries[service] = {
          username,
          password,
          service,
          storage: 'KeystoreAESGCM_NoAuth',
        };
        return {service, storage: 'KeystoreAESGCM_NoAuth'};
      },
    ),
    getGenericPassword: jest.fn(async (options?: {service?: string}) => {
      return entries[serviceKey(options)] ?? false;
    }),
    hasGenericPassword: jest.fn(async (options?: {service?: string}) => {
      return Boolean(entries[serviceKey(options)]);
    }),
    resetGenericPassword: jest.fn(async (options?: {service?: string}) => {
      delete entries[serviceKey(options)];
      return true;
    }),
    __resetKeychainStore: () => {
      entries = {};
    },
    __getKeychainEntries: () => entries,
  };
});
