"use client";

import {
  Calendar,
  dateFnsLocalizer,
  type CalendarProps,
  type DateLocalizer,
} from "react-big-calendar";
import "react-big-calendar/lib/css/react-big-calendar.css";
import "@/features/calendar/calendar.css";
import {
  format,
  getDay,
  startOfWeek,
} from "date-fns";
import enUS from "date-fns/locale/en-US";
import es from "date-fns/locale/es";

let localizer: DateLocalizer | null = null;

function getLocalizer() {
  if (!localizer) {
    localizer = dateFnsLocalizer({
      format,
      getDay,
      startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn: 1 }),
      locales: { en: enUS, es },
    });
  }
  return localizer;
}

export type CalendarRbcBoardProps<TEvent extends object = object> = Omit<
  CalendarProps<TEvent>,
  "localizer"
>;

export function CalendarRbcBoard<TEvent extends object = object>(props: CalendarRbcBoardProps<TEvent>) {
  return <Calendar {...props} localizer={getLocalizer()} />;
}