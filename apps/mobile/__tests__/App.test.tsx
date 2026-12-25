/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import { core } from '../src/services/native';

test('opens the demo without login or production lookup requests', async () => {
  let app!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  expect(
    app.root.findAllByProps({ testID: 'enter-demo' }).length,
  ).toBeGreaterThan(0);
  await ReactTestRenderer.act(async () => {
    app.root.findAllByProps({ testID: 'enter-demo' })[0].props.onPress();
  });
  expect(JSON.stringify(app.toJSON())).toContain('Tu día,');
  expect(core.login).not.toHaveBeenCalled();
  expect(core.searchImei).not.toHaveBeenCalled();
  await ReactTestRenderer.act(async () => app.unmount());
});
