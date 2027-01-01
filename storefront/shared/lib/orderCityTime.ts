// В Самаре и Тольятти действует один часовой пояс. Даты заказов в API — местные.
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Samara',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function nextOrderDate(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1))
    .toISOString()
    .slice(0, 10);
}

export function orderCityTime(now = new Date()) {
  const { year, month, day, hour, minute, second } = Object.fromEntries(
    clock.formatToParts(now).map(({ type, value }) => [type, value])
  );
  const date = `${year}-${month}-${day}`;
  return {
    date,
    hours: Number(hour),
    minutes: Number(minute),
    time: `${hour}:${minute}:${second}`,
    tomorrow: nextOrderDate(date),
  };
}

export function isOrderCutoffReached(date: string, now = orderCityTime()) {
  return date < now.date || (date === now.date && now.time >= '21:35:00');
}
