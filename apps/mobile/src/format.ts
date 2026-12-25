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

/** El mismo saludo y fecha del inicio de la web. */
export function greetingNow(now = new Date()) {
  const zone = 'America/Santo_Domingo';
  const hour =
    Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        hour: 'numeric',
        hour12: false,
      }).format(now),
    ) % 24;
  const day = new Intl.DateTimeFormat('es-DO', {
    timeZone: zone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);
  return {
    greeting:
      hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches',
    date: day.charAt(0).toUpperCase() + day.slice(1),
  };
}
