import type { NavigatorScreenParams } from '@react-navigation/native';
import type { PendingKind } from '../../../../lib/movil/contract';
import type {
  WorkspaceEntry,
  WorkspaceKey,
} from '../../../../lib/mobile/workspace-contract';

export type TabRoutes = {
  Inicio: undefined;
  Pendientes: { kind?: PendingKind; id?: string } | undefined;
  Buscar: { query?: string } | undefined;
  Consultar: undefined;
};
export type RootRoutes = {
  Login: undefined;
  Tabs: NavigatorScreenParams<TabRoutes> | undefined;
  Pending: { kind: PendingKind; id: string };
  Module: { module: WorkspaceKey };
  Entry: { module: WorkspaceKey; item: WorkspaceEntry };
  QcList: undefined;
  QcDevice: { deviceId: string };
  Account: undefined;
};
