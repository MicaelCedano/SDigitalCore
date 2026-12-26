import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  CalendarDays,
  Landmark,
  Lock,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Tag,
  User,
  WalletCards,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import { ACCENT, Avatar, Badge, FONT, IconBox, MONO, useUI } from '../design-system/ui';
import { dateText } from '../format';
import { statusBadge, statusColor, statusLabel } from '../services/status';
import type {
  WorkspaceEntry,
  WorkspaceKey,
  WorkspaceLine,
  WorkspacePage,
  WorkspacePeople,
} from '../../../../lib/mobile/workspace-contract';

const EMPTY = 'Sin registrar';
/** Valor de un campo del registro, o vacío si no se registró. */
export const valueOf = (item: WorkspaceEntry, label: string) => {
  const value = item.fields.find(field => field.label === label)?.value ?? '';
  return value === EMPTY ? '' : value;
};

/** Secciones donde la web usa una tarjeta por registro en vez de una lista. */
export const SEPARATE: readonly WorkspaceKey[] = ['reparaciones', 'desbloqueos', 'configuracion'];

function Meta({ icon: Icon, text, color }: { icon: LucideIcon; text: string; color?: string }) {
  const { s, c } = useUI();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}>
      <Icon size={13} color={color ?? c.faint} />
      <Text style={[s.small, { flexShrink: 1 }, color ? { color, fontWeight: '600' } : null]}>{text}</Text>
    </View>
  );
}

function Tile({ label, value, color: accent }: { label: string; value: string; color?: string }) {
  const { s, c, tint } = useUI();
  const web = accent ? tint(accent) : undefined;
  return (
    <View style={{ flexGrow: 1, flexBasis: '46%', gap: 2, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: web?.line ?? c.subtle, backgroundColor: web?.fill ?? c.subtle }}>
      <Text style={[s.label, web ? { color: web.ink } : null]}>{label}</Text>
      <Text style={[s.heading, { fontSize: 13.5 }, web ? { color: web.ink } : null]}>{value}</Text>
    </View>
  );
}

function SoftPill({ label, color: accent }: { label: string; color?: string }) {
  const { s, c, tint } = useUI();
  const web = accent ? tint(accent) : undefined;
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, backgroundColor: web?.fill ?? c.background }}>
      <Text style={[s.small, { fontSize: 10.5, lineHeight: 14, fontWeight: '700', color: web?.ink ?? c.secondary }]}>{label}</Text>
    </View>
  );
}

/** Recuadro con los equipos de un trabajo, como en la aprobación de la web. */
export function DeviceLines({ title, lines }: { title: string; lines: WorkspaceLine[] }) {
  const { s, c } = useUI();
  return (
    <View style={{ borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}>
      <Text style={[s.label, { fontSize: 11, padding: 12, color: c.secondary, backgroundColor: c.subtle, textTransform: 'uppercase' }]}>{title}</Text>
      {lines.map((line, index) => (
        <View key={index} style={{ gap: 3, padding: 12, borderTopWidth: 1, borderColor: c.border }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 3 }}>
            {line.imei ? (
              <Text selectable style={[s.code, { color: c.text }]}>{line.imei}</Text>
            ) : null}
            <Text selectable style={[s.body, { flexShrink: 1 }]}>{line.title}</Text>
            {line.status ? (
              <SoftPill
                label={line.status === 'REPAIRED' ? 'REPARADO · PAGA' : statusLabel(line.status).toUpperCase()}
                color={statusColor(line.status)}
              />
            ) : null}
          </View>
          {line.subtitle ? <Text selectable style={s.small}>{line.subtitle}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function CodeRow({ item, module }: { item: WorkspaceEntry; module: WorkspaceKey }) {
  const { s } = useUI();
  return (
    <View style={s.between}>
      <Text style={[s.code, { flexShrink: 1 }]}>{item.code || item.title}</Text>
      <Badge label={statusBadge(module, item.status)} color={statusColor(item.status)} />
    </View>
  );
}

/** Contenido de un registro con la misma información y colores que la web. */
export function EntryRow({ module, item }: { module: WorkspaceKey; item: WorkspaceEntry }) {
  const { s, c, tone: accent } = useUI();
  const at = (label: string) => valueOf(item, label);
  const date = dateText(item.date);

  switch (module) {
    case 'almacen':
      return (
        <View style={{ gap: 10 }}>
          <View style={{ gap: 3 }}>
            <Text style={s.heading}>{item.title}</Text>
            {item.subtitle ? <Meta icon={Tag} text={item.subtitle} /> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Tile label="Cajas" value={at('Cajas') || '0'} color={ACCENT.amber} />
            <Tile label="Total unidades" value={at('Unidades disponibles') || '0'} color={ACCENT.indigo} />
            <Tile label="Por caja" value={`${at('Unidades por caja') || 0} uds`} />
            <Tile label="Sueltas" value={`${at('Unidades sueltas') || 0} uds`} />
          </View>
        </View>
      );
    case 'garantias':
      return (
        <View style={{ gap: 5 }}>
          <CodeRow module={module} item={item} />
          <Text style={s.heading}>{item.title}</Text>
          {item.imei ? (
            <Text style={s.small}>
              IMEI / Serial <Text style={{ fontFamily: MONO }}>{item.imei}</Text>
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 3 }}>
            <Meta icon={User} text={item.subtitle} />
            <Meta icon={CalendarDays} text={date} />
          </View>
        </View>
      );
    case 'facturas': {
      const conduce = at('Tipo') === 'CONDUCE';
      return (
        <View style={{ gap: 6 }}>
          <View style={s.between}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Badge label={at('Tipo') || 'FACTURA'} color={conduce ? ACCENT.amber : ACCENT.indigo} />
              {item.status === 'ANULADA' ? <Badge label="ANULADA" color={ACCENT.rose} /> : null}
            </View>
            {conduce ? null : <Text style={[s.heading, { fontFamily: MONO }]}>{at('Total')}</Text>}
          </View>
          <Text style={[s.code, { color: c.text, fontSize: 13 }]}>{item.title}</Text>
          {item.code !== item.title ? <Text style={[s.small, { fontFamily: MONO }]}>NCF: {item.code}</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 3 }}>
            <Meta icon={User} text={item.subtitle} />
            <Meta icon={CalendarDays} text={date} />
          </View>
        </View>
      );
    }
    case 'centro-trabajo': {
      const priority = at('Prioridad');
      const late = Boolean(at('Atrasada'));
      const people = at('Colaboradores');
      const names = people && people !== 'Disponible para el equipo' ? people.split(', ') : [];
      const tone = priority === 'Urgente' ? ACCENT.rose : priority === 'Alta' ? ACCENT.amber : undefined;
      const done = ['COMPLETED', 'CANCELLED'].includes(item.status);
      return (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <SoftPill label={priority || 'Normal'} color={tone} />
            {at('Tipo') ? <SoftPill label={at('Tipo')} /> : null}
            <Text style={s.label}>{item.subtitle}</Text>
            {late ? <Text style={[s.label, { color: c.danger, fontWeight: '700' }]}>Atrasada</Text> : null}
            {done ? <SoftPill label={statusLabel(item.status)} color={statusColor(item.status)} /> : null}
          </View>
          <Text style={s.heading}>{item.title}</Text>
          {at('Descripción') ? <Text numberOfLines={2} style={s.subtitle}>{at('Descripción')}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {names.slice(0, 4).map(name => <Avatar key={name} name={name} size={24} />)}
            <Text style={[s.small, s.flex]}>
              {names.length
                ? `${names.length} ${names.length === 1 ? 'persona colaborando' : 'personas colaborando'}: ${people}`
                : 'Disponible para el equipo'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 3 }}>
            <Meta icon={CalendarDays} text={at('Vencimiento')} color={late ? c.danger : undefined} />
            {item.code ? <Text style={s.code}>{item.code}</Text> : null}
            {/\/ \d/.test(at('Avance')) ? <Text style={s.small}>Progreso: {at('Avance').replaceAll(' ', '')}</Text> : null}
          </View>
        </View>
      );
    }
    case 'wallet': {
      if (item.status === 'ACCOUNT')
        return (
          <View style={{ gap: 10 }}>
            <View style={s.between}>
              <View style={s.flex}>
                <Text style={[s.label, { fontSize: 11, letterSpacing: 0.8, color: c.faint }]}>
                  {at('Tipo') === 'PRIMARY' ? 'PRINCIPAL' : 'AHORRO'}
                </Text>
                <Text style={s.heading}>{item.title}</Text>
              </View>
              <IconBox icon={Landmark} color={ACCENT.indigo} size={40} />
            </View>
            <Text style={[s.title, { fontSize: 22 }]}>{at('Saldo')}</Text>
            {at('Meta') && at('Meta') !== 'Sin meta' ? <Text style={s.small}>Meta: {at('Meta')}</Text> : null}
          </View>
        );
      // El servidor guarda las salidas (DEBIT) con el monto en positivo.
      const negative = item.title.includes('-');
      const out = negative || item.status === 'DEBIT';
      const old = at('Origen') !== '';
      const color = old ? '#62748E' : out ? ACCENT.rose : ACCENT.emerald;
      return (
        <View style={[s.row, { alignItems: 'flex-start' }]}>
          <IconBox icon={out ? ArrowUpRight : ArrowDownLeft} color={color} />
          <View style={[s.flex, { gap: 2 }]}>
            <Text style={[s.heading, { fontSize: 13 }]}>
              {item.subtitle === item.status ? statusLabel(item.status) : item.subtitle}
            </Text>
            <Text style={s.small}>{[old ? 'Historial anterior' : at('Cuenta'), date].filter(Boolean).join(' · ')}</Text>
          </View>
          <Text style={[s.heading, { fontFamily: MONO, fontSize: 13, color: old ? c.text : accent(color) }]}>
            {old || negative ? item.title : `${out ? '-' : '+'}${item.title}`}
          </Text>
        </View>
      );
    }
    case 'configuracion':
      return (
        <View style={{ gap: 9 }}>
          <View style={s.row}>
            <IconBox icon={Building2} color={ACCENT.indigo} />
            <Text style={[s.heading, s.flex]}>{item.title}</Text>
            <Badge label={statusBadge(module, item.status)} color={statusColor(item.status)} />
          </View>
          <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: c.background }}>
            <Text style={[s.small, { fontFamily: MONO, fontWeight: '700' }]}>Código: {item.code}</Text>
          </View>
          {item.subtitle ? <Meta icon={MapPin} text={item.subtitle} /> : null}
          {at('Teléfono') ? <Meta icon={Phone} text={at('Teléfono')} /> : null}
        </View>
      );
    case 'reparaciones': {
      if (!item.id.startsWith('job-'))
        return (
          <View style={{ gap: 5 }}>
            <CodeRow module={module} item={item} />
            <Text style={s.heading}>{item.title}</Text>
            {item.imei ? <Text style={[s.small, { fontFamily: MONO }]}>{item.imei}</Text> : null}
            <Text style={s.small}>{[item.subtitle, date].filter(Boolean).join(' · ')}</Text>
          </View>
        );
      const paid = item.lines.filter(line => line.status === 'REPAIRED').length;
      return (
        <View style={{ gap: 12 }}>
          <View style={s.row}>
            <IconBox icon={Package} color={ACCENT.amber} size={40} />
            <View style={s.flex}>
              <Text style={[s.code, { color: c.text, fontSize: 14 }]}>{item.code}</Text>
              <Meta icon={User} text={item.subtitle} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <Badge label={statusBadge(module, item.status)} color={statusColor(item.status)} />
            <Text style={s.small}>{date}</Text>
          </View>
          <DeviceLines
            title={`Equipos reportados (${at('Equipos')}) · ${paid} pagan · ${item.lines.length - paid} no pagan`}
            lines={item.lines.slice(0, 3)}
          />
          {item.lines.length > 3 ? <Text style={s.small}>y {item.lines.length - 3} equipos más</Text> : null}
          <View style={s.between}>
            <Text style={s.subtitle}>Total a pagar</Text>
            <Text style={[s.heading, { fontFamily: MONO }]}>{at('Monto total')}</Text>
          </View>
        </View>
      );
    }
    case 'desbloqueos':
      return (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <Text style={[s.code, { fontSize: 14 }]}>{item.code}</Text>
            <Badge label={statusBadge(module, item.status)} color={statusColor(item.status)} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 3 }}>
            <Meta icon={User} text={item.subtitle} />
            <Text style={[s.small, { fontWeight: '700', color: c.text }]}>{item.title}</Text>
            <Text style={s.small}>{date}</Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {item.lines.slice(0, 6).map(line => (
              <View key={line.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: c.border, backgroundColor: c.subtle }}>
                <Lock size={11} color={c.faint} />
                <Text style={[s.small, { fontFamily: MONO, color: c.secondary }]}>{line.title}</Text>
              </View>
            ))}
            {item.lines.length > 6 ? <Text style={s.small}>+{item.lines.length - 6}</Text> : null}
          </View>
          {item.status === 'APPROVED' ? (
            <Text style={s.small}>
              Monto pagado: <Text style={{ fontWeight: '700', color: c.success }}>{at('Monto pagado')}</Text>
            </Text>
          ) : null}
        </View>
      );
    default: {
      // Lotes de calidad y recibos: folio, estado, suplidor, fecha y cantidades.
      const extra =
        module === 'recibos'
          ? at('Unidades')
          : at('Equipos')
          ? `${at('Revisados') || 0} de ${at('Equipos')} revisados`
          : item.imei;
      return (
        <View style={{ gap: 5 }}>
          <CodeRow module={module} item={item} />
          <Text style={s.heading}>{item.title === item.code ? item.subtitle : item.title}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 3 }}>
            <Meta icon={CalendarDays} text={date} />
            {at('Sucursal') ? <Meta icon={Building2} text={at('Sucursal')} /> : null}
            {extra ? <Meta icon={Package} text={extra} /> : null}
          </View>
        </View>
      );
    }
  }
}

/** Fondo con el degradado de la tarjeta de la web. */
function Gradient({ id, stops }: { id: string; stops: [string, string, string] }) {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={stops[0]} />
          <Stop offset="0.5" stopColor={stops[1]} />
          <Stop offset="1" stopColor={stops[2]} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Tarjeta oscura del saldo, igual que en Mi Wallet de la web. */
export function WalletHero({ metrics }: { metrics: WorkspacePage['metrics'] }) {
  const at = (label: string) => metrics.find(metric => metric.label === label)?.value;
  if (!at('Saldo total')) return null;
  const frozen = at('Estado') === 'FROZEN';
  const tone = frozen ? '#FFA1AD' : '#5EE9B5';
  const text = { fontFamily: FONT, color: '#FFFFFF' } as const;
  return (
    // El relleno va por dentro: en Android el degradado se mide sin contarlo.
    <View style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: '#1E1A4D' }}>
      <Gradient id="wallet" stops={['#312C85', '#1E1A4D', '#020618']} />
      <View style={{ padding: 22, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <WalletCards size={15} color="#A3B3FF" />
        <Text style={[text, { fontSize: 12, fontWeight: '600', color: '#C6D2FF' }]}>Saldo Principal Disponible</Text>
      </View>
      <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: MONO, color: '#FFFFFF', fontSize: 30, fontWeight: '700' }}>
        {at('Saldo total')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20, backgroundColor: `${tone}33`, borderWidth: 1, borderColor: `${tone}4D` }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone }} />
          <Text style={[text, { fontSize: 12, fontWeight: '700', color: tone }]}>{frozen ? 'Wallet Congelada' : 'Billetera Activa'}</Text>
        </View>
        <Text style={[text, { fontSize: 12, color: '#C6D2FFB3' }]}>· Acreditación automática</Text>
      </View>
      <View style={{ marginTop: 8, padding: 15, gap: 2, borderRadius: 16, borderWidth: 1, borderColor: '#FFFFFF1A', backgroundColor: '#FFFFFF0D' }}>
        <Text style={[text, { fontSize: 11, fontWeight: '600', color: '#C6D2FF' }]}>Titular de Cuenta</Text>
        <Text style={[text, { fontSize: 14, fontWeight: '700' }]}>{at('Titular')}</Text>
        <Text style={[text, { fontSize: 10, marginTop: 6, color: '#A3B3FFCC' }]}>SDigital Pay · DOP</Text>
      </View>
      </View>
    </View>
  );
}

/** Quién trabaja en qué, o el saldo de cada integrante. */
export function PeoplePanel({ people }: { people: WorkspacePeople }) {
  const { s, c, tint } = useUI();
  const money = people.totals.length > 0;
  const totals: [LucideIcon, string][] = [[ShieldCheck, ACCENT.violet], [Wrench, ACCENT.amber], [Banknote, ACCENT.indigo]];
  return (
    <View style={[s.card, { padding: 0, gap: 0, overflow: 'hidden' }]}>
      <View style={[s.row, { alignItems: 'flex-start', padding: 16, borderBottomWidth: 1, borderColor: c.border }, money ? { backgroundColor: tint(ACCENT.indigo).fill } : null]}>
        {money ? <IconBox icon={Banknote} color={ACCENT.indigo} size={40} /> : null}
        <View style={[s.flex, { gap: 4 }]}>
          <Text style={s.heading}>{people.title}</Text>
          <Text style={s.small}>{people.subtitle}</Text>
          {people.badge ? <Badge label={people.badge} color={ACCENT.emerald} /> : null}
        </View>
      </View>
      {money ? (
        <View style={{ padding: 16, gap: 10 }}>
          {people.totals.map((total, index) => (
            <View key={total.label} style={{ padding: 14, gap: 8, borderRadius: 12, borderWidth: 1, borderColor: c.border }}>
              <View style={s.between}>
                <Text style={s.label}>{total.label}</Text>
                <IconBox icon={totals[index][0]} color={totals[index][1]} size={30} />
              </View>
              <Text style={[s.figure, { fontSize: 18 }]}>{total.value}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {people.items.map((person, index) =>
        money ? (
          <View key={person.id} style={{ padding: 16, gap: 10, borderTopWidth: 1, borderColor: c.border }}>
            <View style={s.row}>
              <IconBox icon={person.role === 'QC' ? ShieldCheck : Wrench} color={person.role === 'QC' ? ACCENT.violet : ACCENT.amber} />
              <View style={s.flex}>
                <Text style={s.heading}>{person.name}</Text>
                <Text style={s.small}>{person.detail}</Text>
              </View>
            </View>
            <View style={s.between}>
              <Badge label={person.status === 'ACTIVE' ? 'ACTIVA' : statusLabel(person.status).toUpperCase()} color={statusColor(person.status)} />
              <Text style={[s.heading, { fontFamily: MONO }]}>{person.value}</Text>
            </View>
          </View>
        ) : (
          <View key={person.id} style={{ margin: 16, marginTop: index ? 0 : 16, padding: 12, gap: 10, borderRadius: 12, borderWidth: 1, borderColor: c.border }}>
            <View style={s.row}>
              <Avatar name={person.name} size={36} />
              <View style={s.flex}>
                <Text style={[s.body, { fontWeight: '600' }]}>{person.name}</Text>
                <Text style={[s.small, person.lines.length ? { color: c.success } : { color: c.faint }]}>{person.detail}</Text>
              </View>
            </View>
            {(person.lines.length ? person.lines : [{ title: '', subtitle: 'No tiene tareas en proceso.' }]).map((line, key) => (
              <View key={key} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: c.subtle }}>
                {line.title ? <Text style={[s.small, { fontWeight: '600', color: c.text }]}>{line.title}</Text> : null}
                <Text style={s.small}>{line.subtitle}</Text>
              </View>
            ))}
          </View>
        ),
      )}
    </View>
  );
}
