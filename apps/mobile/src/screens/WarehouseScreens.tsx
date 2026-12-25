import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArrowLeftRight,
  Boxes,
  Check,
  CheckCircle2,
  ClipboardList,
  Minus,
  PackagePlus,
  Plus,
  ScanLine,
  Truck,
} from 'lucide-react-native';
import { Button, Card, Screen, Skeleton, useUI } from '../design-system/ui';
import { useApp } from '../state/AppContext';
import { core, errorText, scannedQuery } from '../services/native';
import {
  fetchWarehouseOverview,
  submitGoodsReceipt,
  submitMovement,
  submitStockCount,
} from '../services/warehouse';
import type {
  GoodsReceiptSubmission,
  WarehouseProductItem,
} from '../../../../lib/mobile/warehouse-contract';

type Tab = 'count' | 'receipt' | 'transfer' | 'stock';

export function WarehouseOperationalScreen({
  initialTab = 'count',
  back,
}: {
  initialTab?: Tab;
  back?: () => void;
}) {
  const { s, c } = useUI();
  const { mode } = useApp();
  const activeMode = mode ?? 'demo';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Overview data
  const [products, setProducts] = useState<WarehouseProductItem[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [suppliers, setSuppliers] = useState<string[]>([]);

  // 1. Conteo State
  const [countBranch, setCountBranch] = useState('Casita Central');
  const [countedMap, setCountedMap] = useState<Record<string, number>>({});
  const [countQuery, setCountQuery] = useState('');

  // 2. Recepción State
  const [recSupplier, setRecSupplier] = useState('');
  const [recBranch, setRecBranch] = useState('Casita Central');
  const [recNotes, setRecNotes] = useState('');
  const [recItems, setRecItems] = useState<GoodsReceiptSubmission['items']>([]);
  const [recSelectedProduct, setRecSelectedProduct] = useState<WarehouseProductItem | null>(null);
  const [recBoxes, setRecBoxes] = useState('1');
  const [recUnits, setRecUnits] = useState('10');

  // 3. Traslado State
  const [movType, setMovType] = useState<'TRANSFER' | 'IN' | 'OUT'>('TRANSFER');
  const [movSource, setMovSource] = useState('Casita Central');
  const [movTarget, setMovTarget] = useState('Casita Caseta');
  const [movProduct, setMovProduct] = useState<WarehouseProductItem | null>(null);
  const [movBoxes, setMovBoxes] = useState('0');
  const [movUnits, setMovUnits] = useState('1');
  const [movReason, setMovReason] = useState('Reabastecimiento de mostrador');

  // 4. Existencias State
  const [stockQuery, setStockQuery] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchWarehouseOverview(activeMode);
      setProducts(data.products);
      setBranches(data.branches);
      setSuppliers(data.suppliers);
      if (data.branches.length > 0) {
        setCountBranch(data.branches[0]);
        setRecBranch(data.branches[0]);
        setMovSource(data.branches[0]);
        if (data.branches.length > 1) {
          setMovTarget(data.branches[1]);
        }
      }
      if (data.suppliers.length > 0) {
        setRecSupplier(data.suppliers[0]);
      }
      // Initialize count map with current theoretical units
      const initialMap: Record<string, number> = {};
      data.products.forEach(p => {
        initialMap[p.id] = p.totalUnits;
      });
      setCountedMap(initialMap);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [activeMode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Escáner universal con cámara nativa (ZXing)
  async function handleScan(targetAction: 'count' | 'receipt' | 'transfer' | 'stock') {
    try {
      const scanned = await core.scan();
      if (!scanned) return;
      const clean = scannedQuery(scanned);

      // Buscar si coincide con código de producto, IMEI o nombre
      const found = products.find(
        p =>
          p.code.toLowerCase() === clean.toLowerCase() ||
          p.name.toLowerCase().includes(clean.toLowerCase()) ||
          clean.includes(p.code),
      );

      if (targetAction === 'count') {
        if (found) {
          setCountedMap(prev => ({
            ...prev,
            [found.id]: (prev[found.id] ?? 0) + 1,
          }));
          setNotice(`+1 a ${found.name} (${clean})`);
        } else {
          setCountQuery(clean);
          Alert.alert('Código escaneado', `Se leyó "${clean}". No coincide con un producto exacto.`);
        }
      } else if (targetAction === 'receipt') {
        if (found) {
          setRecSelectedProduct(found);
          setNotice(`Producto seleccionado: ${found.name}`);
        } else {
          Alert.alert('Nuevo producto', `Código escaneado: ${clean}. Puedes agregarlo al lote.`);
        }
      } else if (targetAction === 'transfer') {
        if (found) {
          setMovProduct(found);
          setNotice(`Producto seleccionado para traslado: ${found.name}`);
        } else {
          Alert.alert('Producto no encontrado', `Código escaneado: ${clean}`);
        }
      } else if (targetAction === 'stock') {
        setStockQuery(clean);
      }
    } catch (err) {
      setError(errorText(err));
    }
  }

  // Guardar Conteo
  async function saveCount() {
    if (busy || loading) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const itemsToSubmit = products.map(p => {
        const counted = countedMap[p.id] ?? p.totalUnits;
        return {
          productId: p.id,
          code: p.code,
          name: p.name,
          theoreticalUnits: p.totalUnits,
          countedUnits: counted,
        };
      });

      const res = await submitStockCount(activeMode, {
        branch: countBranch,
        notes: `Conteo físico realizado desde aplicación móvil (${itemsToSubmit.length} ítems)`,
        items: itemsToSubmit,
      });

      Alert.alert('Conteo Registrado', res.message);
      setNotice(res.message);
      void loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  // Agregar artículo al recibo
  function addItemToReceipt() {
    if (!recSelectedProduct) {
      Alert.alert('Atención', 'Selecciona o escanea un producto primero.');
      return;
    }
    const b = parseInt(recBoxes, 10) || 0;
    const u = parseInt(recUnits, 10) || 0;
    const total = (b * recSelectedProduct.unitsPerBox) + u;
    if (total <= 0) {
      Alert.alert('Atención', 'La cantidad a recibir debe ser mayor a 0.');
      return;
    }

    setRecItems(prev => [
      ...prev,
      {
        productId: recSelectedProduct.id,
        brand: recSelectedProduct.brand,
        model: recSelectedProduct.name,
        color: recSelectedProduct.color || '',
        capacity: recSelectedProduct.capacity || '',
        boxes: b,
        unitsPerBox: recSelectedProduct.unitsPerBox,
        looseUnits: u,
        quantity: total,
        notes: '',
        imeis: [],
      },
    ]);

    setRecSelectedProduct(null);
    setRecBoxes('1');
    setRecUnits('0');
    setNotice(`Agregado al recibo (${total} unidades)`);
  }

  // Guardar Recepción
  async function saveReceipt() {
    if (busy || loading || !recItems.length) {
      Alert.alert('Atención', 'Agrega al menos un artículo a la recepción.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await submitGoodsReceipt(activeMode, {
        supplierName: recSupplier || 'Proveedor General',
        branch: recBranch,
        notes: recNotes,
        items: recItems,
      });
      Alert.alert('Recepción Completada', res.message);
      setRecItems([]);
      setRecNotes('');
      void loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  // Ejecutar Traslado / Movimiento
  async function saveMovement() {
    if (busy || loading || !movProduct) {
      Alert.alert('Atención', 'Selecciona o escanea el producto a mover.');
      return;
    }
    const b = parseInt(movBoxes, 10) || 0;
    const u = parseInt(movUnits, 10) || 0;
    const total = (b * movProduct.unitsPerBox) + u;
    if (total <= 0) {
      Alert.alert('Atención', 'Indica al menos una unidad o caja a mover.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const res = await submitMovement(activeMode, {
        type: movType,
        sourceLocation: movSource,
        targetLocation: movType === 'TRANSFER' ? movTarget : '',
        productId: movProduct.id,
        boxes: b,
        units: u,
        reason: movReason,
        note: '',
      });
      Alert.alert('Movimiento Realizado', res.message);
      setMovProduct(null);
      setMovBoxes('0');
      setMovUnits('1');
      void loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const filteredCountProducts = products.filter(
    p =>
      p.name.toLowerCase().includes(countQuery.toLowerCase()) ||
      p.code.toLowerCase().includes(countQuery.toLowerCase()) ||
      p.brand.toLowerCase().includes(countQuery.toLowerCase()),
  );

  const filteredStockProducts = products.filter(
    p =>
      p.name.toLowerCase().includes(stockQuery.toLowerCase()) ||
      p.code.toLowerCase().includes(stockQuery.toLowerCase()) ||
      p.brand.toLowerCase().includes(stockQuery.toLowerCase()),
  );

  return (
    <Screen
      title="Almacén & Stock"
      eyebrow="Operaciones de inventario"
      subtitle="Conteo físico con escáner, recepción de mercancía y transferencias entre casitas."
      back={back}
      scroll={false}
    >
      {/* Selector de pestañas */}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: c.surface,
          borderRadius: 16,
          padding: 4,
          borderWidth: 1,
          borderColor: c.border,
          gap: 4,
        }}
      >
        {(
          [
            { key: 'count', label: 'Conteo', icon: ClipboardList },
            { key: 'receipt', label: 'Recepción', icon: Truck },
            { key: 'transfer', label: 'Traslados', icon: ArrowLeftRight },
            { key: 'stock', label: 'Stock', icon: Boxes },
          ] as const
        ).map(item => {
          const active = tab === item.key;
          const Icon = item.icon;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                setTab(item.key);
                setNotice('');
                setError('');
              }}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: active ? c.primary : 'transparent',
                gap: 6,
              }}
            >
              <Icon color={active ? '#FFFFFF' : c.muted} size={16} />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: active ? '#FFFFFF' : c.muted,
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {notice ? (
        <View
          style={{
            backgroundColor: c.soft,
            borderRadius: 12,
            padding: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <CheckCircle2 color={c.primary} size={18} />
          <Text style={[s.small, { color: c.primary, flex: 1 }]}>{notice}</Text>
        </View>
      ) : null}

      {error ? (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      ) : null}

      {loading ? <Skeleton /> : null}

      {/* 1. CONTEO FÍSICO */}
      {tab === 'count' && !loading && (
        <View style={{ flex: 1, gap: 12 }}>
          {/* Selector de sucursal / casita */}
          {branches.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
            >
              {branches.map(b => (
                <Pressable
                  key={b}
                  onPress={() => setCountBranch(b)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 12,
                    backgroundColor: countBranch === b ? c.primary : c.soft,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: countBranch === b ? '#FFFFFF' : c.text,
                    }}
                  >
                    {b}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {/* Barra de escáner y filtro */}
          <View style={s.row}>
            <TextInput
              value={countQuery}
              onChangeText={setCountQuery}
              placeholder="Buscar modelo o código..."
              placeholderTextColor={c.muted}
              style={[s.input, s.flex]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Escanear producto para conteo"
              onPress={() => void handleScan('count')}
              style={[s.icon, { backgroundColor: c.primary }]}
            >
              <ScanLine color="#FFFFFF" size={24} />
            </Pressable>
          </View>

          <FlatList
            data={filteredCountProducts}
            keyExtractor={item => item.id}
            contentContainerStyle={{ gap: 10, paddingBottom: 20 }}
            renderItem={({ item }) => {
              const counted = countedMap[item.id] ?? item.totalUnits;
              const diff = counted - item.totalUnits;
              return (
                <Card style={{ padding: 14 }}>
                  <View style={s.between}>
                    <View style={s.flex}>
                      <Text style={[s.heading, { fontSize: 16 }]}>{item.name}</Text>
                      <Text style={s.small}>
                        Código: {item.code} · Sistema: {item.totalUnits} unids
                      </Text>
                    </View>
                    <View
                      style={[
                        s.pill,
                        {
                          backgroundColor:
                            diff === 0 ? c.soft : diff > 0 ? '#DCFCE7' : '#FEE2E2',
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: diff === 0 ? c.primary : diff > 0 ? '#15803D' : '#B91C1C',
                        }}
                      >
                        {diff === 0 ? 'Exacto' : diff > 0 ? `+${diff} Sobrante` : `${diff} Faltante`}
                      </Text>
                    </View>
                  </View>

                  {/* Controles de conteo físico */}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      gap: 12,
                      marginTop: 6,
                    }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        setCountedMap(prev => ({
                          ...prev,
                          [item.id]: Math.max(0, (prev[item.id] ?? item.totalUnits) - 1),
                        }))
                      }
                      style={[s.icon, { width: 38, height: 38, backgroundColor: c.soft }]}
                    >
                      <Minus color={c.text} size={18} />
                    </Pressable>

                    <Text style={{ fontSize: 18, fontWeight: '800', minWidth: 44, textAlign: 'center', color: c.text }}>
                      {counted}
                    </Text>

                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        setCountedMap(prev => ({
                          ...prev,
                          [item.id]: (prev[item.id] ?? item.totalUnits) + 1,
                        }))
                      }
                      style={[s.icon, { width: 38, height: 38, backgroundColor: c.primary }]}
                    >
                      <Plus color="#FFFFFF" size={18} />
                    </Pressable>
                  </View>
                </Card>
              );
            }}
            ListFooterComponent={
              <View style={{ marginTop: 10, gap: 10 }}>
                <Button
                  label="Guardar Conteo de Stock"
                  icon={Check}
                  loading={busy}
                  onPress={() => void saveCount()}
                />
              </View>
            }
          />
        </View>
      )}

      {/* 2. RECEPCIÓN DE MERCANCÍA */}
      {tab === 'receipt' && !loading && (
        <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 30 }}>
          <Card>
            <Text style={s.heading}>Nueva Entrada de Mercancía</Text>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>Suplidor / Proveedor</Text>
              <TextInput
                value={recSupplier}
                onChangeText={setRecSupplier}
                placeholder="Ej. Distribuidora Celular..."
                placeholderTextColor={c.muted}
                style={s.input}
              />
              {suppliers.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {suppliers.slice(0, 5).map(sup => (
                    <Pressable
                      key={sup}
                      onPress={() => setRecSupplier(sup)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 10,
                        backgroundColor: recSupplier === sup ? c.primary : c.soft,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '600',
                          color: recSupplier === sup ? '#FFFFFF' : c.text,
                        }}
                      >
                        {sup}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </View>

            <View style={{ gap: 8 }}>
              <Text style={s.label}>Sucursal / Almacén de Entrada</Text>
              <TextInput
                value={recBranch}
                onChangeText={setRecBranch}
                placeholder="Casita Central"
                placeholderTextColor={c.muted}
                style={s.input}
              />
            </View>

            {/* Selección de producto a recibir */}
            <View style={{ gap: 8 }}>
              <Text style={s.label}>Producto a recibir</Text>
              <View style={s.row}>
                <Pressable
                  onPress={() => void handleScan('receipt')}
                  style={[s.input, s.flex, s.row, { justifyContent: 'space-between' }]}
                >
                  <Text style={{ color: recSelectedProduct ? c.text : c.muted }}>
                    {recSelectedProduct ? recSelectedProduct.name : 'Toca o escanea código de barras...'}
                  </Text>
                  <ScanLine color={c.primary} size={20} />
                </Pressable>
              </View>
            </View>

            {recSelectedProduct && (
              <View style={{ gap: 10, backgroundColor: c.soft, padding: 12, borderRadius: 14 }}>
                <Text style={{ fontWeight: '700', color: c.text }}>{recSelectedProduct.name}</Text>
                <View style={s.row}>
                  <View style={s.flex}>
                    <Text style={s.small}>Cajas</Text>
                    <TextInput
                      keyboardType="numeric"
                      value={recBoxes}
                      onChangeText={setRecBoxes}
                      style={[s.input, { height: 44, minHeight: 44 }]}
                    />
                  </View>
                  <View style={s.flex}>
                    <Text style={s.small}>Unidades sueltas</Text>
                    <TextInput
                      keyboardType="numeric"
                      value={recUnits}
                      onChangeText={setRecUnits}
                      style={[s.input, { height: 44, minHeight: 44 }]}
                    />
                  </View>
                </View>
                <Button
                  label="Agregar al Recibo"
                  secondary
                  icon={PackagePlus}
                  onPress={addItemToReceipt}
                />
              </View>
            )}

            {recItems.length > 0 && (
              <View style={{ gap: 8, marginTop: 8 }}>
                <Text style={s.heading}>Artículos en este lote ({recItems.length})</Text>
                {recItems.map((item, idx) => (
                  <View
                    key={idx}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      padding: 10,
                      backgroundColor: c.background,
                      borderRadius: 10,
                    }}
                  >
                    <Text style={{ fontWeight: '600', color: c.text }}>{item.model}</Text>
                    <Text style={{ fontWeight: '700', color: c.primary }}>{item.quantity} unids</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={{ gap: 8 }}>
              <Text style={s.label}>Observaciones / Conduce</Text>
              <TextInput
                value={recNotes}
                onChangeText={setRecNotes}
                placeholder="Número de factura o notas de recepción..."
                placeholderTextColor={c.muted}
                style={s.input}
              />
            </View>

            <Button
              label={`Confirmar Recibo (${recItems.length} artículos)`}
              icon={Check}
              loading={busy}
              disabled={recItems.length === 0}
              onPress={() => void saveReceipt()}
            />
          </Card>
        </ScrollView>
      )}

      {/* 3. TRASLADOS / MOVIMIENTOS */}
      {tab === 'transfer' && !loading && (
        <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 30 }}>
          <Card>
            <Text style={s.heading}>Movimiento de Inventario</Text>

            {/* Tipo de movimiento */}
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(
                [
                  { key: 'TRANSFER', label: 'Traslado' },
                  { key: 'IN', label: 'Entrada rápida' },
                  { key: 'OUT', label: 'Salida rápida' },
                ] as const
              ).map(opt => (
                <Pressable
                  key={opt.key}
                  onPress={() => setMovType(opt.key)}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 10,
                    backgroundColor: movType === opt.key ? c.primary : c.soft,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: movType === opt.key ? '#FFFFFF' : c.muted,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Origen y Destino */}
            <View style={s.row}>
              <View style={s.flex}>
                <Text style={s.label}>Origen</Text>
                <TextInput
                  value={movSource}
                  onChangeText={setMovSource}
                  style={s.input}
                />
              </View>
              {movType === 'TRANSFER' && (
                <View style={s.flex}>
                  <Text style={s.label}>Destino</Text>
                  <TextInput
                    value={movTarget}
                    onChangeText={setMovTarget}
                    style={s.input}
                  />
                </View>
              )}
            </View>

            {/* Escanear o seleccionar producto */}
            <View style={{ gap: 8 }}>
              <Text style={s.label}>Producto a mover</Text>
              <Pressable
                onPress={() => void handleScan('transfer')}
                style={[s.input, s.row, { justifyContent: 'space-between' }]}
              >
                <Text style={{ color: movProduct ? c.text : c.muted }}>
                  {movProduct ? `${movProduct.name} (${movProduct.totalUnits} unids en sistema)` : 'Escanear código de barras o seleccionar...'}
                </Text>
                <ScanLine color={c.primary} size={20} />
              </Pressable>
            </View>

            {/* Cantidades */}
            <View style={s.row}>
              <View style={s.flex}>
                <Text style={s.label}>Cajas</Text>
                <TextInput
                  keyboardType="numeric"
                  value={movBoxes}
                  onChangeText={setMovBoxes}
                  style={s.input}
                />
              </View>
              <View style={s.flex}>
                <Text style={s.label}>Unidades sueltas</Text>
                <TextInput
                  keyboardType="numeric"
                  value={movUnits}
                  onChangeText={setMovUnits}
                  style={s.input}
                />
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={s.label}>Motivo o justificación</Text>
              <TextInput
                value={movReason}
                onChangeText={setMovReason}
                placeholder="Ej. Abastecimiento de casita..."
                placeholderTextColor={c.muted}
                style={s.input}
              />
            </View>

            <Button
              label="Ejecutar Movimiento"
              icon={Check}
              loading={busy}
              disabled={!movProduct}
              onPress={() => void saveMovement()}
            />
          </Card>
        </ScrollView>
      )}

      {/* 4. STOCK / EXISTENCIAS */}
      {tab === 'stock' && !loading && (
        <View style={{ flex: 1, gap: 12 }}>
          <View style={s.row}>
            <TextInput
              value={stockQuery}
              onChangeText={setStockQuery}
              placeholder="Buscar por código, nombre o marca..."
              placeholderTextColor={c.muted}
              style={[s.input, s.flex]}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleScan('stock')}
              style={[s.icon, { backgroundColor: c.primary }]}
            >
              <ScanLine color="#FFFFFF" size={24} />
            </Pressable>
          </View>

          <FlatList
            data={filteredStockProducts}
            keyExtractor={item => item.id}
            contentContainerStyle={{ gap: 10, paddingBottom: 20 }}
            renderItem={({ item }) => (
              <Card style={{ padding: 16 }}>
                <View style={s.between}>
                  <View style={s.flex}>
                    <Text style={s.heading}>{item.name}</Text>
                    <Text style={s.small}>
                      {item.brand} · {item.color || 'Color estándar'} {item.capacity ? `· ${item.capacity}` : ''}
                    </Text>
                    <Text style={[s.small, { color: c.muted, marginTop: 4 }]}>
                      SKU / Código: {item.code}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 22, fontWeight: '800', color: c.primary }}>
                      {item.totalUnits}
                    </Text>
                    <Text style={s.small}>Unidades</Text>
                  </View>
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    gap: 12,
                    marginTop: 8,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: c.border,
                  }}
                >
                  <Text style={s.small}>📦 Cajas: {item.boxes}</Text>
                  <Text style={s.small}>🔢 Unids por caja: {item.unitsPerBox}</Text>
                  <Text style={s.small}>🔹 Sueltas: {item.looseUnits}</Text>
                </View>
              </Card>
            )}
            ListEmptyComponent={
              <Text style={[s.body, { textAlign: 'center', marginTop: 20 }]}>
                No se encontraron productos con el término ingresado.
              </Text>
            }
          />
        </View>
      )}
    </Screen>
  );
}
