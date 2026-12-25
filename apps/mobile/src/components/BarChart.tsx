import React from 'react';
import { Text, View } from 'react-native';
import type { ChartBar } from '../../../../lib/movil/contract';
import { useUI } from '../design-system/ui';
import { money } from '../format';

/** Misma información que el widget: cuánto hay por autorizar en cada rubro. */
export function BarChart({ bars }: { bars: ChartBar[] }) {
  const { s, c } = useUI();
  const max = Math.max(1, ...bars.map(bar => bar.value));
  return (
    <View style={{ gap: 12 }}>
      {bars.map(bar => (
        <View
          key={bar.key}
          accessible
          accessibilityLabel={`${bar.label}: ${money(bar.value)}`}
          style={{ gap: 5 }}>
          <View style={s.between}>
            <Text style={s.label}>{bar.label}</Text>
            <Text style={[s.label, { color: c.text }]}>{money(bar.value)}</Text>
          </View>
          <View
            style={{ height: 10, borderRadius: 5, backgroundColor: c.soft }}>
            <View
              style={{
                height: 10,
                borderRadius: 5,
                width: `${bar.value ? Math.max(3, (bar.value / max) * 100) : 0}%`,
                backgroundColor: bar.color,
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
