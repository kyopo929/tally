// Paste an appointment: messages from different senders (all made up). Run: node tests/appt.test.js
const A = require('../src/appt.js');
const now = new Date(2026, 11, 27, 22, 50); // Sun Dec 27 2026
const cases = [
  ['Palm Clinic  Main Building, Building 5\nDear SAM,\nYour appointment with Doctor Jane Doe (FAMILY MEDICINE) is confirmed for:\n2026-12-29 at 11:00:00 in https://example.com/2027-01-01\n\nPlease arrive 20 minutes early and bring your ID or passport.', { title: 'Appointment with Doctor Jane Doe', due: '2026-12-29', time: '11:00', early: 20 }],
  ['[22:48, 27/12/2026] Smile Dental: Hi Sam, your dental appointment is on Tuesday 29th at 3:30 PM. Reply 1 to confirm.', { title: 'Dental appointment', due: '2026-12-29', time: '15:30' }],
  ['Reminder: appointment with Dr. Lee on 05/01/2027 at 9.30am', { title: 'Appointment with Dr. Lee', due: '2027-01-05', time: '09:30', others: '2027-05-01' }],
  ['Your order 88231 from Desert Shop will be delivered tomorrow between 2 and 4 PM.', { title: 'Delivery from Desert Shop', due: '2026-12-28', time: '14:00' }],
  ['Fast Courier\nYour parcel is out for delivery on 30 Dec, 10am - 12pm. Call 04 123 4567.', { due: '2026-12-30', time: '10:00', title: 'Delivery \u00b7 Fast Courier' }],
  ['Your table for 4 at Blue Fish is booked for Fri, Jan 8 at 7:30 pm. Free cancellation until 6pm on Jan 7.', { title: 'Booking at Blue Fish', due: '2027-01-08', time: '19:30' }],
  ['Booked on 27 Dec 2026. Service appointment at City Garage: 29 Dec 2026, 08:00. Please arrive by 07:45.', { title: 'Appointment at City Garage', due: '2026-12-29', time: '08:00', others: '2026-12-27' }],
  ['Your appointment has been moved from 28/12/2026 10:00 to 31/12/2026 14:15.', { due: '2026-12-31', time: '14:15' }],
  ['Interview with HR on Thursday at noon', { title: 'Interview with HR', due: '2026-12-31', time: '12:00' }],
  ['\u0645\u0648\u0639\u062f\u0643 \u0662\u0660\u0662\u0666-\u0661\u0662-\u0663\u0660 \u0661\u0660:\u0663\u0660', { due: '2026-12-30', time: '10:30' }],
  ['Viewing at Marina Heights, 2 January, 11 to 1 PM', { title: 'Viewing at Marina Heights', due: '2027-01-02', time: '11:00' }],
  ['We are open 24/7. Call 800-1234 for 2 to 4 people.', { due: null, time: null }],
  ['DOB: 01/02/1980. Visit on 3rd of January 2027 at 14:00', { due: '2027-01-03', time: '14:00' }],
  ['Thanks for your message', { due: null, time: null, others: '' }],
  ['', { title: '', due: null, time: null }]
];
let fail = 0;
for (const [text, exp] of cases) {
  const r = A.read(text, now); r.others = r.others.join(',');
  for (const k in exp) if (r[k] !== exp[k]) { fail++; console.log('FAIL', JSON.stringify(text.slice(0, 60)), k, 'expected', exp[k], 'got', r[k]); }
}
console.log(fail ? fail + ' failures' : 'all ' + cases.length + ' pasted messages pass');
process.exit(fail ? 1 : 0);
