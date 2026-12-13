import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { WarehouseOperationalScreen } from '../src/screens/WarehouseScreens';
import {
  fetchWarehouseOverview,
  submitStockCount,
  submitGoodsReceipt,
  submitMovement,
} from '../src/services/warehouse';

const mockApp = {
  mode: 'demo',
  user: { id: 'warehouse-tester', name: 'Tester Almacen' },
  dark: false,
  leave: jest.fn(),
  reloadModules: jest.fn(),
};

jest.mock('../src/state/AppContext', () => ({
  useApp: () => mockApp,
}));

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn(), dispatch: jest.fn(), navigate: jest.fn() }),
  useRoute: () => ({ params: {} }),
  usePreventRemove: jest.fn(),
  useFocusEffect: jest.fn(),
}));

describe('Mobile Warehouse Operational Flow', () => {
  it('loads demo warehouse overview with products and branches', async () => {
    const data = await fetchWarehouseOverview('demo');
    expect(data.products.length).toBeGreaterThan(0);
    expect(data.branches).toContain('Casita Central');
    expect(data.products[0]).toHaveProperty('code');
    expect(data.products[0]).toHaveProperty('totalUnits');
  });

  it('submits a stock count in demo mode and updates inventory', async () => {
    const overview = await fetchWarehouseOverview('demo');
    const firstProduct = overview.products[0];
    const newCounted = firstProduct.totalUnits + 5;

    const res = await submitStockCount('demo', {
      branch: 'Casita Central',
      notes: 'Test de conteo',
      items: [
        {
          productId: firstProduct.id,
          code: firstProduct.code,
          name: firstProduct.name,
          theoreticalUnits: firstProduct.totalUnits,
          countedUnits: newCounted,
        },
      ],
    });

    expect(res.success).toBe(true);
    const updatedOverview = await fetchWarehouseOverview('demo');
    const updatedProduct = updatedOverview.products.find(p => p.id === firstProduct.id);
    expect(updatedProduct?.totalUnits).toBe(newCounted);
  });

  it('submits a goods receipt in demo mode and adds stock', async () => {
    const overview = await fetchWarehouseOverview('demo');
    const targetProduct = overview.products[0];
    const prevUnits = targetProduct.totalUnits;

    const res = await submitGoodsReceipt('demo', {
      supplierName: 'Distribuidora Global Tech',
      branch: 'Casita Central',
      notes: 'Test de recibo',
      items: [
        {
          productId: targetProduct.id,
          brand: targetProduct.brand,
          model: targetProduct.name,
          color: targetProduct.color || 'Negro',
          capacity: targetProduct.capacity || '128 GB',
          boxes: 1,
          unitsPerBox: 10,
          looseUnits: 0,
          quantity: 10,
          notes: '',
          imeis: [],
        },
      ],
    });

    expect(res.success).toBe(true);
    const updatedOverview = await fetchWarehouseOverview('demo');
    const updatedProduct = updatedOverview.products.find(p => p.id === targetProduct.id);
    expect(updatedProduct?.totalUnits).toBe(prevUnits + 10);
  });

  it('submits a warehouse movement in demo mode', async () => {
    const overview = await fetchWarehouseOverview('demo');
    const targetProduct = overview.products[0];
    const prevUnits = targetProduct.totalUnits;

    const res = await submitMovement('demo', {
      type: 'OUT',
      sourceLocation: 'Casita Central',
      targetLocation: '',
      productId: targetProduct.id,
      boxes: 0,
      units: 2,
      reason: 'Prueba de salida',
      note: '',
    });

    expect(res.success).toBe(true);
    const updatedOverview = await fetchWarehouseOverview('demo');
    const updatedProduct = updatedOverview.products.find(p => p.id === targetProduct.id);
    expect(updatedProduct?.totalUnits).toBe(prevUnits - 2);
  });

  it('renders WarehouseOperationalScreen without crashing', async () => {
    let tree: Renderer.ReactTestRenderer | null = null;
    await act(async () => {
      tree = Renderer.create(<WarehouseOperationalScreen initialTab="count" />);
    });
    expect(tree).not.toBeNull();
  });
});
