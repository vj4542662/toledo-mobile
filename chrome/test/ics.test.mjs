import test from 'node:test';
import assert from 'node:assert/strict';
import { ics, icsAll } from '../src/ui/ics.js';

const at = (d, h = 0) => new Date(2027, 0, d, h).getTime(), has = (s, ...l) => l.forEach((x) => assert.ok(s.split('\r\n').includes(x), `${x} ontbreekt in\n${s}`));
test('an exam without an hour is a whole day in your calendar, not a moment at midnight', () => {
  has(ics({ id: '1', title: 'Examen Recht', start: at(26), end: at(26, 2), allDay: true, noEnd: true }), 'DTSTART;VALUE=DATE:20270126', 'DTEND;VALUE=DATE:20270127', 'SUMMARY:Examen Recht (uur volgt)');
});
test('an item of several whole days ends after its last day', () => {
  has(ics({ id: '2', title: 'Uitstap', start: at(4), end: at(7), allDay: true, full: true }), 'DTSTART;VALUE=DATE:20270104', 'DTEND;VALUE=DATE:20270107', 'SUMMARY:Uitstap');
  has(ics({ id: '3', title: 'Dag', start: at(4), end: at(4), allDay: true, full: true }), 'DTSTART;VALUE=DATE:20270104', 'DTEND;VALUE=DATE:20270105');
});
test('several exams go in one file, with their hours and rooms', () => {
  const s = icsAll([{ id: 'a', title: 'A, deel 1', start: at(12, 9), end: at(12, 12), room: { code: 'AGO 00.12', name: 'Aula' } }, { id: 'b', title: 'B', start: at(13, 9), end: at(13, 12) }]);
  has(s, `DTSTART:${new Date(at(12, 9)).toISOString().replace(/[-:]|\.\d+/g, '')}`, 'SUMMARY:A\\, deel 1', 'LOCATION:AGO 00.12\\, Aula'); assert.equal(s.split('BEGIN:VEVENT').length, 3); assert.equal(s.split('BEGIN:VCALENDAR').length, 2);
});
