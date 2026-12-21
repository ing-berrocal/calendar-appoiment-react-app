export type CalendarView = 'month' | 'week' | 'day'

export function addDays(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount)
}

export function startOfWeek(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7))
}

export function getCalendarDays(date: Date, view: CalendarView): Date[] {
  if (view === 'day') return [addDays(date, 0)]

  const first =
    view === 'week'
      ? startOfWeek(date)
      : startOfWeek(new Date(date.getFullYear(), date.getMonth(), 1))
  const last =
    view === 'week'
      ? addDays(first, 6)
      : addDays(
          startOfWeek(new Date(date.getFullYear(), date.getMonth() + 1, 0)),
          6,
        )
  const days: Date[] = []
  for (let day = first; day <= last; day = addDays(day, 1)) {
    days.push(day)
  }
  return days
}

export function moveCalendarDate(
  date: Date,
  view: CalendarView,
  direction: number,
): Date {
  if (view !== 'month') {
    return addDays(date, direction * (view === 'week' ? 7 : 1))
  }

  const first = new Date(date.getFullYear(), date.getMonth() + direction, 1)
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return new Date(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), lastDay))
}
