import React from 'react';
import { Alert, Text, TextInput } from 'react-native';
import Renderer, { act } from 'react-test-renderer';
import { QcDeviceScreen } from '../src/screens/QcScreens';
import { Button } from '../src/design-system/ui';
import { core } from '../src/services/native';
import { parseQcDetail, parseQcPage, QcSubmission } from '../src/services/qc';
import type { QcDetail, QcCommand } from '../../../lib/mobile/qc-contract';

const mockLeave = jest.fn();
const mockReload = jest.fn();
const mockApp = {
  mode: 'live',
  user: { id: 'qc-test', name: 'Revisor de prueba' },
  dark: false,
  leave: mockLeave,
  reloadModules: mockReload,
};
jest.mock('../src/state/AppContext', () => ({ useApp: () => mockApp }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn(), dispatch: jest.fn() }),
  useRoute: () => ({ params: { deviceId: 'device-test' } }),
  usePreventRemove: jest.fn(),
  useFocusEffect: jest.fn(),
}));
const fixture: QcDetail = {
  device: {
    id: 'device-test',
    imei: '000000000000001',
    model: 'Samsung A17',
    batchId: 'lot-test',
    batchNumber: 'LOT-TEST',
    updatedAt: '2026-10-23T12:00:00Z',
    assignee: 'Revisor de prueba',
    canReview: true,
    result: null,
  },
  inspections: [
    {
      id: 'inspection-old',
      result: 'FUNCTIONAL',
      grade: 'B',
      batteryHealth: 0,
      functionalityNotes: 'Observación del revisor original',
      physicalNotes: null,
      reviewerNameSnapshot: 'Alejandro de prueba',
      reviewedAt: '2026-10-22T16:00:00Z',
      createdAt: '2026-10-22T16:00:00Z',
      status: 'COMPLETED',
    },
  ],
  photos: [],
};
const flatten = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : Array.isArray(value)
    ? value.map(flatten).join(' ')
    : '';
const text = (view: Renderer.ReactTestRenderer) =>
  view.root
    .findAllByType(Text)
    .map(node => flatten(node.props.children))
    .join(' ');
const button = (view: Renderer.ReactTestRenderer, label: string) =>
  view.root.findAllByType(Button).find(node => node.props.label === label)!;
async function render() {
  let view!: Renderer.ReactTestRenderer;
  await act(async () => {
    view = Renderer.create(<QcDeviceScreen />);
  });
  return view;
}
beforeEach(() => {
  jest.clearAllMocks();
  mockApp.mode = 'live';
  jest.mocked(core.qcDetail).mockResolvedValue(JSON.stringify(fixture));
  jest.mocked(core.saveQcReview).mockResolvedValue('{"success":true}');
  jest
    .mocked(core.uploadQcPhoto)
    .mockResolvedValue('{"success":true,"uploaded":1}');
  jest
    .mocked(core.newCommandId)
    .mockResolvedValue('569076c2-dae2-4adc-908b-c339abdb8caf');
});

test('a real QC route cannot make production requests in demo mode', async () => {
  mockApp.mode = 'demo';
  const view = await render();
  expect(core.qcDetail).not.toHaveBeenCalled();
  expect(core.saveQcReview).not.toHaveBeenCalled();
  expect(view.root.findAllByType(TextInput)).toHaveLength(0);
  await act(async () => view.unmount());
});

test('real review is confirmed explicitly and preserves the original reviewer and observation in history', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const view = await render();
  expect(text(view)).toContain('Alejandro de prueba');
  expect(text(view)).toContain('Observación del revisor original');
  await act(async () =>
    button(view, 'Registrar revisión real').props.onPress(),
  );
  expect(core.saveQcReview).not.toHaveBeenCalled();
  expect(text(view)).toContain('Selecciona el resultado');
  await act(async () => {
    view.root
      .findAllByProps({ accessibilityLabel: 'No funcional' })[0]
      .props.onPress();
    view.root
      .findAllByProps({ accessibilityLabel: 'Grado C' })[0]
      .props.onPress();
    view.root
      .findByProps({
        accessibilityLabel: 'Observaciones de Calidad',
        multiline: true,
      })
      .props.onChangeText('Detalle de prueba');
  });
  await act(async () =>
    button(view, 'Registrar revisión real').props.onPress(),
  );
  expect(core.saveQcReview).not.toHaveBeenCalled();
  expect(alert.mock.calls.at(-1)?.[1]).toContain('000000000000001');
  expect(alert.mock.calls.at(-1)?.[1]).toContain('Revisor de prueba');
  const choices = alert.mock.calls.at(-1)![2]!;
  expect(choices.find(choice => choice.text === 'Cancelar')?.style).toBe(
    'cancel',
  );
  await act(async () =>
    choices.find(choice => choice.text === 'Registrar revisión')!.onPress!(),
  );
  expect(core.saveQcReview).toHaveBeenCalledTimes(1);
  const payload = JSON.parse(jest.mocked(core.saveQcReview).mock.calls[0][0]);
  expect(payload).toMatchObject({
    deviceId: 'device-test',
    result: 'NON_FUNCTIONAL',
    grade: 'C',
    notes: 'Detalle de prueba',
    mobile: {
      expectedBatchId: 'lot-test',
      commandId: '569076c2-dae2-4adc-908b-c339abdb8caf',
    },
  });
  expect(text(view)).toContain('Revisión registrada y fotos confirmadas');
  await act(async () => view.unmount());
  alert.mockRestore();
});

test('read-only details have history and no mutable form', async () => {
  jest.mocked(core.qcDetail).mockResolvedValue(
    JSON.stringify({
      ...fixture,
      device: { ...fixture.device, canReview: false },
    }),
  );
  const view = await render();
  expect(text(view)).toContain('Alejandro de prueba');
  expect(view.root.findAllByType(TextInput)).toHaveLength(0);
  expect(
    view.root
      .findAllByType(Button)
      .some(node => node.props.label === 'Registrar revisión real'),
  ).toBe(false);
  expect(core.saveQcReview).not.toHaveBeenCalled();
  await act(async () => view.unmount());
});

test('an expired session clears the app; permission revocation refreshes permissions', async () => {
  jest
    .mocked(core.qcDetail)
    .mockRejectedValueOnce(
      Object.assign(new Error('Sesión vencida'), { code: 'CORE_AUTH' }),
    );
  const view = await render();
  expect(mockLeave).toHaveBeenCalledTimes(1);
  expect(text(view)).not.toContain('Samsung A17');
  jest
    .mocked(core.qcDetail)
    .mockRejectedValueOnce(
      Object.assign(new Error('Sin permiso'), { code: 'CORE_FORBIDDEN' }),
    );
  await act(async () =>
    button(view, 'Actualizar equipo e historial').props.onPress(),
  );
  expect(mockReload).toHaveBeenCalledTimes(1);
  expect(view.root.findAllByType(TextInput)).toHaveLength(0);
  await act(async () => view.unmount());
});

test('permission loss discards the rejected command before a new review can be submitted', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest
    .mocked(core.saveQcReview)
    .mockRejectedValueOnce(
      Object.assign(new Error('Asignación revocada'), {
        code: 'CORE_FORBIDDEN',
      }),
    )
    .mockResolvedValueOnce('{"success":true}');
  const view = await render();
  async function fill(grade: string, notes: string) {
    await act(async () => {
      view.root
        .findAllByProps({ accessibilityLabel: 'No funcional' })[0]
        .props.onPress();
      view.root
        .findAllByProps({ accessibilityLabel: `Grado ${grade}` })[0]
        .props.onPress();
      view.root
        .findByProps({
          accessibilityLabel: 'Observaciones de Calidad',
          multiline: true,
        })
        .props.onChangeText(notes);
    });
    await act(async () =>
      button(view, 'Registrar revisión real').props.onPress(),
    );
    await act(async () =>
      alert.mock.calls
        .at(-1)![2]!
        .find(choice => choice.text === 'Registrar revisión')!.onPress!(),
    );
  }
  await fill('C', 'Primer envío rechazado');
  expect(mockReload).toHaveBeenCalled();
  expect(view.root.findAllByType(TextInput)).toHaveLength(0);
  await act(async () =>
    button(view, 'Actualizar equipo e historial').props.onPress(),
  );
  await fill('D', 'Nueva revisión confirmada');
  expect(core.saveQcReview).toHaveBeenCalledTimes(2);
  const second = JSON.parse(jest.mocked(core.saveQcReview).mock.calls[1][0]);
  expect(second.grade).toBe('D');
  expect(second.notes).toBe('Nueva revisión confirmada');
  await act(async () => view.unmount());
  alert.mockRestore();
});

test('photo retries preserve the inspection receipt and retry only unfinished photos', async () => {
  const command: QcCommand = {
    deviceId: 'device-test',
    result: 'NON_FUNCTIONAL',
    grade: 'C',
    notes: 'Test',
    mobile: {
      commandId: 'command-test',
      expectedUpdatedAt: fixture.device.updatedAt,
      expectedBatchId: 'lot-test',
      checklist: [],
    },
  };
  const submission = new QcSubmission(command, [
    { uri: 'content://photo-1', commandId: 'photo-1' },
    { uri: 'content://photo-2', commandId: 'photo-2' },
  ]);
  jest
    .mocked(core.uploadQcPhoto)
    .mockResolvedValueOnce('{"success":true,"uploaded":1}')
    .mockRejectedValueOnce(new Error('Network interrupted'))
    .mockResolvedValueOnce('{"success":true,"uploaded":1}');
  await expect(submission.send()).rejects.toThrow('Network interrupted');
  expect(submission.reviewed).toBe(true);
  expect(submission.remaining.map(item => item.commandId)).toEqual(['photo-2']);
  await submission.send();
  expect(core.saveQcReview).toHaveBeenCalledTimes(1);
  expect(core.uploadQcPhoto).toHaveBeenCalledTimes(3);
  expect(submission.remaining).toHaveLength(0);
  expect(
    jest.mocked(core.uploadQcPhoto).mock.calls.map(args => args[1]),
  ).toEqual(['photo-1', 'photo-2', 'photo-2']);
});

test('an ambiguous review retry resends exactly the same command ID and payload', async () => {
  const command: QcCommand = {
    deviceId: 'device-test',
    result: 'NON_FUNCTIONAL',
    grade: 'C',
    notes: 'Test',
    mobile: {
      commandId: 'stable-command',
      expectedUpdatedAt: fixture.device.updatedAt,
      expectedBatchId: 'lot-test',
      checklist: [],
    },
  };
  const submission = new QcSubmission(command, []);
  jest
    .mocked(core.saveQcReview)
    .mockRejectedValueOnce(new Error('Response lost'))
    .mockResolvedValueOnce('{"success":true,"replayed":true}');
  await expect(submission.send()).rejects.toThrow('Response lost');
  await submission.send();
  expect(core.saveQcReview).toHaveBeenCalledTimes(2);
  expect(jest.mocked(core.saveQcReview).mock.calls[0][0]).toBe(
    jest.mocked(core.saveQcReview).mock.calls[1][0],
  );
});

test('wire responses reject unsafe photo URLs and malformed permission flags', () => {
  expect(() =>
    parseQcDetail(
      JSON.stringify({
        ...fixture,
        photos: [{ id: 'x', url: 'http://unsafe.example/photo.jpg' }],
      }),
    ),
  ).toThrow();
  expect(() =>
    parseQcPage(
      JSON.stringify({
        devices: [{ ...fixture.device, canReview: 'yes' }],
        page: 1,
        hasMore: false,
      }),
    ),
  ).toThrow();
});
