import {
  WORKSPACE_MODULES,
  type WorkspaceCatalog,
  type WorkspaceEntry,
  type WorkspaceField,
  type WorkspacePage,
} from '../../../../lib/mobile/workspace-contract';

const object = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};
const fields = (value: unknown): value is WorkspaceField[] =>
  Array.isArray(value) &&
  value.every(
    item => typeof item?.label === 'string' && typeof item?.value === 'string',
  );
const entry = (value: unknown): value is WorkspaceEntry => {
  const item = object(value);
  return (
    ['id', 'title', 'subtitle', 'code', 'status'].every(
      key => typeof item[key] === 'string',
    ) &&
    (item.date === null ||
      (typeof item.date === 'string' &&
        Number.isFinite(Date.parse(item.date)))) &&
    (item.imei === undefined || typeof item.imei === 'string') &&
    fields(item.fields) &&
    Array.isArray(item.lines) &&
    item.lines.every(
      line =>
        typeof line?.title === 'string' && typeof line?.subtitle === 'string',
    )
  );
};

export function parseWorkspaceCatalog(raw: string): WorkspaceCatalog {
  const result = object(JSON.parse(raw));
  if (
    !Array.isArray(result.modules) ||
    !result.modules.every(item =>
      WORKSPACE_MODULES.some(module => module.key === item?.key),
    )
  ) {
    throw new Error('No se pudieron cargar tus módulos.');
  }
  const keys = new Set(result.modules.map(item => item.key));
  // Only locally known routes/icons can enter the navigator.
  return { modules: WORKSPACE_MODULES.filter(module => keys.has(module.key)) };
}

export function parseWorkspacePage(raw: string): WorkspacePage {
  const value = object(JSON.parse(raw));
  if (
    !WORKSPACE_MODULES.some(module => module.key === value.module) ||
    typeof value.title !== 'string' ||
    !Array.isArray(value.entries) ||
    !value.entries.every(entry) ||
    !fields(value.metrics) ||
    !Number.isInteger(value.page) ||
    Number(value.page) < 1 ||
    typeof value.hasMore !== 'boolean' ||
    typeof value.notice !== 'string' ||
    typeof value.fetchedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.fetchedAt))
  ) {
    throw new Error('No se pudo interpretar la información del módulo.');
  }
  return value as WorkspacePage;
}
