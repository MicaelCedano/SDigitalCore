import { NativeModules } from 'react-native';

type CoreNative = {
  scan(): Promise<string | null>;
  pickPhoto(camera: boolean): Promise<string | null>;
  readPhoto(uri: string): Promise<string>;
  newCommandId(): Promise<string>;
  getTheme(): Promise<string>;
  setTheme(theme: string): Promise<null>;
  setWidgetToken(token: string): Promise<null>;
  refreshWidget(): Promise<null>;
  appVersion(): Promise<{ versionCode: number; versionName: string }>;
  installUpdate(url: string, sha256: string | null): Promise<null>;
  consumeTarget(): Promise<{ kind: string; id: string } | null>;
};

export const native = NativeModules.CoreNative as CoreNative;
