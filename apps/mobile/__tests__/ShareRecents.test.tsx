import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AppProvider, useApp } from '../src/state/AppContext';
import { core, type ImeiResult } from '../src/services/native';
import { equipmentShareText } from '../src/services/share';
import { demoResults, demoSearchResults, readPreferences } from '../src/data/demo';
import {
  EMPTY_RECENTS,
  MAX_RECENTS,
  pushRecent,
  readRecents,
  recentsFor,
  withRecent,
  withoutRecents,
} from '../src/data/recents';

test('share text includes the QC review and omits empty fields', () => {
  const reviewed = demoSearchResults([]).find(
    item => item.imei === '000000000000004',
  ) as ImeiResult;
  const text = equipmentShareText(reviewed);
  for (const expected of [
    '*Ficha del equipo · SDigitalCore*',
    'Equipo: Samsung A17',
    'IMEI: 000000000000004',
    'Estado: No funcional',
    'Documento: QC-DEMO-004',
    '*Revisión QC*',
    'Revisado por: Revisor de ejemplo · DEMO',
    'Grado: B',
    'Batería: 92%',
    'Observaciones funcionales: La pantalla presenta rayas',
    'Observaciones físicas: Marca visible',
  ])
    expect(text).toContain(expected);
  expect(text).toMatch(/Fecha: .*2026/);

  const bare = equipmentShareText({
    ...demoResults[0],
    documentNumber: '',
    date: 'no-date',
    qcReview: {
      reviewerName: 'Ana',
      reviewedAt: null,
      functionalityNotes: '   ',
      physicalNotes: null,
      grade: null,
      batteryHealth: 0,
    },
  });
  expect(bare).toContain('IMEI: 000000000000001');
  expect(bare).toContain('Batería: 0%');
  expect(bare).not.toMatch(/Documento|Fecha|Grado|Observaciones|undefined|null/);
  expect(equipmentShareText(demoResults[1])).not.toContain('Revisión QC');
});

test('recents keep newest first, no duplicates, valid queries and at most 8', () => {
  let items: string[] = [];
  for (let i = 1; i <= 10; i++) items = pushRecent(items, `00000000000000${i}`);
  expect(items).toHaveLength(MAX_RECENTS);
  expect(items[0]).toBe('0000000000000010');
  items = pushRecent(items, '000000000000005');
  expect(items[0]).toBe('000000000000005');
  expect(items.filter(v => v === '000000000000005')).toHaveLength(1);
  expect(pushRecent(items, 'a')).toBe(items);
  expect(pushRecent(items, '<script>')).toBe(items);
});

test('demo and real-account recents stay separate and are tied to the account', () => {
  let recents = withRecent(EMPTY_RECENTS, 'demo', 'demo', '000000000000001');
  recents = withRecent(recents, 'live', 'user-a', '356789012345678');
  expect(recentsFor(recents, 'demo', 'demo')).toEqual(['000000000000001']);
  expect(recentsFor(recents, 'live', 'user-a')).toEqual(['356789012345678']);
  expect(recentsFor(recents, 'live', 'user-b')).toEqual([]);
  expect(recentsFor(recents, null, undefined)).toEqual([]);
  const other = withRecent(recents, 'live', 'user-b', '111111111111111');
  expect(other.live).toEqual({ owner: 'user-b', items: ['111111111111111'] });
  expect(withoutRecents(recents, 'live')).toEqual({
    demo: ['000000000000001'],
    live: null,
  });
  expect(
    readRecents({ demo: ['ok123', 5, 'ok123', '!!'], live: { owner: '', items: ['x12'] } }),
  ).toEqual({ demo: ['ok123'], live: null });
  expect(
    readPreferences(JSON.stringify({ recents: { demo: ['abc123'] } })).recents,
  ).toEqual({ demo: ['abc123'], live: null });
});

test('logging out clears real-account recents but keeps the demo ones', async () => {
  (core.workspace as jest.Mock).mockRejectedValue(new Error('offline'));
  let app!: ReturnType<typeof useApp>;
  function Probe() {
    app = useApp();
    return null;
  }
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
  });
  await ReactTestRenderer.act(async () => app.enterDemo());
  await ReactTestRenderer.act(async () => app.addRecentSearch('000000000000001'));
  expect(app.recentSearches).toEqual(['000000000000001']);
  await ReactTestRenderer.act(async () =>
    app.connected({ id: 'user-a', name: 'Ana', email: 'ana@example.com' }),
  );
  expect(app.recentSearches).toEqual([]);
  await ReactTestRenderer.act(async () => app.addRecentSearch('356789012345678'));
  expect(app.recentSearches).toEqual(['356789012345678']);
  await ReactTestRenderer.act(async () => app.leave());
  const saved = JSON.parse(
    (core.setPreferences as jest.Mock).mock.calls.at(-1)[0],
  );
  expect(saved.recents).toEqual({ demo: ['000000000000001'], live: null });
  expect(core.logout).toHaveBeenCalled();
  await ReactTestRenderer.act(async () => app.enterDemo());
  expect(app.recentSearches).toEqual(['000000000000001']);
  await ReactTestRenderer.act(async () => app.clearRecentSearches());
  expect(app.recentSearches).toEqual([]);
  await ReactTestRenderer.act(async () => renderer.unmount());
});
