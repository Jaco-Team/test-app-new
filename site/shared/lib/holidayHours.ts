// Самара и Тольятти живут по UTC+4. Первое января включительно.
export const holidayHoursEnd = Date.parse('2027-01-02T00:00:00+04:00');
export const holidayHoursId = 'holiday-hours';

export function getHolidayHoursHeight() {
  return document.getElementById(holidayHoursId)?.offsetHeight ?? 0;
}
