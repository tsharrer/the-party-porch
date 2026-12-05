const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const crypto = require('node:crypto');

const source = fs.readFileSync(path.join(__dirname, '../booking-pricing.js'), 'utf8') +
  '\n' + fs.readFileSync(path.join(__dirname, '../google-calendar.gs'), 'utf8');

function harness(props = {}) {
  const properties = new Map(Object.entries(props));
  const cache = new Map();
  const emails = [];
  const logs = [];
  const context = {
    console: { error: m => logs.push(m), warn: m => logs.push(m), log: m => logs.push(m) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => properties.get(k) || null,
      setProperty: (k, v) => properties.set(k, v)
    }) },
    CacheService: { getScriptCache: () => ({
      getAll: keys => Object.fromEntries(keys.filter(k => cache.has(k)).map(k => [k, cache.get(k)])),
      putAll: values => Object.entries(values).forEach(([k, v]) => cache.set(k, v))
    }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: {SHA_256: 'sha256'},
      computeDigest: (a, t) => crypto.createHash(a).update(t).digest(),
      base64EncodeWebSafe: b => Buffer.from(b).toString('base64url')
    },
    MailApp: { sendEmail: e => emails.push(e) },
    ContentService: {
      MimeType: { JSON: 'json', JAVASCRIPT: 'js', XML: 'xml' },
      createTextOutput: content => ({ content, setMimeType(t) { this.type = t; return this; } })
    }
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  const check = data => context.bookingAbuseCheck_({postData: {contents: JSON.stringify(data)}});
  return {context, emails, logs, cache, properties, check};
}

const booking = (n = 0) => ({
  bookingId: crypto.randomUUID(), name: 'Pat', email: `pat${n}@example.com`,
  phone: `713555${String(1000 + n).slice(-4)}`, date: '2027-01-20', time: '14:00', notes: 'Birthday'
});

test('JSONP replies only wrap plain function names', () => {
  const {context} = harness();
  assert.equal(context.reply({ok: true}, 'ppAvail_1_2').content, 'ppAvail_1_2({"ok":true})');
  const evil = context.reply({ok: true}, 'alert(document.domain)//');
  assert.equal(evil.content, '{"ok":true}');
  assert.equal(evil.type, 'json');
});

test('a filled spam-trap field is answered as success and never booked', () => {
  const {check} = harness();
  assert.deepEqual(JSON.parse(JSON.stringify(check({...booking(), website: 'http://spam'}))), {ok: true});
  assert.equal(check(booking()), null);
});

test('oversized bookings and answers are refused', () => {
  const {check, context} = harness();
  assert.equal(check({...booking(), notes: 'x'.repeat(3001)}).ok, false);
  assert.equal(context.bookingAbuseCheck_({postData: {contents: 'x'.repeat(20001)}}).ok, false);
});

test('the same email or phone is limited to three bookings an hour', () => {
  const {check} = harness();
  const same = booking(1);
  for (let i = 0; i < 3; i++) assert.equal(check({...same, bookingId: crypto.randomUUID()}), null);
  assert.equal(check({...same, bookingId: crypto.randomUUID()}).ok, false);
  assert.equal(check({...same, email: 'other@example.com', bookingId: crypto.randomUUID()}).ok, false, 'phone still limited');
  assert.equal(check(booking(2)), null, 'other customers unaffected');
});

test('all bookings together are capped per hour', () => {
  const {check} = harness();
  for (let i = 0; i < 25; i++) assert.equal(check(booking(100 + i)), null);
  assert.equal(check(booking(200)).ok, false);
});

test('a retry of an already recorded booking is not counted', () => {
  const {check, properties} = harness();
  const b = booking(3);
  properties.set('booking_' + b.bookingId, JSON.stringify({status: 'pending'}));
  for (let i = 0; i < 5; i++) assert.equal(check(b), null);
});

test('Twilio webhooks need the private key once it is set', () => {
  const inbound = {Body: 'Your bank code is 1234', From: '+15551234567'};
  const open = harness();
  open.context.doPost({parameter: inbound});
  assert.equal(open.emails.length, 1, 'accepted until the key is set up');

  const locked = harness({TWILIO_WEBHOOK_KEY: 'k'.repeat(64)});
  locked.context.doPost({parameter: inbound});
  locked.context.doPost({parameter: {...inbound, key: 'wrong'}});
  locked.context.doPost({parameter: {MessageStatus: 'failed', To: '+17135550100'}});
  assert.equal(locked.emails.length, 0);
  locked.context.doPost({parameter: {...inbound, key: 'k'.repeat(64)}});
  assert.equal(locked.emails.length, 1);
});
