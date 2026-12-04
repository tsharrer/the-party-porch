const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const crypto = require('node:crypto');

process.env.TZ = 'America/Chicago';
const source = fs.readFileSync(path.join(__dirname, '../booking-pricing.js'), 'utf8') +
  '\n' + fs.readFileSync(path.join(__dirname, '../google-calendar.gs'), 'utf8');
const bookingId = '12345678-1234-4234-8234-123456789abc';
const startTime = Date.parse('2026-11-12T19:00:00-06:00');

function harness(config = {}) {
  let now = startTime;
  const properties = new Map([['STRIPE_SECRET_KEY', 'test-placeholder']]);
  const calls = [];
  const emails = [];
  const logs = [];
  const events = [];
  let nextEventId = 0;
  const invoices = new Map();
  const contacts = [];
  const contactCalls = [];
  let stripeUnavailable = false;
  let locked = false;
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const store = {
    getProperty: key => properties.get(key) || null,
    setProperty: (key, value) => properties.set(key, value),
    deleteProperty: key => properties.delete(key),
    getProperties: () => Object.fromEntries(properties)
  };
  const calendar = {
    getEvents: (start, end) => events.filter(event => event.start < end && event.end > start),
    getEventById: id => events.find(event => event.getId() === id) || null,
    createEvent(title, start, end, opts) {
      const id = `event-${nextEventId++}`;
      const event = {
        start, end, opts,
        getId: () => id,
        getTitle: () => title,
        getStartTime: () => start,
        getEndTime: () => end,
        getLocation: () => opts.location || '',
        getDescription: () => opts.description,
        deleteEvent: () => { events.splice(events.indexOf(event), 1); }
      };
      events.push(event);
      return event;
    }
  };
  const context = {
    Date: Clock,
    console: {
      error: message => logs.push(message),
      warn: message => logs.push(message),
      log: message => logs.push(message)
    },
    PropertiesService: { getScriptProperties: () => store },
    CalendarApp: { getCalendarById: () => calendar },
    LockService: { getScriptLock: () => {
      let owned = false;
      return {
        waitLock: () => {
          assert.equal(locked, false, 'Do not reacquire a lock held by this execution');
          locked = owned = true;
        },
        hasLock: () => owned,
        releaseLock: () => { locked = owned = false; }
      };
    } },
    Session: { getScriptTimeZone: () => 'America/Chicago' },
    Utilities: {
      getUuid: () => bookingId,
      base64Encode: text => Buffer.from(text).toString('base64'),
      base64EncodeWebSafe: bytes => Buffer.from(bytes).toString('base64url'),
      DigestAlgorithm: {SHA_256: 'sha256'},
      computeDigest: (algorithm, text) => crypto.createHash(algorithm).update(text).digest(),
      formatDate(date, zone, pattern) {
        const pad = number => String(number).padStart(2, '0');
        const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
        if (pattern === 'yyyy-MM-dd') return day;
        if (pattern === 'yyyy-MM-dd HH:mm') return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
        return date.toISOString();
      }
    },
    MailApp: { sendEmail(email) {
      emails.push(email);
      if (config.mailFailure && config.mailFailure(email)) throw new Error('Mail send outcome uncertain');
    } },
    ContentService: {
      MimeType: { JSON: 'json', JAVASCRIPT: 'js' },
      createTextOutput: content => ({ content, setMimeType() { return this; } })
    },
    UrlFetchApp: { fetch(url, options) {
      if (stripeUnavailable) throw new Error('Stripe unavailable');
      calls.push({url, ...options});
      const route = url.replace('https://api.stripe.com/v1/', '');
      let body;
      const twilio = url.startsWith('https://api.twilio.com/');
      if (twilio) body = {sid: 'SM_test', status: 'queued'};
      else if (route === 'customers') body = {id: 'cus_test'};
      else if (route === 'invoices') {
        body = {id: 'in_test', status: 'draft', due_date: Number(options.payload.due_date)};
        invoices.set(body.id, body);
      } else if (route === 'invoiceitems') body = {id: 'ii_test'};
      else {
        const invoice = invoices.get(route.split('/')[1]);
        assert.ok(invoice, `Unexpected invoice request: ${route}`);
        if (route.endsWith('/finalize')) {
          invoice.status = 'open';
          invoice.hosted_invoice_url = 'https://invoice.stripe.com/i/test';
        } else if (route.endsWith('/void')) {
          assert.notEqual(invoice.status, 'paid', 'Must never void a paid invoice');
          invoice.status = 'void';
        }
        body = invoice;
      }
      return {
        getResponseCode: () => twilio ?
          (typeof config.twilioStatus === 'function' ? config.twilioStatus(options.payload.To) : (config.twilioStatus || 201)) : 200,
        getContentText: () => JSON.stringify(body)
      };
    } },
    People: {People: {
      Connections: {list(resource, options) {
        contactCalls.push({method: 'list', resource, options});
        if (config.contactFailure === 'list') throw new Error('Contacts unavailable');
        const start = Number(options.pageToken || 0);
        const size = config.contactPageSize || options.pageSize;
        return {
          connections: contacts.slice(start, start + size),
          nextPageToken: start + size < contacts.length ? String(start + size) : undefined
        };
      }},
      get(resource) {
        contactCalls.push({method: 'get', resource});
        const person = contacts.find(item => item.resourceName === resource);
        assert.ok(person, 'Cached contact must exist');
        return person;
      },
      createContact(person) {
        contactCalls.push({method: 'create', person});
        const created = {
          ...person, resourceName: `people/contact-${contacts.length + 1}`,
          etag: 'person-etag', metadata: {sources: [{type: 'CONTACT', etag: 'contact-etag'}]}
        };
        contacts.push(created);
        if (config.contactFailure === 'create') throw new Error('Contact creation outcome uncertain');
        return created;
      },
      updateContact(person, resource, options) {
        contactCalls.push({method: 'update', person, resource, options});
        const index = contacts.findIndex(item => item.resourceName === resource);
        assert.ok(index >= 0);
        assert.ok(person.metadata.sources[0].etag);
        contacts[index] = {...contacts[index], ...person};
        return contacts[index];
      }
    }}
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  const booking = {
    bookingId, name: 'Test Customer', email: 'customer@example.com',
    date: '2026-12-19', time: '14:00', estimate: '$390',
    items: 'nerf', rental: 'Nerf Battles', consent: 'No'
  };
  const post = (data = booking) => JSON.parse(context.doPost({postData: {contents: JSON.stringify(data)}}).content);
  const lookup = (id = bookingId) => JSON.parse(context.doGet({parameter: {action: 'checkout', bookingId: id}}).content);
  return {
    context, properties, calls, emails, logs, events, invoices, contacts, contactCalls, booking, post, lookup,
    setNow: value => { now = value; },
    failStripe: () => { stripeUnavailable = true; }
  };
}

test('deadline is seven days, capped by the event start; invalid/past dates are rejected', () => {
  const {context} = harness();
  assert.equal(context.depositDeadline('2026-12-19', '14:00', new Date(startTime)), startTime / 1000 + 7 * 86400);
  assert.equal(context.depositDeadline('2026-11-14', '16:00', new Date(startTime)), Date.parse('2026-11-14T16:00:00-06:00') / 1000);
  assert.throws(() => context.depositDeadline('2026-02-30', '14:00', new Date(startTime)));
  assert.throws(() => context.depositDeadline('2026-11-11', '14:00', new Date(startTime)));
});

test('one booking creates one invoice and all lookups reuse the emailed payment link', () => {
  const h = harness();
  assert.equal(h.post().ok, true);
  const invoiceCall = h.calls.find(call => call.url.endsWith('/invoices'));
  assert.equal(invoiceCall.payload.collection_method, 'send_invoice');
  assert.equal(invoiceCall.payload.due_date, String(startTime / 1000 + 7 * 86400));
  assert.equal(h.calls.find(call => call.url.endsWith('/invoiceitems')).payload.amount, '19500');
  assert.equal(h.calls.find(call => call.url.endsWith('/invoiceitems')).payload.invoice, 'in_test');
  assert.ok(h.calls.every(call => call.method === 'get' || call.headers['Idempotency-Key']));
  assert.equal(h.lookup().url, 'https://invoice.stripe.com/i/test');
  assert.equal(h.lookup().url, 'https://invoice.stripe.com/i/test');
  assert.ok(h.emails[0].htmlBody.includes(h.lookup().url));
  assert.ok(h.emails[0].body.includes('2026-11-20T01:00:00.000Z'));
  assert.equal(h.post().duplicate, true);
  assert.equal(h.events.length, 1);
  assert.equal(h.calls.filter(call => call.url.endsWith('/invoices')).length, 1);
});

function promoBooking(h, changes = {}) {
  return {...h.booking, estimate: '$1', promoCode: ' nerfthanks10 ',
    pricingSelection: {rental: 'Nerf Battles', players: '18', service: 'referee',
      cart: [], addons: ['We set up']}, ...changes};
}

test('promotion readiness requires installed pricing, and a missing helper fails before financial side effects', () => {
  const h = harness();
  function readiness() {
    return JSON.parse(h.context.doGet({parameter: {action: 'promotionStatus'}}).content);
  }
  assert.equal(readiness().version, 'nerfthanks10-v1');
  h.context.partyPorchPromoPrice_ = undefined;
  assert.equal(readiness().version, null);
  assert.equal(h.post(promoBooking(h)).ok, false);
  assert.equal(h.events.length, 0);
  assert.equal(h.calls.length, 0);
  assert.equal(h.lookup().error, 'invoice_failed');
});

test('promo invoice and deposit use server-recomputed rental discount, not browser amounts or inventory', () => {
  const h = harness();
  const input = promoBooking(h, {items: 'movie', discountCents: 999999, originalCents: 1});
  assert.equal(h.post(input).ok, true);
  assert.equal(h.calls.find(call => call.url.endsWith('/invoiceitems')).payload.amount, '18300');
  const record = h.context.loadBooking(bookingId);
  assert.equal(record.totalCents, 36500);
  assert.equal(record.discountCents, 2500);
  assert.equal(record.promoCode, 'NERFTHANKS10');
  assert.match(h.events[0].getDescription(), /Items: nerf/);
  assert.match(h.events[0].getDescription(), /Estimate: \$365.00/);
  assert.match(h.events[0].getDescription(), /NERFTHANKS10 - \$25.00/);
  const invoice = h.calls.find(call => call.url.endsWith('/invoices'));
  assert.match(invoice.payload.footer, /Discounted estimated total: \$365.00/);
  assert.match(h.emails[0].body, /saved \$25.00/);
  assert.match(h.emails[0].htmlBody, /NERFTHANKS10/);
  h.post(input);
  assert.equal(h.calls.filter(call => call.url.endsWith('/invoices')).length, 1);
});

test('invalid, expired, missing-selection and custom-quote promo submissions never create invoices or calendar events', () => {
  for (const change of [
    {promoCode: 'FAKE'}, {pricingSelection: null},
    {pricingSelection: {rental: 'Custom Package', cart: [], addons: []}},
    {pricingSelection: {rental: 'Nerf Battles', players: '25', service: 'referee', cart: [], addons: []}}
  ]) {
    const h = harness();
    assert.equal(h.post(promoBooking(h, change)).ok, false);
    assert.equal(h.events.length, 0);
    assert.equal(h.calls.length, 0);
    assert.equal(h.lookup().error, 'invoice_failed');
  }
  const expired = harness();
  expired.setNow(Date.parse('2027-01-01T06:00:00Z'));
  assert.equal(expired.post(promoBooking(expired, {date: '2027-02-01'})).ok, false);
  assert.equal(expired.calls.length, 0);
  assert.equal(expired.events.length, 0);
});

test('lookup before the POST finishes waits without creating an invoice', () => {
  const h = harness();
  assert.equal(h.lookup().pending, true);
  assert.equal(h.calls.length, 0);
  assert.equal(h.lookup('invalid').error, 'missing_booking_id');
});

test('Nerf emails distinguish referee teardown from rental-only porch pickup', () => {
  for (const service of ['Rental + Referee', 'Rental only']) {
    const h = harness();
    assert.equal(h.post({...h.booking, service}).ok, true);
    const email = h.emails[0];
    if (service === 'Rental + Referee') {
      assert.ok(email.body.includes('then tears down, packs and removes the equipment'));
      assert.ok(email.body.includes('hose with running water'));
      assert.equal(email.body.includes('stays overnight'), false);
      assert.equal(email.htmlBody.includes('Setup is available as a +$40 add-on'), false);
    } else {
      assert.ok(email.body.includes('rental-only Nerf gear stays overnight'));
      assert.ok(email.body.includes('in its bin on the porch'));
    }
  }
});

test('pending Nerf blocks its day and the following day', () => {
  const h = harness();
  h.post();
  assert.deepEqual(Array.from(h.context.availability('2026-12-19').booked), ['nerf']);
  assert.deepEqual(Array.from(h.context.availability('2026-12-20').booked), ['nerf']);
  assert.deepEqual(Array.from(h.context.availability('2026-12-21').booked), []);
});

test('a later-day Nerf booking prevents an overlapping overnight reservation', () => {
  const h = harness();
  h.post();
  const result = h.post({...h.booking, bookingId: '22345678-1234-4234-8234-123456789abc', date: '2026-12-18'});
  assert.equal(result.ok, false);
  assert.equal(h.events.length, 1);
  assert.equal(h.calls.filter(call => call.url.endsWith('/invoices')).length, 1);
});

test('expired unpaid invoice is voided before inventory is released', () => {
  const h = harness();
  h.post();
  h.setNow(startTime + 7 * 86400000);
  assert.deepEqual(Array.from(h.context.availability('2026-12-19').booked), []);
  assert.equal(h.invoices.get('in_test').status, 'void');
  assert.equal(h.lookup().error, 'hold_expired');
});

test('paid invoice retains the reservation after the deadline and is never voided', () => {
  const h = harness();
  h.post();
  h.invoices.get('in_test').status = 'paid';
  h.setNow(startTime + 8 * 86400000);
  assert.deepEqual(Array.from(h.context.availability('2026-12-19').booked), ['nerf']);
  assert.equal(h.calls.some(call => call.url.endsWith('/void')), false);
});

test('Stripe failures do not silently release inventory or return a successful payment link', () => {
  const h = harness();
  h.post();
  h.setNow(startTime + 8 * 86400000);
  h.failStripe();
  assert.equal(h.context.availability('2026-12-19').ok, false);
  assert.equal(h.lookup().error, 'invoice_unavailable');
  assert.notEqual(h.context.loadBooking(bookingId).status, 'released');
});

test('invoice creation failure is explicit and does not send a success email', () => {
  const h = harness();
  h.failStripe();
  assert.equal(h.post().ok, false);
  assert.equal(h.lookup().error, 'invoice_failed');
  assert.equal(h.emails.length, 0);
  assert.ok(h.logs.length > 0);
  assert.deepEqual(Array.from(h.context.availability('2026-12-19').booked), []);
});

test('legacy calendar bookings stay reserved and other inventory is not blocked the next day', () => {
  const h = harness();
  h.events.push({
    start: new Date('2026-12-19T14:00:00-06:00'),
    end: new Date('2026-12-19T17:00:00-06:00'),
    getDescription: () => 'Items: nerf,movie',
    getTitle: () => 'Legacy booking'
  });
  assert.deepEqual(Array.from(h.context.availability('2026-12-19').booked).sort(), ['movie', 'nerf']);
  assert.deepEqual(Array.from(h.context.availability('2026-12-20').booked), ['nerf']);
});

test('custom quotes remain a manual request without an invoice or inventory hold', () => {
  const h = harness();
  assert.equal(h.post({...h.booking, estimate: 'Custom quote'}).quote, true);
  assert.equal(h.lookup().quote, true);
  assert.equal(h.calls.length, 0);
  assert.equal(h.events.length, 0);
  assert.equal(h.emails.length, 2);
  assert.ok(h.emails[1].body.includes('no date is held'));
});

test('deposit SMS requires consent and uses the same hosted invoice URL', () => {
  for (const consent of ['No', 'Yes']) {
    const h = harness();
    h.properties.set('TWILIO_ACCOUNT_SID', 'AC_test');
    h.properties.set('TWILIO_AUTH_TOKEN', 'test-placeholder');
    h.properties.set('TWILIO_FROM', '+12025550100');
    h.post({...h.booking, consent, phone: '2025550110'});
    const messages = h.calls.filter(call => call.url.startsWith('https://api.twilio.com/'));
    assert.equal(messages.length, consent === 'Yes' ? 1 : 0);
    if (messages.length) assert.ok(messages[0].payload.Body.includes(h.lookup().url));
  }
});

test('Nerf bookings include the host agreement in email and consented deposit text, but quotes and other rentals do not', () => {
  for (const options of [{}, {items: 'movie', rental: 'Movie Night'}, {estimate: 'Custom quote'}]) {
    const h = harness();
    configureOwnerSms(h);
    h.properties.delete('OWNER_SMS_TO');
    h.post({...h.booking, consent: 'Yes', phone: '2025550110', ...options});
    const email = h.emails.find(email => email.to === 'customer@example.com');
    const expected = !options.items && !options.estimate;
    assert.equal(email.body.includes('waiver.html#host'), expected);
    assert.equal(email.htmlBody.includes('waiver.html#host'), expected);
    const messages = h.calls.filter(call => call.url.startsWith('https://api.twilio.com/'));
    if (expected) assert.ok(messages[0].payload.Body.includes('waiver.html#host'));
    else assert.ok(messages.every(message => !message.payload.Body.includes('waiver.html#host')));
  }
});

test('enabled reconciliation detects payment before expiry and sends participant invitations once, then a four-day reminder', () => {
  const h = harness();
  configureOwnerSms(h);
  h.properties.delete('OWNER_SMS_TO');
  h.properties.set('CUSTOMER_WAIVER_AUTOMATIONS', 'enabled');
  h.post({...h.booking, consent: 'Yes', phone: '2025550110'});
  const paidEmails = () => h.emails.filter(email => email.subject.includes('deposit received: participant'));
  h.context.expireBookingHolds();
  assert.equal(paidEmails().length, 0);
  assert.equal(h.invoices.get('in_test').status, 'open');
  h.invoices.get('in_test').status = 'paid';
  h.context.expireBookingHolds();
  h.context.expireBookingHolds();
  assert.equal(h.context.loadBooking(bookingId).status, 'paid');
  assert.equal(h.context.loadBooking(bookingId).waiverNoticeChecked, true);
  assert.equal(paidEmails().length, 1);
  assert.ok(paidEmails()[0].body.includes('waiver.html#participant'));
  assert.ok(paidEmails()[0].body.includes('one form per participant'));
  const texts = h.calls.filter(call => call.url.startsWith('https://api.twilio.com/') && call.payload.Body.includes('Your deposit for 2026-12-19 is paid'));
  assert.equal(texts.length, 1);
  assert.equal(h.calls.some(call => call.url.endsWith('/void')), false);
  h.setNow(Date.parse('2026-12-15T09:00:00-06:00'));
  h.context.sendCustomerWaiverReminders_();
  h.context.sendCustomerWaiverReminders_();
  assert.equal(h.emails.filter(email => email.subject.includes('party waiver reminder')).length, 1);
});

test('customer waiver notices are gated by installation, and Stripe failure is never treated as paid', () => {
  const h = harness();
  h.post();
  h.properties.set('CUSTOMER_WAIVER_AUTOMATIONS', 'enabled');
  h.failStripe();
  assert.throws(() => h.context.expireBookingHolds(), /Could not reconcile/);
  assert.equal(h.context.loadBooking(bookingId).status, 'pending');
  assert.equal(h.emails.some(email => email.subject.includes('deposit received: participant')), false);
});

test('payment inside four days sends immediately and covers that channel’s scheduled reminder; no SMS without consent', () => {
  const h = harness();
  h.setNow(Date.parse('2026-12-17T09:00:00-06:00'));
  h.properties.set('CUSTOMER_WAIVER_AUTOMATIONS', 'enabled');
  h.post();
  h.invoices.get('in_test').status = 'paid';
  h.context.expireBookingHolds();
  h.context.sendCustomerWaiverReminders_();
  h.context.sendCustomerWaiverReminders_();
  assert.equal(h.emails.filter(email => email.subject.includes('deposit received: participant')).length, 1);
  assert.equal(h.emails.filter(email => email.subject.includes('party waiver reminder')).length, 0);
  assert.equal(h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).length, 0);
});

test('pre-party reminders cover manual Nerf events inside four days with email and only recorded consented SMS', () => {
  const h = harness();
  h.setNow(Date.parse('2026-11-12T09:00:00-06:00'));
  configureOwnerSms(h);
  h.properties.set('CUSTOMER_WAIVER_AUTOMATIONS', 'enabled');
  for (const days of [4, 3, 0, 5]) {
    addReminderEvent(h, days, {description: 'Items: nerf\nEmail: host@example.com\nPhone: 2025550110\nSMS/Email consent: ' + (days === 4 ? 'Yes' : 'No')});
  }
  addReminderEvent(h, 2, {title: 'Nerf pickup / cleaning', description: 'Items: nerf\nEmail: host@example.com'});
  addReminderEvent(h, 1, {title: 'CANCELLED Nerf party', description: 'Items: nerf\nEmail: host@example.com'});
  addReminderEvent(h, 1, {id: 'movie-event', description: 'Items: movie\nEmail: host@example.com'});
  addReminderEvent(h, -1, {hours: 60, description: 'Items: nerf\nEmail: host@example.com'});
  h.context.sendCustomerWaiverReminders_();
  h.context.sendCustomerWaiverReminders_();
  assert.equal(h.emails.filter(email => email.subject.includes('party waiver reminder')).length, 3);
  const texts = h.calls.filter(call => call.url.startsWith('https://api.twilio.com/'));
  assert.equal(texts.length, 1);
  assert.equal(texts[0].payload.To, '+12025550110');
  assert.ok(texts[0].payload.Body.includes('Reply STOP'));
  assert.ok(texts[0].payload.Body.includes('waiver.html#host'));
});

test('unpaid and released tracked bookings do not receive participant reminders', () => {
  const h = harness();
  h.setNow(Date.parse('2026-12-16T09:00:00-06:00'));
  h.properties.set('CUSTOMER_WAIVER_AUTOMATIONS', 'enabled');
  h.post();
  h.context.sendCustomerWaiverReminders_();
  assert.equal(h.emails.some(email => email.subject.includes('party waiver reminder')), false);
  const booking = h.context.loadBooking(bookingId);
  booking.status = 'released';
  h.context.saveBooking(bookingId, booking);
  h.context.sendCustomerWaiverReminders_();
  assert.equal(h.emails.some(email => email.subject.includes('party waiver reminder')), false);
});

test('uncertain reminder SMS does not duplicate sends or prevent the email; owner is notified once', () => {
  const h = harness({twilioStatus: 400});
  configureOwnerSms(h);
  h.properties.set('CUSTOMER_WAIVER_AUTOMATIONS', 'enabled');
  addReminderEvent(h, 4, {description: 'Items: nerf\nEmail: host@example.com\nPhone: 2025550110\nSMS/Email consent: Yes'});
  assert.throws(() => h.context.sendCustomerWaiverReminders_(), /Could not confirm 1/);
  assert.throws(() => h.context.sendCustomerWaiverReminders_(), /Could not confirm 1/);
  assert.equal(h.emails.filter(email => email.to === 'host@example.com').length, 1);
  assert.equal(h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).length, 1);
  assert.equal(h.emails.filter(email => email.subject.includes('customer waiver reminder sms failed')).length, 1);
});

test('uncertain paid email does not prevent consented SMS or resend on the next payment check', () => {
  const h = harness({mailFailure: email => email.subject.includes('deposit received: participant')});
  configureOwnerSms(h);
  h.properties.delete('OWNER_SMS_TO');
  h.properties.set('CUSTOMER_WAIVER_AUTOMATIONS', 'enabled');
  h.post({...h.booking, consent: 'Yes', phone: '2025550110'});
  h.invoices.get('in_test').status = 'paid';
  h.context.expireBookingHolds();
  h.context.expireBookingHolds();
  assert.equal(h.emails.filter(email => email.subject.includes('deposit received: participant')).length, 1);
  assert.equal(h.calls.filter(call => call.url.startsWith('https://api.twilio.com/') && call.payload.Body.includes('Your deposit for 2026-12-19 is paid')).length, 1);
  assert.equal(h.emails.filter(email => email.subject.includes('customer waiver paid email failed')).length, 1);
});

test('manual events without contact details report the missing destination once and never infer SMS permission', () => {
  const h = harness();
  h.properties.set('CUSTOMER_WAIVER_AUTOMATIONS', 'enabled');
  addReminderEvent(h, 4, {title: 'Nerf party'});
  assert.throws(() => h.context.sendCustomerWaiverReminders_(), /Could not confirm/);
  assert.throws(() => h.context.sendCustomerWaiverReminders_(), /Could not confirm/);
  assert.equal(h.emails.filter(email => email.subject.includes('customer waiver reminder missing failed')).length, 1);
  assert.equal(h.calls.length, 0);
});

test('customer waiver installer adds only one payment and reminder trigger, validates owner/setup and sends nothing', () => {
  const h = harness();
  const triggers = [];
  h.context.Session.getActiveUser = () => ({getEmail: () => 'yourpartyporch@gmail.com'});
  h.context.waiverReady_ = () => true;
  h.context.ScriptApp = {
    AuthMode: {FULL: 'FULL'}, requireAllScopes() {},
    getProjectTriggers: () => triggers,
    deleteTrigger(trigger) { triggers.splice(triggers.indexOf(trigger), 1); },
    newTrigger(handler) {
      return {
        timeBased() { return this; },
        everyHours(hours) { assert.equal(hours, 1); return this; },
        atHour(hour) { assert.equal(hour, 9); return this; },
        nearMinute(minute) { assert.equal(minute, 0); return this; },
        everyDays(days) { assert.equal(days, 1); return this; },
        inTimezone(zone) { assert.equal(zone, 'America/Chicago'); return this; },
        create() { triggers.push({getHandlerFunction: () => handler}); }
      };
    }
  };
  h.context.installCustomerWaiverAutomations();
  h.context.installCustomerWaiverAutomations();
  assert.deepEqual(triggers.map(trigger => trigger.getHandlerFunction()).sort(), ['expireBookingHolds', 'sendCustomerWaiverReminders_']);
  assert.equal(h.context.customerWaiverAutomationsReady_(), true);
  assert.equal(h.calls.length, 0);
  assert.equal(h.emails.length, 0);
  h.context.Session.getActiveUser = () => ({getEmail: () => ''});
  assert.throws(() => h.context.installCustomerWaiverAutomations(), /Run this installer as/);
});

function configureOwnerSms(h) {
  h.properties.set('TWILIO_ACCOUNT_SID', 'AC_test');
  h.properties.set('TWILIO_AUTH_TOKEN', 'test-placeholder');
  h.properties.set('TWILIO_FROM', '+12025550100');
  h.properties.set('OWNER_SMS_TO', '+12025550199');
}

function addReminderEvent(h, days, options = {}) {
  const start = new Date(startTime);
  start.setDate(start.getDate() + days);
  start.setHours(14, 0, 0, 0);
  const end = new Date(start.getTime() + (options.hours || 3) * 3600000);
  h.events.push({
    start, end,
    getStartTime: () => start,
    getId: () => options.id || `manual-${days}`,
    getTitle: () => options.title || 'Manual booking',
    getDescription: () => options.description || 'Created manually'
  });
}

test('new requests notify only the configured owner when the customer declined texts, without duplicate alerts', () => {
  const h = harness();
  configureOwnerSms(h);
  h.properties.set('WEBHOOK_URL', 'https://script.google.com/exec');
  assert.equal(h.post({...h.booking, consent: 'No', phone: '2025550110'}).ok, true);
  h.post();
  const messages = h.calls.filter(call => call.url.startsWith('https://api.twilio.com/'));
  assert.equal(messages.length, 1);
  assert.equal(messages[0].payload.To, '+12025550199');
  assert.equal(messages[0].payload.StatusCallback, 'https://script.google.com/exec');
  assert.ok(messages[0].payload.Body.includes('New booking request'));
  assert.ok(messages[0].payload.Body.includes('$195 deposit pending'));
});

test('quote requests get owner alerts without claiming a confirmed booking or a held date', () => {
  const h = harness();
  configureOwnerSms(h);
  assert.equal(h.post({...h.booking, estimate: 'Custom quote'}).quote, true);
  const message = h.calls.find(call => call.url.startsWith('https://api.twilio.com/'));
  assert.ok(message.payload.Body.includes('New quote request'));
  assert.ok(message.payload.Body.includes('no date held'));
});

test('owner SMS failure emails the owner without failing the booking or creating another invoice', () => {
  const h = harness({twilioStatus: 400});
  configureOwnerSms(h);
  assert.equal(h.post().ok, true);
  assert.equal(h.lookup().ok, true);
  assert.ok(h.emails.some(email => email.subject.includes('owner text alert failed')));
  assert.equal(h.calls.filter(call => call.url.endsWith('/invoices')).length, 1);
});

test('booking alerts and owner tests reach both normalized recipients without duplicate numbers', () => {
  const h = harness();
  configureOwnerSms(h);
  h.properties.set('OWNER_SMS_TO', '+12025550199, 202-555-0198, (202) 555-0199');
  assert.equal(h.post().ok, true);
  const messages = () => h.calls.filter(call => call.url.startsWith('https://api.twilio.com/'));
  assert.deepEqual(messages().map(message => message.payload.To), ['+12025550199', '+12025550198']);
  h.context.testOwnerSms();
  assert.equal(messages().length, 4);
  assert.equal(h.events.length, 1);
  assert.equal(h.calls.filter(call => call.url.endsWith('/invoices')).length, 1);
  h.properties.set('OWNER_SMS_TO', '+12025550199, invalid');
  assert.throws(() => h.context.testOwnerSms(), /Every OWNER_SMS_TO entry/);
  assert.equal(messages().length, 4);
});

test('each recipient receives each reminder milestone only once', () => {
  const h = harness();
  configureOwnerSms(h);
  h.properties.set('OWNER_SMS_TO', '+12025550199,+12025550198');
  for (const days of [7, 1, 0]) addReminderEvent(h, days);
  h.context.sendOwnerBookingReminders();
  h.context.sendOwnerBookingReminders();
  const messages = h.calls.filter(call => call.url.startsWith('https://api.twilio.com/'));
  assert.equal(messages.length, 6);
  for (const phone of ['+12025550199', '+12025550198']) {
    assert.equal(messages.filter(message => message.payload.To === phone).length, 3);
  }
});

test('one recipient failing does not block the other, or cause successful reminders to resend', () => {
  const h = harness({twilioStatus: to => to === '+12025550199' ? 400 : 201});
  configureOwnerSms(h);
  h.properties.set('OWNER_SMS_TO', '+12025550199,+12025550198');
  addReminderEvent(h, 0);
  assert.throws(() => h.context.sendOwnerBookingReminders(), /Could not confirm 1 owner reminder/);
  assert.throws(() => h.context.sendOwnerBookingReminders(), /Could not confirm 1 owner reminder/);
  const messages = h.calls.filter(call => call.url.startsWith('https://api.twilio.com/'));
  assert.deepEqual(messages.map(message => message.payload.To), ['+12025550199', '+12025550198']);
  assert.equal(h.emails.filter(email => email.subject.includes('owner reminder failed')).length, 1);
});

test('old single-recipient reminder markers do not suppress a newly added recipient', () => {
  const h = harness();
  configureOwnerSms(h);
  h.properties.set('OWNER_SMS_TO', '+12025550199,+12025550198');
  addReminderEvent(h, 0);
  const event = h.events[0];
  const legacyKey = 'owner_reminder_2026-11-12_' +
    encodeURIComponent(event.getId() + '_' + event.getStartTime().getTime() + '_0');
  h.properties.set(legacyKey, 'sent');
  h.context.sendOwnerBookingReminders();
  h.context.sendOwnerBookingReminders();
  const messages = h.calls.filter(call => call.url.startsWith('https://api.twilio.com/'));
  assert.equal(messages.length, 1);
  assert.equal(messages[0].payload.To, '+12025550198');
});

test('reminders cover manual and recurring bookings at 7 days, 1 day and day-of, once per milestone', () => {
  const h = harness();
  configureOwnerSms(h);
  for (const days of [7, 1, 0]) addReminderEvent(h, days, {id: 'same-recurring-calendar-id'});
  addReminderEvent(h, 2);
  h.context.sendOwnerBookingReminders();
  h.context.sendOwnerBookingReminders();
  const messages = () => h.calls.filter(call => call.url.startsWith('https://api.twilio.com/'));
  assert.equal(messages().length, 3);
  for (const label of ['In 1 week', 'Tomorrow', 'Today']) {
    assert.ok(messages().some(message => message.payload.Body.includes(label)));
  }
  h.setNow(startTime + 86400000);
  h.context.sendOwnerBookingReminders();
  assert.equal(messages().length, 5, 'The next day must send both its day-of and tomorrow reminders');
  assert.ok(messages().slice(3).some(message => message.payload.Body.includes('Today')));
});

test('reminders skip closed dates, released holds and the second day of an overnight event', () => {
  const h = harness();
  configureOwnerSms(h);
  addReminderEvent(h, 7, {title: 'CLOSED'});
  addReminderEvent(h, 1, {description: `Booking ID: ${bookingId}\nItems: nerf`});
  h.context.saveBooking(bookingId, {status: 'released', due: startTime / 1000});
  addReminderEvent(h, -1, {hours: 30});
  addReminderEvent(h, 0);
  h.properties.set('owner_reminder_2026-10-01_old', 'sent');
  h.properties.set('unrelated_setting', 'preserve');
  h.context.sendOwnerBookingReminders();
  assert.equal(h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).length, 1);
  assert.equal(h.properties.has('owner_reminder_2026-10-01_old'), false);
  assert.equal(h.properties.get('unrelated_setting'), 'preserve');
});

test('failed reminders are explicit and cannot send twice on a rerun', () => {
  const h = harness({twilioStatus: 400});
  configureOwnerSms(h);
  addReminderEvent(h, 0);
  assert.throws(() => h.context.sendOwnerBookingReminders(), /Could not confirm 1 owner reminder/);
  assert.throws(() => h.context.sendOwnerBookingReminders(), /Could not confirm 1 owner reminder/);
  assert.equal(h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).length, 1);
  assert.equal(h.emails.filter(email => email.subject.includes('owner reminder failed')).length, 1);
});

test('automation installer schedules one 9 AM Chicago daily trigger and validates the owner recipient', () => {
  const h = harness();
  const triggers = [];
  h.context.ScriptApp = {
    AuthMode: {FULL: 'FULL'},
    requireAllScopes() {},
    getProjectTriggers: () => triggers,
    newTrigger(handler) {
      return {
        timeBased() { return this; },
        atHour(hour) { assert.equal(hour, 9); return this; },
        nearMinute(minute) { assert.equal(minute, 0); return this; },
        everyDays(days) { assert.equal(days, 1); return this; },
        inTimezone(zone) { assert.equal(zone, 'America/Chicago'); return this; },
        create() { triggers.push({getHandlerFunction: () => handler}); }
      };
    }
  };
  assert.throws(() => h.context.installBookingAutomations(), /Set OWNER_SMS_TO/);
  configureOwnerSms(h);
  h.context.installBookingAutomations();
  h.context.installBookingAutomations();
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0].getHandlerFunction(), 'sendOwnerBookingReminders');
});

test('accepted bookings save customer contacts and repeat customers reuse the same resource', () => {
  const h = harness();
  assert.equal(h.post({...h.booking, phone: '(202) 555-0110'}).ok, true);
  assert.equal(h.contacts.length, 1);
  assert.equal(h.contacts[0].names[0].unstructuredName, 'Test Customer');
  assert.equal(h.contacts[0].emailAddresses[0].value, 'customer@example.com');
  assert.equal(h.contacts[0].phoneNumbers[0].value, '+12025550110');
  assert.equal(h.post({...h.booking, bookingId: '22345678-1234-4234-8234-123456789abc', date: '2026-12-22'}).ok, true);
  assert.equal(h.contacts.length, 1);
  assert.equal(h.contactCalls.filter(call => call.method === 'create').length, 1);
  assert.ok(h.contactCalls.some(call => call.method === 'get'));
});

test('contact matching paginates, ignores email case and appends a phone without changing existing names', () => {
  const h = harness({contactPageSize: 1});
  h.contacts.push(
    {resourceName: 'people/unrelated', emailAddresses: [{value: 'other@example.com'}]},
    {
      resourceName: 'people/existing', names: [{givenName: 'Manually saved name'}],
      emailAddresses: [{value: 'CUSTOMER@example.com'}],
      phoneNumbers: [{value: '+12025550111'}],
      etag: 'etag', metadata: {sources: [{type: 'CONTACT', etag: 'source-etag'}]}
    }
  );
  assert.equal(h.post({...h.booking, phone: '2025550110'}).ok, true);
  assert.equal(h.contacts.length, 2);
  const update = h.contactCalls.find(call => call.method === 'update');
  assert.equal(update.options.updatePersonFields, 'phoneNumbers');
  assert.equal(update.person.phoneNumbers.length, 2);
  assert.equal(h.contacts[1].names[0].givenName, 'Manually saved name');
});

test('ambiguous contacts and uncertain contact creation require review without failing bookings or duplicating contacts', () => {
  const ambiguous = harness();
  for (const resource of ['people/one', 'people/two']) {
    ambiguous.contacts.push({resourceName: resource, emailAddresses: [{value: 'customer@example.com'}]});
  }
  assert.equal(ambiguous.post().ok, true);
  assert.equal(ambiguous.contacts.length, 2);
  assert.ok(ambiguous.emails.some(email => email.subject.includes('Google Contacts save failed')));

  const uncertain = harness({contactFailure: 'create'});
  assert.equal(uncertain.post().ok, true);
  assert.throws(() => uncertain.context.saveCustomerContact(uncertain.booking), /previous contact creation needs manual review/);
  assert.equal(uncertain.contacts.length, 1);
});

test('event deadlines use Houston DST and reject a nonexistent spring-forward time', () => {
  const {context} = harness();
  const now = new Date('2027-03-12T12:00:00-06:00');
  assert.equal(context.depositDeadline('2027-03-14', '14:00', now), Date.parse('2027-03-14T14:00:00-05:00') / 1000);
  assert.throws(() => context.depositDeadline('2027-03-14', '02:30', now));
});

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

test('hold trigger installer authorizes then replaces old and duplicate timers with one hourly timer, preserving other jobs', () => {
  const {context, calls, emails} = harness();
  const other = {getHandlerFunction: () => 'sendPostPartyEmails_'};
  const old = {getHandlerFunction: () => 'expireBookingHolds'};
  const triggers = [other, old, {getHandlerFunction: () => 'expireBookingHolds'}];
  let authorized = false;
  context.ScriptApp = {
    AuthMode: {FULL: 'FULL'},
    requireAllScopes(mode) {
      assert.equal(mode, 'FULL');
      if (!authorized) throw new Error('Authorization required');
    },
    getProjectTriggers() {
      assert.equal(authorized, true);
      return triggers;
    },
    deleteTrigger(trigger) { triggers.splice(triggers.indexOf(trigger), 1); },
    newTrigger(handler) {
      return {
        timeBased() { return this; },
        everyHours(hours) { assert.equal(hours, 1); return this; },
        create() { triggers.push({getHandlerFunction: () => handler}); }
      };
    }
  };
  assert.throws(() => context.installBookingHoldTrigger(), /Authorization required/);
  assert.equal(triggers.length, 3);
  authorized = true;
  context.installBookingHoldTrigger();
  context.installBookingHoldTrigger();
  assert.equal(triggers.length, 2);
  assert.equal(triggers[0], other);
  assert.equal(triggers[1].getHandlerFunction(), 'expireBookingHolds');
  assert.equal(calls.length, 0);
  assert.equal(emails.length, 0);
  context.ScriptApp.newTrigger = () => { throw new Error('Google trigger creation failed'); };
  assert.throws(() => context.installBookingHoldTrigger(), /trigger creation failed/);
  assert.equal(triggers.length, 2, 'The previous working timer survives replacement creation failure');
});

const frontendSource = html.slice(html.indexOf('var bookingSubmitting ='), html.indexOf('function openEmail(s)'));
function frontendHarness() {
  const scripts = [];
  const timers = new Map();
  const posts = [];
  let now = 0;
  let timerId = 0;
  const button = {};
  const date = {value: '2026-12-19'};
  const form = {reset() {}};
  const context = {
    console: {error() {}},
    crypto: {randomUUID: () => bookingId},
    GCAL_WEBHOOK_URL: 'https://script.google.com/exec',
    FORMSPREE_ID: '',
    BUSINESS_EMAIL: 'business@example.com',
    Date: class extends Date { static now() { return now; } },
    document: {
      querySelector: () => button,
      getElementById: id => id === 'f_date' ? date : form,
      createElement: () => ({remove() { this.removed = true; }}),
      body: {appendChild: script => scripts.push(script)}
    },
    window: {location: {}},
    setTimeout: (callback, delay) => { timers.set(++timerId, {callback, delay}); return timerId; },
    clearTimeout: id => timers.delete(id),
    bookingMinDate: () => '2026-11-17',
    bookingSummary: () => ({date: '2026-12-19', name: 'Test', estimate: '$390'}),
    fetch: (url, opts) => { posts.push(JSON.parse(opts.body)); return Promise.resolve({}); },
    alert() {}, localStorage: {removeItem() {}}, renderCart() {}, calcEstimate() {}
  };
  vm.createContext(context);
  vm.runInContext(frontendSource, context);
  function respond(result) {
    const script = scripts.at(-1);
    const callback = new URL(script.src).searchParams.get('callback');
    context.window[callback](result);
  }
  function tick(delay) {
    const entry = [...timers.entries()].find(([, timer]) => timer.delay === delay);
    assert.ok(entry, `No ${delay}ms timer scheduled`);
    timers.delete(entry[0]);
    now += delay;
    entry[1].callback();
  }
  return {context, scripts, posts, respond, tick};
}

test('frontend polls a pending booking by ID and returns the shared URL without payment creation parameters', () => {
  const h = frontendHarness();
  let result;
  h.context.requestDeposit({bookingId}, value => { result = value; });
  const params = new URL(h.scripts[0].src).searchParams;
  assert.equal(params.get('bookingId'), bookingId);
  assert.equal(params.has('estimate'), false);
  h.respond({ok: false, pending: true});
  assert.equal(result, undefined);
  h.tick(2000);
  h.respond({ok: true, url: 'https://invoice.stripe.com/i/test'});
  assert.equal(result.url, 'https://invoice.stripe.com/i/test');
  assert.ok(h.scripts.every(script => script.removed));
});

test('frontend exposes lookup errors and timeouts instead of opening a fallback payment', () => {
  for (const mode of ['error', 'timeout', 'network']) {
    const h = frontendHarness();
    let result;
    h.context.requestDeposit({bookingId}, value => { result = value; });
    if (mode === 'error') h.respond({ok: false, error: 'invoice_failed'});
    if (mode === 'timeout') h.tick(20000);
    if (mode === 'network') h.scripts[0].onerror();
    assert.equal(result.ok, false);
    assert.ok(result.error);
    assert.equal(result.url, undefined);
  }
});

test('frontend blocks simultaneous submits and retries an unchanged booking with the same ID', () => {
  const h = frontendHarness();
  const event = {preventDefault() {}};
  h.context.submitBooking(event);
  h.context.submitBooking(event);
  assert.equal(h.posts.length, 1);
  h.respond({ok: false, error: 'invoice_failed'});
  h.context.submitBooking(event);
  assert.equal(h.posts.length, 2);
  assert.equal(h.posts[0].bookingId, h.posts[1].bookingId);
  h.respond({ok: false, error: 'invoice_failed'});
});

test('the date is held on our calendar at booking, and the customer invite goes out only once the deposit is paid', () => {
  const h = harness();
  h.post();
  assert.equal(h.events.length, 1);
  assert.match(h.events[0].getTitle(), /^HOLD \(deposit due\) /);
  assert.equal(h.events[0].opts.guests, undefined, 'no invite before the deposit');
  h.context.expireBookingHolds();
  assert.equal(h.events.length, 1, 'still a hold while unpaid');
  assert.equal(h.events[0].opts.guests, undefined);

  h.invoices.get('in_test').status = 'paid';
  h.context.expireBookingHolds();
  assert.equal(h.events.length, 1, 'the hold is replaced, not duplicated');
  const [confirmed] = h.events;
  assert.doesNotMatch(confirmed.getTitle(), /HOLD/);
  assert.equal(confirmed.opts.guests, 'customer@example.com');
  assert.equal(confirmed.opts.sendInvites, true);
  assert.match(confirmed.getDescription(), /Booking ID: /);
  const saved = h.context.loadBooking(bookingId);
  assert.equal(saved.status, 'paid');
  assert.equal(saved.eventId, confirmed.getId());
  assert.equal(saved.invited, true);

  h.context.expireBookingHolds();
  assert.equal(h.events.length, 1, 'a later check sends no second invite');
  assert.deepEqual(Array.from(h.context.availability('2026-12-19').booked), ['nerf']);
});

const sandraJames = {
  rental: 'Nerf Battles', cart: 'None', name: 'Sandra James', phone: '(631) 315-0295',
  email: 'sandra@team.stackalcott.co', zip: '10001', address: '228 Park Ave S, New York, NY 10001',
  date: '2026-12-09', time: '', players: 'Up to 12', service: 'Rental only', items: 'nerf', estimate: '$180',
  notes: 'Hi, not a pitch, just seeing if it\'s worth a conversation. Who\'s the right person to talk to?\nSandra James\nNew York Savings',
  consent: 'No'
};
const realCustomer = {
  rental: 'Nerf Battles', cart: 'None', name: 'Stacy H', phone: '3464681020', email: 'Stacy@Jonahsmovers.com',
  zip: '77375', address: '13219 Theis Lane', date: '2026-12-16', time: '17:00', items: 'nerf', estimate: '$250',
  notes: 'Heard about us: Google search\nThis is for a christmas party', consent: 'No'
};

test('the Dec 4 Sandra James request is flagged for every reason the owner spotted', () => {
  const h = harness();
  const check = h.context.bookingRedFlags_(sandraJames);
  assert.equal(check.likely, true);
  const why = check.reasons.join(' | ');
  assert.match(why, /ZIP 10001 is outside the Houston service area/);
  assert.match(why, /sales pitch/);
  assert.match(why, /team\.stackalcott\.co doesn't match "New York Savings"/);
  assert.match(why, /no start time/);
  assert.match(why, /out-of-area phone \(631\)/);
});

test('ordinary Houston bookings are not flagged, including business emails and out-of-area cell numbers', () => {
  const h = harness();
  assert.deepEqual(JSON.parse(JSON.stringify(h.context.bookingRedFlags_(realCustomer))), {likely: false, reasons: []});
  const movedHere = h.context.bookingRedFlags_({...realCustomer, phone: '(917) 555-2368', email: 'mom@gmail.com'});
  assert.equal(movedHere.likely, false);
  assert.deepEqual(Array.from(movedHere.reasons), ['out-of-area phone (917)']);
  const optionalTime = h.context.bookingRedFlags_({...realCustomer, time: ''});
  assert.equal(optionalTime.likely, false);
});

test('a booking with no start time is still texted to the owner, flagged when it looks fake, and only once', () => {
  const h = harness();
  configureOwnerSms(h);
  assert.equal(h.post({...h.booking, ...sandraJames, bookingId}).ok, false);
  assert.equal(h.events.length, 0);
  const texts = () => h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).map(c => c.payload.Body);
  assert.equal(texts().length, 1);
  assert.match(texts()[0], /^⚠️ LIKELY FAKE\/SPAM \(ZIP 10001 is outside the Houston service area; notes read like a sales pitch/);
  assert.match(texts()[0], /Booking request from Sandra James \(Nerf Battles, 2026-12-09\) couldn't be completed: An event date and start time are required/);
  gmail(h, [formspreeBody({...sandraJames, booking_id: bookingId})]);
  h.context.checkWebsiteBookingEmails();
  assert.equal(texts().length, 1, 'the inbox check knows the owner was already told');

  const real = harness();
  configureOwnerSms(real);
  assert.equal(real.post({...real.booking, ...realCustomer, time: ''}).ok, false);
  const body = real.calls.find(call => call.url.startsWith('https://api.twilio.com/')).payload.Body;
  assert.match(body, /^The Party Porch: Booking request from Stacy H .* Reach out to finish it\./);
});

test('a flagged booking still holds the date, and the owner text leads with why it looks fake', () => {
  const h = harness();
  configureOwnerSms(h);
  assert.equal(h.post({...h.booking, ...sandraJames, time: '14:00', bookingId}).ok, true);
  assert.equal(h.events.length, 1);
  assert.match(h.events[0].getDescription(), /Porchy fake-booking check: ZIP 10001/);
  const text = h.calls.find(call => call.url.startsWith('https://api.twilio.com/')).payload.Body;
  assert.match(text, /^⚠️ LIKELY FAKE\/SPAM \(ZIP 10001 is outside the Houston service area; notes read like a sales pitch/);
  assert.ok(text.includes('New booking request - Sandra James'));
});

function formspreeBody(fields) {
  return 'Hey there,\r\n\r\nSomeone just submitted your form on yourpartyporch.com/. Here\'s what they had to say:\r\n\r\n\r\n' +
    Object.entries(fields).map(([k, v]) => `${k}:\r\n${v}\r\n\r\n\r\n`).join('') +
    '\r\nSubmitted 08:23 PM - 03 December 2026\r\n---\r\n\r\nYou are receiving this because you confirmed this email address on Formspree.';
}

function gmail(h, bodies, ageMinutes = 10) {
  const labels = new Map();
  const threads = bodies.map((body, i) => {
    const thread = {
      labels: new Set(),
      getMessages: () => [{getPlainBody: () => body, getDate: () => new Date(startTime - ageMinutes * 60000)}],
      addLabel(label) { this.labels.add(label.name); }
    };
    return thread;
  });
  h.context.GmailApp = {
    getUserLabelByName: name => labels.get(name) || null,
    createLabel: name => { const label = {name}; labels.set(name, label); return label; },
    search: query => {
      const m = query.match(/-label:(\S+)/);
      return threads.filter(t => !m || !t.labels.has(m[1]));
    }
  };
  return threads;
}

test('website bookings that never reached the booking system are texted to the owner once, with fakes flagged', () => {
  const h = harness();
  configureOwnerSms(h);
  const threads = gmail(h, [
    formspreeBody({...sandraJames}),
    formspreeBody({...realCustomer, booking_id: '22345678-1234-4234-8234-123456789abc'})
  ]);
  h.context.checkWebsiteBookingEmails();
  const texts = () => h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).map(c => c.payload.Body);
  assert.equal(texts().length, 2);
  assert.match(texts()[0], /^⚠️ LIKELY FAKE\/SPAM website booking: Sandra James, Nerf Battles, 2026-12-09\. Why: sent straight to Formspree/);
  assert.match(texts()[1], /Website booking request - Stacy H\. Nerf Battles\. 2026-12-16 17:00 CT\. It didn't reach the booking calendar/);
  assert.ok(threads[0].labels.has('Porchy-likely-fake'));
  assert.ok(!threads[1].labels.has('Porchy-likely-fake'));
  assert.ok(threads.every(t => t.labels.has('Porchy-checked')));
  h.context.checkWebsiteBookingEmails();
  assert.equal(texts().length, 2, 'never texts twice about the same email');
});

test('bookings the booking system already handled are not texted twice, and fresh emails wait for it', () => {
  const h = harness();
  configureOwnerSms(h);
  assert.equal(h.post({...h.booking, ...realCustomer, bookingId}).ok, true);
  const before = h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).length;
  assert.equal(before, 1);
  const threads = gmail(h, [formspreeBody({...realCustomer, booking_id: bookingId})]);
  h.context.checkWebsiteBookingEmails();
  assert.equal(h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).length, 1);
  assert.ok(threads[0].labels.has('Porchy-checked'));

  const fresh = gmail(h, [formspreeBody(sandraJames)], 1);
  h.context.checkWebsiteBookingEmails();
  assert.equal(h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).length, 1);
  assert.ok(!fresh[0].labels.has('Porchy-checked'), 'checked again on the next run');
});

test('installing the website booking check marks old emails without texting and adds one 10-minute trigger', () => {
  const h = harness();
  const threads = gmail(h, [formspreeBody(sandraJames)]);
  const triggers = [];
  h.context.ScriptApp = {
    AuthMode: {FULL: 'FULL'},
    requireAllScopes() {},
    getProjectTriggers: () => triggers,
    newTrigger(handler) {
      return {
        timeBased() { return this; },
        everyMinutes(n) { assert.equal(n, 10); return this; },
        create() { triggers.push({getHandlerFunction: () => handler}); }
      };
    }
  };
  assert.throws(() => h.context.installWebsiteBookingCheck(), /Set OWNER_SMS_TO/);
  configureOwnerSms(h);
  h.context.installWebsiteBookingCheck();
  h.context.installWebsiteBookingCheck();
  assert.deepEqual(triggers.map(t => t.getHandlerFunction()), ['checkWebsiteBookingEmails']);
  assert.ok(threads[0].labels.has('Porchy-checked'));
  assert.equal(h.calls.filter(call => call.url.startsWith('https://api.twilio.com/')).length, 0);
});
