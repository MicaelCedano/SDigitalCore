import {
  existingAppUrl,
  parseSession,
  parseSearch,
  scannedQuery,
  validQuery,
} from '../src/services/native';
import {
  demoSearchResults,
  readPreferences,
  replaceDraft,
  type Draft,
} from '../src/data/demo';

test('preserves leading zeroes and extracts IMEI from barcode labels', () => {
  expect(scannedQuery('IMEI: 000000000000001')).toBe('000000000000001');
  expect(scannedQuery(' SN-001 ')).toBe('SN-001');
  expect(validQuery('000000000000001')).toBe(true);
  expect(validQuery('12')).toBe(false);
  expect(validQuery('http://outside.test')).toBe(false);
});

test('external navigation is restricted to the existing Core origin', () => {
  expect(existingAppUrl('/qc?q=123')).toBe(
    'https://sdigitalcore.vercel.app/qc?q=123',
  );
  for (const value of [
    '//evil.example',
    'https://evil.example',
    '/\\evil.example',
    '/\nwrong',
  ]) {
    expect(() => existingAppUrl(value)).toThrow();
  }
});

test('rejects missing identity and malformed lookup responses', () => {
  expect(() => parseSession('{}')).toThrow();
  expect(() =>
    parseSession('{"user":{"email":"demo@example.test"}}'),
  ).toThrow();
  expect(
    parseSession(
      '{"user":{"id":"demo","email":"demo@example.test","name":"Demo"},"expires":"2026-12-01"}',
    ).user.id,
  ).toBe('demo');
  expect(() => parseSearch('{"results":{},"hasMore":false}')).toThrow();
  expect(() => parseSearch('{"results":[{}],"hasMore":false}')).toThrow();
});

test('restores validated local demo drafts and replaces rather than duplicates them', () => {
  const draft: Draft = {
    id: 'demo-qc-01',
    imei: '000000000000001',
    model: 'Demo',
    result: 'defect',
    notes: 'Pantalla',
    photos: ['content://demo/image'],
    savedAt: '2026-10-23T12:00:00Z',
  };
  expect(readPreferences('invalid')).toEqual({
    theme: 'system',
    drafts: [],
    recents: { demo: [], live: null },
  });
  expect(
    readPreferences(
      JSON.stringify({
        theme: 'dark',
        drafts: [
          draft,
          { ...draft, id: 'bad', photos: ['https://outside.example/photo'] },
        ],
      }),
    ),
  ).toEqual({
    theme: 'dark',
    drafts: [draft],
    recents: { demo: [], live: null },
  });
  const changed = { ...draft, notes: 'Pantalla y cámara' };
  expect(replaceDraft([draft], changed)).toEqual([changed]);
  const lookup = demoSearchResults([changed]).find(
    item => item.id === draft.id,
  );
  expect(lookup?.qcReview?.functionalityNotes).toBe('Pantalla y cámara');
  expect(lookup?.qcReview?.reviewedAt).toBe(draft.savedAt);
});

test('accepts older search results and preserves validated QC reviewer and original notes', () => {
  const base = { id: 'qc-1', imei: '000000000000004', title: 'A17' };
  const response = (item: object) =>
    JSON.stringify({ results: [item], hasMore: false, page: 1 });
  expect(parseSearch(response(base)).results[0].qcReview).toBeUndefined();
  const review = {
    reviewerName: 'Revisor de prueba',
    reviewedAt: null,
    functionalityNotes: 'Nota original\nSegunda línea',
    physicalNotes: null,
    grade: null,
    batteryHealth: 0,
  };
  expect(
    parseSearch(response({ ...base, qcReview: review })).results[0].qcReview,
  ).toEqual(review);
  expect(() =>
    parseSearch(
      response({ ...base, qcReview: { ...review, functionalityNotes: 42 } }),
    ),
  ).toThrow();
});
