import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { EntryRow } from '../src/components/EntryRows';
import {
  WORKSPACE_MODULES,
  type WorkspaceEntry,
  type WorkspaceKey,
} from '../../../lib/mobile/workspace-contract';

jest.mock('../src/state/AppContext', () => ({
  useApp: () => ({ dark: true }),
}));
jest.mock('@react-navigation/native', () => ({}));

const entry = (values: Partial<WorkspaceEntry>): WorkspaceEntry => ({
  id: 'job-1',
  title: 'Título',
  subtitle: 'Persona',
  code: 'COD-1',
  status: 'PENDING',
  date: '2026-12-25T05:01:37.374Z',
  fields: [],
  lines: [],
  ...values,
});

async function textOf(module: WorkspaceKey, item: WorkspaceEntry) {
  let view!: Renderer.ReactTestRenderer;
  await act(async () => {
    view = Renderer.create(<EntryRow module={module} item={item} />);
  });
  const text = JSON.stringify(view.toJSON());
  await act(async () => view.unmount());
  return text;
}

test('cada sección muestra un registro aunque le falten campos', async () => {
  for (const { key } of WORKSPACE_MODULES)
    expect(await textOf(key, entry({}))).toMatch(/Título|COD-1/);
});

test('un trabajo de reparación separa los equipos que pagan de los que no', async () => {
  const text = await textOf(
    'reparaciones',
    entry({
      fields: [{ label: 'Equipos', value: '2' }],
      lines: [
        { title: 'iPhone 13', subtitle: '', imei: '1', status: 'REPAIRED' },
        { title: 'iPhone 13', subtitle: '', imei: '2', status: 'UNREPAIRED' },
      ],
    }),
  );
  expect(text).toContain('1 pagan · 1 no pagan');
  expect(text).toContain('NO REPARADO');
});

test('un conduce no muestra importe de factura', async () => {
  const text = await textOf(
    'facturas',
    entry({
      fields: [
        { label: 'Tipo', value: 'CONDUCE' },
        { label: 'Total', value: 'RD$999' },
      ],
    }),
  );
  expect(text).not.toContain('RD$999');
});

test('un retiro de la wallet sale como salida aunque el monto llegue en positivo', async () => {
  const out = await textOf('wallet', entry({ title: 'RD$500.00', status: 'DEBIT' }));
  expect(out).toContain('-RD$500.00');
  const income = await textOf('wallet', entry({ title: 'RD$750.00', status: 'CREDIT' }));
  expect(income).toContain('+RD$750.00');
});
