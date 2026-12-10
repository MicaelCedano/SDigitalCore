import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AppProvider } from '../src/state/AppContext';
import { QcReviewDetails } from '../src/screens/QcReviewDetails';
import type { QcReview } from '../src/services/native';

async function renderReview(review: QcReview | null | undefined) {
  let app!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    app = ReactTestRenderer.create(
      <AppProvider>
        <QcReviewDetails review={review} />
      </AppProvider>,
    );
  });
  const rendered = JSON.stringify(app.toJSON());
  await ReactTestRenderer.act(async () => app.unmount());
  return rendered;
}

test('renders reviewer, both notes, local date and a zero battery reading', async () => {
  const rendered = await renderReview({
    reviewerName: 'Revisor de prueba',
    reviewedAt: '2026-10-23T14:30:00Z',
    functionalityNotes: 'Pantalla con rayas',
    physicalNotes: 'Golpe en esquina',
    grade: 'B',
    batteryHealth: 0,
  });
  for (const text of [
    'Revisor de prueba',
    'Pantalla con rayas',
    'Golpe en esquina',
    'República Dominicana',
  ])
    expect(rendered).toContain(text);
  expect(rendered).toContain('Salud de batería: ');
  expect(rendered).not.toContain('Sin observaciones');
});

test('distinguishes an older API from no review and from a review without notes', async () => {
  expect(await renderReview(undefined)).toContain(
    'Esta conexión todavía no entrega',
  );
  expect(await renderReview(null)).toContain(
    'No hay una revisión QC completada',
  );
  const empty = await renderReview({
    reviewerName: '',
    reviewedAt: null,
    functionalityNotes: null,
    physicalNotes: null,
    grade: null,
    batteryHealth: null,
  });
  expect(empty).toContain('Revisor no registrado');
  expect(empty).toContain('Sin observaciones funcionales registradas.');
  expect(empty).toContain('Fecha de revisión no registrada');
});
