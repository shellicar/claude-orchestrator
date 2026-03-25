import { ZonedDateTime, ZoneId, Instant, DateTimeFormatter, ChronoField } from "@js-joda/core";
import "@js-joda/timezone";

const ZONE = ZoneId.of("Australia/Sydney");
const LOCAL_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssxxx");
const DATE_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd");

export function utcToLocal(utcTimestamp: string): { timestampLocal: string; dateLocal: string } {
  const instant = Instant.parse(utcTimestamp);
  const zdt = ZonedDateTime.ofInstant(instant, ZONE);
  return {
    timestampLocal: zdt.format(LOCAL_FORMAT),
    dateLocal: zdt.format(DATE_FORMAT),
  };
}

export function isoWeek(dateLocal: string): string {
  const instant = Instant.parse(dateLocal + "T00:00:00Z");
  const zdt = ZonedDateTime.ofInstant(instant, ZoneId.of("UTC"));
  const year = zdt.get(ChronoField.YEAR);
  const week = zdt.get(ChronoField.ALIGNED_WEEK_OF_YEAR);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

export function isoMonth(dateLocal: string): string {
  return dateLocal.substring(0, 7);
}
