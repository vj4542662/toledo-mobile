/* One or more things of your agenda as an .ics file, which every calendar program can open. */
import { addDays, sod, ymd } from './util.js';

const utc = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''), day = (ms) => ymd(ms).replace(/-/g, '');
const text = (s) => String(s || '').replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n'), room = (r) => (r ? [r.code, r.name].filter(Boolean).join(', ') : '');
/** without an hour it takes the whole day; such a day ends on the day after it */
const when = (x) => (x.allDay ? [`DTSTART;VALUE=DATE:${day(x.start)}`, `DTEND;VALUE=DATE:${day(addDays(sod(x.full ? Math.max(x.start, x.end - 1) : x.start), 1))}`] : [`DTSTART:${utc(x.start)}`, `DTEND:${utc(x.end)}`]);
const one = (x) => ['BEGIN:VEVENT', `UID:${x.id}@toledo-chrome`, `DTSTAMP:${utc(Date.now())}`, ...when(x), `SUMMARY:${text(x.title)}${x.allDay && !x.full ? ' (uur volgt)' : ''}`,
  `LOCATION:${text([x.room ? room(x.room) : x.place || '', ...(x.more || []).map(room)].filter(Boolean).join(' / '))}`, 'END:VEVENT'];
export const icsAll = (l) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Toledo voor Chrome//NL', ...l.flatMap(one), 'END:VCALENDAR'].join('\r\n');
export const ics = (x) => icsAll([x]);
