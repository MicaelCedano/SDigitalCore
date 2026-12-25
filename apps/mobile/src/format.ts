export const money = (value: number) =>
  `RD$ ${value.toLocaleString('es-DO', { maximumFractionDigits: 2 })}`;

export const dateText = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat('es-DO', {
        timeZone: 'America/Santo_Domingo',
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value))
    : '';
