import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarDate, departureTime, normalizeCart } from '../bokun-cart.js';

test('live Bókun timestamps and hour/minute objects become safe cart display values', () => {
  const timestamp = Date.parse('2026-11-03T00:00:00Z');
  for (const date of [timestamp, timestamp / 1000, String(timestamp), '2026-11-03', '2026-11-03T00:00:00Z']) assert.equal(calendarDate(date), '2026-11-03');
  assert.equal(calendarDate('not a date'), null); assert.equal(calendarDate(null), null); assert.equal(calendarDate({}), null);
  assert.equal(departureTime({ hour: 12, minute: 0 }), '12:00');
  assert.equal(departureTime({ time: '16:30' }), '16:30'); assert.equal(departureTime('11:00'), '11:00');
  assert.equal(departureTime({ hour: 25, minute: 0 }), null);
  const cart = normalizeCart({ totalPrice: '60', activityBookings: [{ id: 77, date: timestamp, startTime: { hour: 12, minute: 0 }, activity: { id: 1341941, title: 'Test' }, productConfirmationCode: 'ACT-1', totalPrice: '60', pricingCategoryBookings: [{ pricingCategory: { title: 'Adults' } }, { pricingCategory: { title: 'Adults' } }, { pricingCategory: { title: 'Adults' } }] }] });
  assert.equal(cart.totalPrice, 60); assert.equal(cart.activityBookings[0].date, '2026-11-03'); assert.equal(cart.activityBookings[0].startTime, '12:00');
  assert.equal(cart.activityBookings[0].guestCount, 3); assert.deepEqual(cart.activityBookings[0].guestCategories, [{ title: 'Adults', count: 3 }]);
  assert.equal(cart.activityBookings[0].activity.title, 'Test');
});

test('empty, flexible, and incomplete cart lines render explicit fallbacks without invented prices', () => {
  assert.deepEqual(normalizeCart({}).activityBookings, []);
  const cart = normalizeCart({ activityBookings: [null, { product: { title: 'Flexible activity' }, date: null, totalPrice: null }, {}] });
  assert.equal(cart.size, 2); assert.equal(cart.activityBookings[0].date, null); assert.equal(cart.activityBookings[0].totalPrice, null);
  assert.equal(cart.activityBookings[0].activity.id, null); assert.deepEqual(cart.activityBookings[0].guestCategories, []);
  assert.equal(cart.activityBookings[1].activity.title, 'Your activity');
  assert.throws(() => normalizeCart(null), /unreadable cart/);
});
