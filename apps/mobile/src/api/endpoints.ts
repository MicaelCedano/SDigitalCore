import type {
  Decision,
  Home,
  PendingDetail,
  PendingKind,
  PendingList,
} from '../../../../lib/movil/contract';
import type {
  WorkspaceKey,
  WorkspaceModule,
  WorkspacePage,
} from '../../../../lib/mobile/workspace-contract';
import type { QcReview } from '../services/native';
import { api } from './client';

const detailPath = (kind: PendingKind, id: string) =>
  `/api/movil/pendientes/${kind}/${encodeURIComponent(id)}`;

export type SearchResult = {
  id: string;
  sourceLabel: string;
  documentNumber: string;
  imei: string;
  title: string;
  detail: string;
  status: string;
  date: string;
  qcReview?: QcReview;
};

export const getHome = () => api<Home>('/api/movil/inicio');
export const getPending = () => api<PendingList>('/api/movil/pendientes');
export const getPendingDetail = (kind: PendingKind, id: string) =>
  api<PendingDetail>(detailPath(kind, id));
export const decide = (
  kind: PendingKind,
  id: string,
  body: {
    decision: Decision;
    version: string;
    observation?: string;
    roleCode?: string;
  },
) => api<unknown>(detailPath(kind, id), { method: 'POST', body });
export const getModules = async () =>
  (await api<{ modules: WorkspaceModule[] }>('/api/movil/me')).modules;
export const getModulePage = (
  module: WorkspaceKey,
  query: string,
  page: number,
) =>
  api<WorkspacePage>(
    `/api/movil/consulta?module=${module}&q=${encodeURIComponent(
      query,
    )}&page=${page}`,
  );
export const searchImei = (query: string, page: number) =>
  api<{ results: SearchResult[]; hasMore: boolean }>(
    `/api/movil/buscar?q=${encodeURIComponent(query)}&page=${page}&pageSize=8`,
  );
