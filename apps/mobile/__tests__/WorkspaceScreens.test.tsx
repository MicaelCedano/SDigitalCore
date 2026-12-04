import React from 'react';
import { Text } from 'react-native';
import Renderer, { act } from 'react-test-renderer';
import { WorkspaceList } from '../src/screens/WorkspaceScreens';
import { core } from '../src/services/native';
import { demoWorkspace } from '../src/data/workspace-demo';
import {
  parseWorkspaceCatalog,
  parseWorkspacePage,
} from '../src/services/workspace';
import { WORKSPACE_MODULES } from '../../../lib/mobile/workspace-contract';

const flatten = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : Array.isArray(value)
    ? value.map(flatten).join(' ')
    : '';
const textOf = (component: Renderer.ReactTestRenderer) =>
  component.root
    .findAllByType(Text)
    .map(node => flatten(node.props.children))
    .join(' ');
const mockNavigate = jest.fn();
const mockApp = { mode: 'live', user: { id: 'employee' }, dark: false };
jest.mock('../src/state/AppContext', () => ({ useApp: () => mockApp }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockApp.mode = 'live';
});
afterEach(() => {
  jest.useRealTimers();
});
async function tick(milliseconds = 0) {
  await act(async () => {
    jest.advanceTimersByTime(milliseconds);
  });
}

test('every demo module is native, searchable and isolated from live requests', async () => {
  mockApp.mode = 'demo';
  for (const module of WORKSPACE_MODULES) {
    let component!: Renderer.ReactTestRenderer;
    await act(async () => {
      component = Renderer.create(<WorkspaceList moduleKey={module.key} />);
    });
    await tick();
    const sample = demoWorkspace(module.key, '', 1);
    expect(textOf(component)).toContain(sample.entries[0].title);
    await act(async () =>
      component.root
        .findAllByProps({
          accessibilityLabel: `Ver ${sample.entries[0].title}`,
        })[0]
        .props.onPress(),
    );
    expect(mockNavigate).toHaveBeenLastCalledWith('WorkspaceDetail', {
      module: module.key,
      item: sample.entries[0],
    });
    await act(async () => component.unmount());
  }
  expect(core.workspace).not.toHaveBeenCalled();
});

test('late responses cannot replace a newer module search', async () => {
  let oldResolve!: (value: string) => void;
  jest.mocked(core.workspace).mockImplementation((_module, query) =>
    query
      ? Promise.resolve(
          JSON.stringify({
            ...demoWorkspace('almacen', '', 1),
            entries: [
              {
                ...demoWorkspace('almacen', '', 1).entries[0],
                title: 'Nueva búsqueda',
              },
            ],
          }),
        )
      : new Promise(resolve => {
          oldResolve = resolve;
        }),
  );
  let component!: Renderer.ReactTestRenderer;
  await act(async () => {
    component = Renderer.create(<WorkspaceList moduleKey="almacen" />);
  });
  await tick();
  await act(async () =>
    component.root
      .findAllByProps({ accessibilityLabel: 'Buscar en Almacén' })[0]
      .props.onChangeText('Nueva'),
  );
  await tick(300);
  await act(async () =>
    oldResolve(
      JSON.stringify({
        ...demoWorkspace('almacen', '', 1),
        entries: [
          {
            ...demoWorkspace('almacen', '', 1).entries[0],
            title: 'Respuesta vieja',
          },
        ],
      }),
    ),
  );
  expect(textOf(component)).toContain('Nueva búsqueda');
  expect(textOf(component)).not.toContain('Respuesta vieja');
  await act(async () => component.unmount());
});

test('failed live queries show a retry and never manufacture a zero balance', async () => {
  jest
    .mocked(core.workspace)
    .mockRejectedValueOnce(new Error('Sin conexión'))
    .mockResolvedValue(JSON.stringify(demoWorkspace('wallet', '', 1)));
  let component!: Renderer.ReactTestRenderer;
  await act(async () => {
    component = Renderer.create(<WorkspaceList moduleKey="wallet" />);
  });
  await tick();
  expect(textOf(component)).toContain('Sin conexión');
  expect(textOf(component)).not.toContain('RD$ 0');
  const retry = component.root.findAllByProps({
    label: 'Reintentar consulta',
  })[0];
  await act(async () => retry.props.onPress());
  await tick();
  expect(textOf(component)).toContain('12,450');
  await act(async () => component.unmount());
});

test('wire contracts reject unknown modules and ignore remote navigation metadata', () => {
  expect(() =>
    parseWorkspaceCatalog('{"modules":[{"key":"unknown"}]}'),
  ).toThrow();
  expect(
    parseWorkspaceCatalog(
      '{"modules":[{"key":"wallet","path":"https://outside.example"}]}',
    ).modules[0].path,
  ).toBe('/wallet');
  const result = demoWorkspace('recibos', '', 1);
  expect(
    parseWorkspacePage(JSON.stringify(result)).entries[0].lines[0].subtitle,
  ).toContain('000000000000002');
  expect(() =>
    parseWorkspacePage(
      JSON.stringify({
        ...result,
        entries: [
          { ...result.entries[0], fields: [{ label: 'Dato', value: 42 }] },
        ],
      }),
    ),
  ).toThrow();
});
