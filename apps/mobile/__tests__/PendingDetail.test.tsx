import React from 'react';
import { Alert, type AlertButton } from 'react-native';
import Renderer, { act } from 'react-test-renderer';
import * as LocalAuthentication from 'expo-local-authentication';
import { PendingDetail } from '../src/screens/PendingDetail';
import { Button } from '../src/design-system/ui';
import { decide, getPendingDetail } from '../src/api/endpoints';

jest.mock('../src/state/AppContext', () => ({
  useApp: () => ({ dark: false }),
}));
jest.mock('../src/api/endpoints', () => ({
  decide: jest.fn(async () => ({})),
  getPendingDetail: jest.fn(),
}));
jest.mock('../src/native', () => ({
  native: { refreshWidget: jest.fn(async () => null) },
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = require('react');
    useEffect(effect, [effect]);
  },
}));

const detail = {
  kind: 'reparacion' as const,
  id: 'r1',
  code: 'REP-1',
  title: 'Técnico de prueba',
  subtitle: '3 equipos',
  amount: 150,
  date: null,
  fields: [],
  lines: [],
  linesTitle: 'IMEI',
  documents: [],
  actions: [
    { decision: 'approve' as const, label: 'Aprobar pago', success: 'Listo' },
  ],
  version: 'v'.repeat(24),
};

/** Toca el botón y confirma en el diálogo. */
async function approve() {
  jest.mocked(getPendingDetail).mockResolvedValue(detail);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let view!: Renderer.ReactTestRenderer;
  await act(async () => {
    view = Renderer.create(
      <PendingDetail kind="reparacion" id="r1" done={jest.fn()} />,
    );
  });
  await act(async () =>
    view.root.findByType(Button).props.onPress(),
  );
  expect(decide).not.toHaveBeenCalled();
  const choices = alert.mock.calls[0][2] as AlertButton[];
  await act(async () => choices[1].onPress!());
  await act(async () => view.unmount());
  alert.mockRestore();
}

beforeEach(() => jest.clearAllMocks());

test('un pago pide confirmación y huella antes de enviarse', async () => {
  await approve();
  expect(LocalAuthentication.authenticateAsync).toHaveBeenCalled();
  expect(decide).toHaveBeenCalledWith('reparacion', 'r1', {
    decision: 'approve',
    version: detail.version,
  });
});

test('sin huella confirmada no se aprueba nada', async () => {
  jest
    .mocked(LocalAuthentication.authenticateAsync)
    .mockResolvedValueOnce({ success: false, error: 'user_cancel' });
  await approve();
  expect(decide).not.toHaveBeenCalled();
});

test('un teléfono sin bloqueo de pantalla no puede aprobar pagos', async () => {
  jest.mocked(LocalAuthentication.getEnrolledLevelAsync).mockResolvedValueOnce(0);
  await approve();
  expect(decide).not.toHaveBeenCalled();
});
