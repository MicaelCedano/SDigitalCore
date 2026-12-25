import {
  WORKSPACE_MODULES,
  type WorkspaceEntry,
  type WorkspaceKey,
  type WorkspacePage,
} from '../../../../lib/mobile/workspace-contract';

const samples: Record<
  WorkspaceKey,
  Omit<WorkspaceEntry, 'id' | 'date' | 'lines'>
> = {
  qc: {
    title: 'Lote QC de ejemplo',
    subtitle: 'Suplidor de ejemplo',
    code: 'QC-DEMO-001',
    status: 'IN_REVIEW',
    fields: [
      { label: 'Equipos', value: '3' },
      { label: 'Revisados', value: '1' },
    ],
  },
  almacen: {
    title: 'Samsung Galaxy A17',
    subtitle: 'Negro · 128 GB · Ejemplo',
    code: 'DEMO-A17',
    status: 'ACTIVE',
    fields: [
      { label: 'Unidades disponibles', value: '24' },
      { label: 'Cajas', value: '2' },
      { label: 'Unidades por caja', value: '10' },
      { label: 'Unidades sueltas', value: '4' },
    ],
  },
  recibos: {
    title: 'Recibo de ejemplo',
    subtitle: 'Suplidor de ejemplo',
    code: 'REC-DEMO-001',
    status: 'COMPLETED',
    fields: [
      { label: 'Sucursal', value: 'Sucursal de ejemplo' },
      { label: 'Recibido por', value: 'Empleado de ejemplo' },
      {
        label: 'Observaciones',
        value: 'Mercancía ficticia para probar el detalle.',
      },
    ],
  },
  garantias: {
    title: 'iPhone 13',
    subtitle: 'Cliente de ejemplo',
    code: 'GAR-DEMO-001',
    imei: '000000000000001',
    status: 'IN_REPAIR',
    fields: [
      {
        label: 'Problema reportado',
        value: 'La cámara no enfoca. Caso ficticio para probar el seguimiento.',
      },
      { label: 'Cliente', value: 'Cliente de ejemplo' },
    ],
  },
  reparaciones: {
    title: 'Trabajo de ejemplo',
    subtitle: 'Técnico de ejemplo',
    code: 'REP-DEMO-001',
    status: 'PENDING_PAYMENT',
    fields: [
      { label: 'Equipos', value: '2' },
      {
        label: 'Observaciones',
        value: 'Reparación de ejemplo. No genera un pago.',
      },
    ],
  },
  desbloqueos: {
    title: 'iPhone 12',
    subtitle: 'Solicitud de ejemplo',
    code: 'DES-DEMO-001',
    status: 'PENDING_ADMIN',
    fields: [
      { label: 'Equipos', value: '1' },
      { label: 'Observaciones', value: 'Solicitud ficticia de desbloqueo.' },
    ],
  },
  'centro-trabajo': {
    title: 'Verificar recibo de mercancía',
    subtitle: 'almacen',
    code: 'TAREA-DEMO-001',
    status: 'IN_PROGRESS',
    fields: [
      { label: 'Prioridad', value: 'Alta' },
      {
        label: 'Descripción',
        value:
          'Contar las unidades y contrastar los IMEI del recibo de ejemplo.',
      },
      { label: 'Responsable', value: 'Empleado de ejemplo' },
    ],
  },
  facturas: {
    title: 'Conduce de ejemplo',
    subtitle: 'Cliente de ejemplo',
    code: 'CND-DEMO-001',
    status: 'EMITIDA',
    fields: [
      { label: 'Tipo', value: 'CONDUCE' },
      { label: 'Total', value: 'Documento de entrega' },
      { label: 'Sucursal', value: 'Sucursal de ejemplo' },
    ],
  },
  wallet: {
    title: 'Cuenta principal',
    subtitle: 'Mi cuenta · Ejemplo',
    code: '',
    status: 'ACCOUNT',
    fields: [
      { label: 'Saldo', value: 'RD$ 9,450.00' },
      { label: 'Tipo', value: 'Principal' },
    ],
  },
  configuracion: {
    title: 'Sucursal de ejemplo',
    subtitle: 'Dirección ficticia',
    code: 'SUC-DEMO-001',
    status: 'ACTIVE',
    fields: [
      { label: 'Dirección', value: 'Ubicación de ejemplo' },
      { label: 'Teléfono', value: 'Sin registrar' },
    ],
  },
};

export function demoWorkspace(
  key: WorkspaceKey,
  query: string,
  page: number,
): WorkspacePage {
  const sample = samples[key];
  const lines = ['recibos', 'reparaciones', 'desbloqueos', 'facturas'].includes(
    key,
  )
    ? [
        {
          title: 'Samsung Galaxy A17 · Ejemplo',
          subtitle: '1 unidad · IMEI 000000000000002',
        },
      ]
    : [];
  const all: WorkspaceEntry[] = [
    {
      ...sample,
      id: `workspace-demo-${key}`,
      date: '2026-10-23T14:00:00Z',
      lines,
    },
  ];
  if (key === 'wallet')
    all.push({
      id: 'workspace-demo-credit',
      title: 'RD$ 1,500.00',
      subtitle: 'Revisión de lote ficticia',
      code: '',
      status: 'CREDIT',
      date: '2026-10-23T13:00:00Z',
      fields: [{ label: 'Cuenta', value: 'Principal' }],
      lines: [],
    });
  const normalized = query.toLocaleLowerCase('es');
  return {
    module: key,
    title: WORKSPACE_MODULES.find(module => module.key === key)!.name,
    entries:
      page > 1
        ? []
        : all.filter(item =>
            JSON.stringify(item).toLocaleLowerCase('es').includes(normalized),
          ),
    metrics:
      key === 'wallet'
        ? [{ label: 'Saldo total de ejemplo', value: 'RD$ 12,450.00' }]
        : [{ label: 'Registro de ejemplo', value: '1' }],
    page,
    hasMore: false,
    notice:
      'Datos ficticios para explorar el módulo. No se consulta ni se modifica producción.',
    fetchedAt: '2026-10-23T14:00:00Z',
  };
}
