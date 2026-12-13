import type { NavigatorScreenParams } from '@react-navigation/native';
import type { ImeiResult } from '../services/native';
import type { WorkspaceEntry, WorkspaceKey } from '../../../../lib/mobile/workspace-contract';
export type TabRoutes = {
  Inicio: undefined;
  Trabajo: undefined;
  Buscar: { query?: string } | undefined;
  Wallet: undefined;
  Más: undefined;
};
export type RootRoutes = {
  Welcome: undefined;
  Login: undefined;
  Tabs: NavigatorScreenParams<TabRoutes> | undefined;
  Review: { taskId: string };
  QcDevice: { deviceId: string };
  Detail: { item: ImeiResult };
  Module: { name: string; path: string };
  WorkspaceDetail: { module: WorkspaceKey; item: WorkspaceEntry };
  Warehouse: { initialTab?: 'count' | 'receipt' | 'transfer' | 'stock' } | undefined;
  Notifications: undefined;
};
