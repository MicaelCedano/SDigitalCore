import React from 'react';
import { Text } from 'react-native';
import { Card, useUI } from '../design-system/ui';
import type { QcReview } from '../services/native';

export function QcReviewDetails({
  review,
}: {
  review: QcReview | null | undefined;
}) {
  const { s } = useUI();
  if (review === undefined) {
    return (
      <Card>
        <Text style={s.heading}>Datos de la revisión QC</Text>
        <Text style={s.subtitle}>
          Esta conexión todavía no entrega las observaciones. Puedes
          consultarlas en el registro de SDigitalCore actual.
        </Text>
      </Card>
    );
  }
  if (review === null) {
    return (
      <Card>
        <Text style={s.heading}>Revisión QC</Text>
        <Text style={s.subtitle}>
          No hay una revisión QC completada en este registro.
        </Text>
      </Card>
    );
  }
  const date =
    review.reviewedAt && !Number.isNaN(Date.parse(review.reviewedAt))
      ? new Intl.DateTimeFormat('es-DO', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'America/Santo_Domingo',
        }).format(new Date(review.reviewedAt))
      : 'Fecha de revisión no registrada';
  return (
    <Card>
      <Text style={s.heading}>Revisión QC registrada</Text>
      <Text style={s.label}>Revisado por</Text>
      <Text selectable style={s.body}>
        {review.reviewerName.trim() || 'Revisor no registrado'}
      </Text>
      <Text style={s.small}>{date} · República Dominicana</Text>
      <Text style={s.label}>Observaciones funcionales</Text>
      <Text selectable style={s.body}>
        {review.functionalityNotes?.trim() ||
          'Sin observaciones funcionales registradas.'}
      </Text>
      <Text style={s.label}>Observaciones físicas</Text>
      <Text selectable style={s.body}>
        {review.physicalNotes?.trim() ||
          'Sin observaciones físicas registradas.'}
      </Text>
      {review.grade ? <Text style={s.body}>Grado: {review.grade}</Text> : null}
      {review.batteryHealth !== null ? (
        <Text style={s.body}>Salud de batería: {review.batteryHealth}%</Text>
      ) : null}
    </Card>
  );
}
