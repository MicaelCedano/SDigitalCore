import { core } from './native';
import type {
  GoodsReceiptSubmission,
  StockCountSubmission,
  WarehouseMovementSubmission,
  WarehouseOverviewData,
  WarehouseProductItem,
} from '../../../../lib/mobile/warehouse-contract';

export const DEMO_WAREHOUSE_PRODUCTS: WarehouseProductItem[] = [
  {
    id: 'demo-prod-1',
    code: 'DEMO-A17',
    name: 'Samsung Galaxy A17',
    brand: 'Samsung',
    color: 'Negro',
    capacity: '128 GB',
    description: 'Equipo de exhibición y almacén',
    boxes: 2,
    unitsPerBox: 10,
    looseUnits: 4,
    totalUnits: 24,
  },
  {
    id: 'demo-prod-2',
    code: 'IPH13-128-BLK',
    name: 'Apple iPhone 13',
    brand: 'Apple',
    color: 'Midnight',
    capacity: '128 GB',
    description: 'Lote grado A reacondicionado',
    boxes: 3,
    unitsPerBox: 10,
    looseUnits: 7,
    totalUnits: 37,
  },
  {
    id: 'demo-prod-3',
    code: 'IPH14P-256-GLD',
    name: 'Apple iPhone 14 Pro',
    brand: 'Apple',
    color: 'Gold',
    capacity: '256 GB',
    description: 'Grado A+',
    boxes: 1,
    unitsPerBox: 10,
    looseUnits: 2,
    totalUnits: 12,
  },
  {
    id: 'demo-prod-4',
    code: 'SAM-S24-256',
    name: 'Samsung Galaxy S24',
    brand: 'Samsung',
    color: 'Onyx Black',
    capacity: '256 GB',
    description: 'Nuevo en caja',
    boxes: 4,
    unitsPerBox: 5,
    looseUnits: 1,
    totalUnits: 21,
  },
  {
    id: 'demo-prod-5',
    code: 'XIA-RN13-128',
    name: 'Xiaomi Redmi Note 13',
    brand: 'Xiaomi',
    color: 'Azul',
    capacity: '128 GB',
    description: 'Gama media comercial',
    boxes: 5,
    unitsPerBox: 10,
    looseUnits: 0,
    totalUnits: 50,
  },
];

export const DEMO_BRANCHES = [
  'Casita Central',
  'Casita Caseta',
  'Sucursal Principal',
  'Taller República',
];

export const DEMO_SUPPLIERS = [
  'Distribuidora Global Tech',
  'Importaciones Santo Domingo',
  'Mayorista Caribe Celular',
  'Prime Wireless Solutions',
];

export interface WarehouseLocalState {
  products: WarehouseProductItem[];
  recentCounts: { id: string; branch: string; date: string; itemsCount: number }[];
  recentReceipts: { id: string; supplier: string; date: string; itemsCount: number }[];
  recentMovements: { id: string; title: string; date: string }[];
}

let localDemoState: WarehouseLocalState = {
  products: [...DEMO_WAREHOUSE_PRODUCTS],
  recentCounts: [],
  recentReceipts: [],
  recentMovements: [],
};

export async function fetchWarehouseOverview(
  mode: 'demo' | 'live',
): Promise<WarehouseOverviewData> {
  if (mode === 'demo') {
    return {
      products: localDemoState.products,
      branches: DEMO_BRANCHES,
      suppliers: DEMO_SUPPLIERS,
    };
  }

  const raw = await core.warehouseOverview();
  const parsed = JSON.parse(raw) as WarehouseOverviewData;
  return {
    products: parsed.products || [],
    branches: parsed.branches || DEMO_BRANCHES,
    suppliers: parsed.suppliers || DEMO_SUPPLIERS,
  };
}

export async function submitStockCount(
  mode: 'demo' | 'live',
  submission: StockCountSubmission,
): Promise<{ success: boolean; message: string }> {
  if (mode === 'demo') {
    // Apply count differences to local products
    localDemoState.products = localDemoState.products.map(product => {
      const counted = submission.items.find(item => item.productId === product.id);
      if (counted) {
        return {
          ...product,
          totalUnits: counted.countedUnits,
          looseUnits: counted.countedUnits % product.unitsPerBox,
          boxes: Math.floor(counted.countedUnits / product.unitsPerBox),
        };
      }
      return product;
    });

    localDemoState.recentCounts.unshift({
      id: `count-demo-${Date.now()}`,
      branch: submission.branch,
      date: new Date().toISOString(),
      itemsCount: submission.items.length,
    });

    return {
      success: true,
      message: `Conteo físico de ${submission.items.length} productos guardado en este dispositivo.`,
    };
  }

  const raw = await core.warehouseSubmit('stock-count', JSON.stringify(submission));
  return JSON.parse(raw);
}

export async function submitGoodsReceipt(
  mode: 'demo' | 'live',
  submission: GoodsReceiptSubmission,
): Promise<{ success: boolean; message: string }> {
  if (mode === 'demo') {
    submission.items.forEach(item => {
      const existing = localDemoState.products.find(
        p => p.id === item.productId || p.name.toLowerCase() === item.model.toLowerCase(),
      );
      if (existing) {
        existing.totalUnits += item.quantity;
        existing.looseUnits = existing.totalUnits % existing.unitsPerBox;
        existing.boxes = Math.floor(existing.totalUnits / existing.unitsPerBox);
      } else {
        localDemoState.products.unshift({
          id: `demo-prod-${Date.now()}`,
          code: `REC-${item.model.substring(0, 3).toUpperCase()}`,
          name: `${item.brand} ${item.model}`,
          brand: item.brand,
          color: item.color,
          capacity: item.capacity,
          boxes: item.boxes,
          unitsPerBox: item.unitsPerBox || 10,
          looseUnits: item.looseUnits,
          totalUnits: item.quantity,
        });
      }
    });

    localDemoState.recentReceipts.unshift({
      id: `rec-demo-${Date.now()}`,
      supplier: submission.supplierName,
      date: new Date().toISOString(),
      itemsCount: submission.items.length,
    });

    return {
      success: true,
      message: `Recibo de ${submission.supplierName} registrado con éxito (${submission.items.length} artículos).`,
    };
  }

  const raw = await core.warehouseSubmit('receipt', JSON.stringify(submission));
  return JSON.parse(raw);
}

export async function submitMovement(
  mode: 'demo' | 'live',
  submission: WarehouseMovementSubmission,
): Promise<{ success: boolean; message: string }> {
  const unitsCount = (submission.boxes > 0 ? submission.boxes * 10 : 0) + submission.units;

  if (mode === 'demo') {
    const product = localDemoState.products.find(p => p.id === submission.productId);
    if (product) {
      if (submission.type === 'OUT' || submission.type === 'TRANSFER') {
        product.totalUnits = Math.max(0, product.totalUnits - unitsCount);
      } else if (submission.type === 'IN') {
        product.totalUnits += unitsCount;
      }
      product.looseUnits = product.totalUnits % product.unitsPerBox;
      product.boxes = Math.floor(product.totalUnits / product.unitsPerBox);
    }

    localDemoState.recentMovements.unshift({
      id: `mov-demo-${Date.now()}`,
      title: `${submission.type}: ${product?.name ?? 'Producto'} (${unitsCount} unidades)`,
      date: new Date().toISOString(),
    });

    return {
      success: true,
      message: `Movimiento de ${submission.type} ejecutado correctamente.`,
    };
  }

  const raw = await core.warehouseSubmit('movement', JSON.stringify(submission));
  return JSON.parse(raw);
}
