import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createHmac, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerBokun } from '../bokun-server.js';
import { bokunEmbedConfig } from '../bokun-embed.js';
import { catalogueProduct, filterCatalogue } from '../bokun-catalogue.js';
import { readProductLists } from '../bokun-product-lists.js';

test('product lists unwrap activities, follow child lists without loops, merge lists, and never substitute other inventory', async () => {
  const calls = [];
  const api = async (method, path) => {
    calls.push(path); assert.equal(method, 'GET');
    if (path.startsWith('/product-list.json/77?')) return { items: [{ productCategory: 'ACTIVITIES', activity: { id: 1, title: 'Cruise', durationHours: 2 } }, { productCategory: 'ACCOMMODATION', accommodation: { id: 900, title: 'Hotel' } }], children: [{ id: 88 }] };
    if (path.startsWith('/product-list.json/88?')) return { items: [{ activity: { id: 2, title: 'Walk' } }, { activity: { id: 1, title: 'Cruise', durationHours: 2 } }], children: [{ id: 77 }] };
    if (path.startsWith('/product-list.json/99?')) return [{ product: { id: 3, title: 'Wildlife drive' } }];
    if (path.startsWith('/product-list.json/100?')) return { items: [], children: [] };
    throw Error('Unexpected API call');
  };
  const products = await readProductLists(api, '77,99,77');
  assert.deepEqual(products.map(product => product.id), [1, 2, 3]);
  assert.equal(products[0].durationTotalMinutes, 120);
  assert.equal(calls.length, 3);
  assert.ok(calls.every(path => path.endsWith('?currency=USD&lang=EN')));
  assert.deepEqual(await readProductLists(api, '100'), []);
  await assert.rejects(readProductLists(api, ''), /BOKUN_PRODUCT_LIST_IDS/);
  await assert.rejects(readProductLists(api, '../77'), /BOKUN_PRODUCT_LIST_IDS/);
});

test('homepage products and Activities catalogue use the same configured product list rather than activity search', async () => {
  const nativeFetch = globalThis.fetch, previous = { ...process.env };
  Object.assign(process.env, { BOKUN_API_BASE: 'https://lists-test.invalid', BOKUN_ACCESS_KEY: 'test-access', BOKUN_SECRET_KEY: 'test-secret', BOKUN_PRODUCT_SOURCE: 'lists', BOKUN_PRODUCT_LIST_IDS: '77', BOKUN_CURRENCY: 'USD', BOKUN_LANGUAGE: 'EN' });
  let listCalls = 0;
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith('https://lists-test.invalid')) return nativeFetch(url, init);
    assert.equal(String(url), 'https://lists-test.invalid/product-list.json/77?currency=USD&lang=EN');
    assert.equal(init.method, 'GET'); listCalls++;
    return Response.json({ items: [{ productCategory: 'ACTIVITIES', activity: { id: 55, title: 'New account activity', durationHours: 2, nextDefaultPriceMoney: { amount: 45, currency: 'USD' } } }], children: [] });
  };
  const app = express(); app.use(express.json()); registerBokun(app);
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  try {
    const origin = `http://127.0.0.1:${server.address().port}/api/bokun`;
    const home = await (await nativeFetch(origin + '/products?page=1')).json();
    const catalogue = await (await nativeFetch(origin + '/catalogue')).json();
    assert.equal(home.totalHits, 1); assert.equal(home.items[0].id, 55);
    assert.deepEqual(home.items, catalogue.items); assert.equal(listCalls, 1);
    const search = await (await nativeFetch(origin + '/products?text=does-not-match')).json(); assert.equal(search.totalHits, 0);
  } finally {
    await new Promise(resolve => server.close(resolve)); globalThis.fetch = nativeFetch;
    for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key];
    Object.assign(process.env, previous);
  }
});

test('catalogue filters precede pagination, respect durations, and never mix currencies or treat unknown prices as zero', () => {
  const products = Array.from({ length: 30 }, (_, i) => catalogueProduct({ id: i + 1, title: `Tour ${i + 1}` }, {
    location: { city: 'Livingstone' }, categories: [{ title: 'Wildlife' }], duration: { hours: 4 }, nextDefaultPriceMoney: { amount: i + 10, currency: 'USD' },
  }));
  products.push(catalogueProduct({ id: 100, title: 'Unpriced' }, { duration: { hours: 1 } }));
  products.push(catalogueProduct({ id: 101, title: 'Euro activity' }, { nextDefaultPriceMoney: { amount: 1, currency: 'EUR' } }));
  products.push(catalogueProduct({ id: 102, title: 'Free activity' }, { nextDefaultPriceMoney: { amount: 0, currency: 'USD' } }));
  const filtered = filterCatalogue(products, { destination: 'Livingstone', category: 'Wildlife', duration: 'half-day', page: '2' });
  assert.equal(filtered.totalHits, 30); assert.equal(filtered.items.length, 6);
  assert.deepEqual(filtered.facets.currencies, ['EUR', 'USD']);
  const priced = filterCatalogue(products, { maxPrice: '20', priceCurrency: 'USD', sort: 'price-asc' });
  assert.equal(priced.items[0].title, 'Free activity');
  assert.equal(priced.totalHits, 12);
  assert.ok(priced.items.every(item => item.priceFrom.currency === 'USD'));
  assert.equal(filterCatalogue(products, { duration: 'short' }).items[0].title, 'Unpriced');
  assert.throws(() => filterCatalogue(products, { minPrice: '50', maxPrice: '20', priceCurrency: 'USD' }), /Minimum price/);
  assert.throws(() => filterCatalogue(products, { sort: 'price-asc' }), /Choose a currency/);
});

test('Bókun checkout signs requests, restricts options, verifies status, and prevents duplicate submissions across restarts', async () => {
  const nativeFetch = globalThis.fetch;
  const directory = mkdtempSync(join(tmpdir(), 'dove-bokun-test-'));
  const oldEnv = { ...process.env };
  Object.assign(process.env, { BOKUN_API_BASE: 'https://bokun-test.invalid', BOKUN_ACCESS_KEY: 'test-access', BOKUN_SECRET_KEY: 'test-secret', BOKUN_PRODUCT_SOURCE: 'search', PUBLIC_SITE_URL: 'http://localhost:5173', BOKUN_STATE_DIRECTORY: directory, BOKUN_ALLOW_PAY_LATER: 'false' });
  let submissions = 0;
  let checkoutFailureStatus;
  let payload;
  let bookingStatus = 'CONFIRMED';
  let ticketRequests = 0;
  let catalogueSearches = 0;
  const options = { questions: {}, options: [
    { type: 'AGENT_RESELLER', paymentMethods: { allowedMethods: ['CASH'] } },
    { type: 'CUSTOMER_NO_PAYMENT', paymentMethods: { allowedMethods: ['CASH'] } },
    { type: 'CUSTOMER_FULL_PAYMENT', amount: 95, currency: 'USD', paymentMethods: { allowedMethods: ['CARD'], cardProvider: { providerType: 'REDIRECT', uti: 'test-uti' } } },
  ] };
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith(process.env.BOKUN_API_BASE)) return nativeFetch(url, init);
    const path = String(url).replace(process.env.BOKUN_API_BASE, '');
    assert.equal(init.headers['X-Bokun-Signature'], createHmac('sha1', 'test-secret').update(init.headers['X-Bokun-Date'] + 'test-access' + init.method + path).digest('base64'));
    if (/^\/cart.json\/[^/]+(?:\/activity)?\?currency=USD$/.test(path)) return Response.json({ totalPrice: 60, activityBookings: [{ id: 1, productConfirmationCode: 'CART-LINE', activity: { id: 1341941, title: 'Test' }, date: Date.parse('2026-11-03T00:00:00Z'), startTime: { hour: 12, minute: 0 }, totalPrice: 60, pricingCategoryBookings: [{ pricingCategory: { title: 'Adults' }, count: 3 }] }] });
    if (/^\/cart.json\/[^/]+\/remove\/CART-LINE\?currency=USD$/.test(path)) return Response.json({ totalPrice: 0, activityBookings: [] });
    if (path === '/activity.json/search') {
      const request = JSON.parse(init.body);
      if (request.pageSize === 24) {
        assert.equal(request.textFilter.text, 'river'); assert.equal(request.text, undefined);
        return Response.json({ items: [], totalHits: 0 });
      }
      catalogueSearches++;
      return Response.json({ items: Array.from({ length: request.page === 1 ? 100 : 1 }, (_, i) => ({ id: request.page === 1 ? i + 1 : 101, title: 'Activity' })), totalHits: 101 });
    }
    if (/^\/activity.json\/\d+$/.test(path)) {
      const id = Number(path.split('/').at(-1));
      return Response.json({ id, title: `Activity ${id}`, duration: { hours: 5 }, location: { city: id === 101 ? 'Livingstone' : 'Victoria Falls' }, categories: [{ title: 'Wildlife' }], nextDefaultPriceMoney: { amount: id, currency: 'USD' } });
    }
    if (path.startsWith('/checkout.json/options/')) return Response.json(options);
    if (path.startsWith('/checkout.json/submit')) {
      submissions++; payload = JSON.parse(init.body);
      if (checkoutFailureStatus) return Response.json({ message: 'private supplier error / guest data' }, { status: checkoutFailureStatus });
      if (payload.checkoutOption === 'CUSTOMER_NO_PAYMENT') return Response.json({ booking: { confirmationCode: 'UNPAID-123', status: 'CONFIRMED', currency: 'USD', totalPaid: 0, totalDue: 95 } });
      return Response.json({ booking: { confirmationCode: 'TEST-123', status: 'RESERVED', currency: 'USD', totalPaid: 0, totalDue: 95 }, redirectRequest: { url: 'https://payment.example.test/pay', method: 'GET', parameters: [] } });
    }
    if (path === '/booking.json/booking/TEST-123') return Response.json({ confirmationCode: 'TEST-123', status: bookingStatus, totalPaid: 95, totalDue: 0, currency: 'USD', customer: { private: true }, activityBookings: [{ productConfirmationCode: 'ACT-123', status: 'CONFIRMED', activity: { title: 'River cruise' } }, { productConfirmationCode: 'CANCELLED-123', status: 'CANCELLED', activity: { title: 'Cancelled activity' } }] });
    if (path === '/booking.json/activity-booking/ACT-123/ticket') { ticketRequests++; return new Response('%PDF-1.4\nLocal fixture voucher', { headers: { 'Content-Type': 'application/pdf' } }); }
    throw new Error(`Unexpected upstream call: ${path}`);
  };
  async function start() {
    const app = express(); app.use(express.json()); registerBokun(app);
    const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
    return server;
  }
  let server = await start();
  const uuid = randomUUID();
  const send = (path, body, method = body ? 'POST' : 'GET') => nativeFetch(`http://127.0.0.1:${server.address().port}/api/bokun${path}`, { method, headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  try {
    assert.equal((await send('/cart/not-a-uuid')).status, 400);
    assert.equal((await send('/products/nope')).status, 400);
    assert.equal((await send('/products/1/availability?start=2026-10-01&end=2027-10-01')).status, 400);
    assert.equal((await send('/booking.json/secret')).status, 404);
    const cartView = await (await send(`/cart/${uuid}`)).json();
    assert.equal(cartView.activityBookings[0].date, '2026-11-03'); assert.equal(cartView.activityBookings[0].startTime, '12:00'); assert.equal(cartView.activityBookings[0].guestCount, 3);
    const addedView = await (await send(`/cart/${uuid}/items`, { activityId: 1341941, passengers: [{ pricingCategoryId: 1 }] })).json();
    assert.equal(addedView.activityBookings[0].date, '2026-11-03');
    const removedView = await (await send(`/cart/${uuid}/items/CART-LINE`, undefined, 'DELETE')).json(); assert.equal(removedView.size, 0);
    await send('/products?text=river');
    const catalogue = await (await send('/catalogue?destination=Livingstone&category=Wildlife&duration=half-day&maxPrice=150&priceCurrency=USD')).json();
    assert.equal(catalogue.totalHits, 1); assert.equal(catalogue.items[0].id, 101);
    assert.equal(catalogueSearches, 2, 'catalogue-wide filtering must include the second supplier page');
    await send('/catalogue?sort=title'); assert.equal(catalogueSearches, 2, 'metadata should be cached across filter changes');
    const available = await (await send(`/cart/${uuid}/checkout`)).json();
    assert.deepEqual(available.options.map(o => o.type), ['CUSTOMER_FULL_PAYMENT']);
    const redirectOption = options.options.pop();
    options.options.push({ ...redirectOption, paymentMethods: { allowedMethods: ['CARD'], cardProvider: { providerType: 'TOKEN', title: 'Channel token provider' } } });
    const tokenCheckout = await (await send(`/cart/${uuid}/checkout`)).json();
    assert.equal(tokenCheckout.options.length, 0);
    assert.match(tokenCheckout.checkoutNotice, /Channel token provider.*payment-form integration/);
    assert.equal((await send(`/cart/${uuid}/checkout`, { checkoutOption: 'CUSTOMER_FULL_PAYMENT' })).status, 400);
    assert.equal(submissions, 0, 'unsupported provider types must not submit a booking');
    options.options.pop();
    const noCardCheckout = await (await send(`/cart/${uuid}/checkout`)).json();
    assert.match(noCardCheckout.checkoutNotice, /API key.*booking channel/);
    options.options.push(redirectOption);
    assert.equal((await send(`/cart/${uuid}/checkout`, { checkoutOption: 'AGENT_RESELLER' })).status, 400);
    const answers = { mainContactDetails: [{ questionId: 'email', values: ['guest@example.test'] }] };
    const result = await (await send(`/cart/${uuid}/checkout`, { checkoutOption: 'CUSTOMER_FULL_PAYMENT', bookingAnswers: answers })).json();
    assert.equal(result.booking.confirmationCode, 'TEST-123');
    assert.equal(payload.uti, 'test-uti'); assert.equal(payload.source, 'SHOPPING_CART');
    assert.deepEqual(payload.shoppingCart.bookingAnswers, answers);
    assert.equal(payload.paymentMethod, 'CARD'); assert.equal(payload.successUrl, 'http://localhost:5173/checkout/return?status=success');
    await send(`/cart/${uuid}/checkout`, { checkoutOption: 'CUSTOMER_FULL_PAYMENT' });
    assert.equal(submissions, 1);
    await new Promise(resolve => server.close(resolve)); server = await start();
    await send(`/cart/${uuid}/checkout`, { checkoutOption: 'CUSTOMER_FULL_PAYMENT' });
    assert.equal(submissions, 1, 'restarting must not repeat a payment submission');
    const verified = await (await send(`/cart/${uuid}/result`)).json();
    assert.equal(verified.verified, true); assert.equal(verified.booking.status, 'CONFIRMED');
    assert.equal(verified.booking.customer, undefined);
    const documents = await (await send(`/cart/${uuid}/documents`)).json();
    assert.deepEqual(documents.documents, [{ id: 'ACT-123', title: 'River cruise' }]);
    const pdf = await send(`/cart/${uuid}/documents/ACT-123`);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.match(pdf.headers.get('content-disposition'), /attachment/);
    assert.ok((await pdf.text()).startsWith('%PDF-'));
    assert.equal((await send(`/cart/${uuid}/documents/OTHER-BOOKING`)).status, 404);
    assert.equal((await send(`/cart/${uuid}/documents/CANCELLED-123`)).status, 404);
    assert.equal((await send(`/cart/${randomUUID()}/documents/ACT-123`)).status, 404);
    bookingStatus = 'CANCELLED';
    assert.equal((await send(`/cart/${uuid}/documents/ACT-123`)).status, 409);
    assert.equal(ticketRequests, 1, 'unauthorized or cancelled vouchers must never be fetched from the supplier');
    assert.equal((await send(`/cart/${uuid}/items`, { activityId: 1, passengers: [{ pricingCategoryId: 1 }] })).status, 409);
    options.options.splice(0, options.options.length, { type: 'CUSTOMER_NO_PAYMENT', label: 'Pay later', amount: 95, currency: 'USD' });
    const unpaidId = randomUUID();
    assert.equal((await send(`/cart/${unpaidId}/checkout`, { checkoutOption: 'CUSTOMER_NO_PAYMENT' })).status, 400, 'pay later requires website opt-in');
    process.env.BOKUN_ALLOW_PAY_LATER = 'true';
    const unpaidOptions = await (await send(`/cart/${unpaidId}/checkout`)).json();
    assert.equal(unpaidOptions.options[0].type, 'CUSTOMER_NO_PAYMENT');
    assert.deepEqual(unpaidOptions.options[0].paymentMethods, {}, 'live no-payment shape is safe for the frontend');
    const unpaid = await (await send(`/cart/${unpaidId}/checkout`, { checkoutOption: 'CUSTOMER_NO_PAYMENT', bookingAnswers: answers, amount: 95, paymentMethod: 'CASH' })).json();
    assert.equal(unpaid.booking.status, 'CONFIRMED'); assert.equal(unpaid.booking.totalPaid, 0); assert.equal(unpaid.booking.totalDue, 95);
    assert.equal(unpaid.redirectRequest, undefined);
    assert.equal(payload.paymentMethod, 'CASH', 'the offline method accompanies the no-payment option');
    assert.equal(payload.amount, undefined); assert.equal(payload.uti, undefined);
    assert.equal(payload.successUrl, undefined); assert.equal(payload.cardPaymentProviderAnswers, undefined);
    const rejectedId = randomUUID();
    checkoutFailureStatus = 400;
    const rejected = await send(`/cart/${rejectedId}/checkout`, { checkoutOption: 'CUSTOMER_NO_PAYMENT', bookingAnswers: answers });
    assert.equal(rejected.status, 400);
    assert.doesNotMatch(JSON.stringify(await rejected.json()), /private supplier/);
    assert.equal(existsSync(join(directory, `${rejectedId}.json`)), false, 'an explicit rejection must release the durable lock');
    checkoutFailureStatus = undefined;
    assert.equal((await send(`/cart/${rejectedId}/checkout`, { checkoutOption: 'CUSTOMER_NO_PAYMENT', bookingAnswers: answers })).status, 200, 'corrected details can be submitted');
    const uncertainId = randomUUID(); checkoutFailureStatus = 503;
    assert.equal((await send(`/cart/${uncertainId}/checkout`, { checkoutOption: 'CUSTOMER_NO_PAYMENT', bookingAnswers: answers })).status, 409);
    const countBeforeRetry = submissions;
    checkoutFailureStatus = undefined;
    await new Promise(resolve => server.close(resolve)); server = await start();
    assert.equal((await send(`/cart/${uncertainId}/checkout`, { checkoutOption: 'CUSTOMER_NO_PAYMENT', bookingAnswers: answers })).status, 409);
    assert.equal(submissions, countBeforeRetry, 'uncertain submissions remain protected across restart');
    options.options.splice(0, options.options.length, { type: 'CUSTOMER_PARTIAL_PAYMENT', partialPayment: true, minPartialAmount: 30, amount: 95, currency: 'USD', paymentMethods: { allowedMethods: ['CARD'], cardProvider: { providerType: 'REDIRECT', uti: 'deposit-uti' } } });
    const depositId = randomUUID();
    assert.equal((await (await send(`/cart/${depositId}/checkout`)).json()).options[0].minPartialAmount, 30);
    await send(`/cart/${depositId}/checkout`, { checkoutOption: 'CUSTOMER_PARTIAL_PAYMENT', bookingAnswers: answers, amount: 0.01 });
    assert.equal(payload.amount, 30, 'deposit must use the supplier amount, never a client amount');
    assert.equal(payload.paymentMethod, 'CARD'); assert.equal(payload.uti, 'deposit-uti');
  } finally {
    await new Promise(resolve => server.close(resolve)); globalThis.fetch = nativeFetch;
    for (const key of Object.keys(process.env)) if (!(key in oldEnv)) delete process.env[key];
    Object.assign(process.env, oldEnv); rmSync(directory, { recursive: true, force: true });
  }
});

test('Bókun embed uses the booking channel and product list and never returns API credentials', async () => {
  const channel = '36b9ea44-6f32-4951-a211-a2228caf9674';
  const previous = { ...process.env };
  Object.assign(process.env, {
    BOKUN_ACCESS_KEY: 'secret-access-should-not-leak', BOKUN_SECRET_KEY: 'secret-key-should-not-leak', SMTP_PASSWORD: 'smtp-secret-should-not-leak',
    BOKUN_BOOKING_CHANNEL_UUID: channel, BOKUN_BOOKING_UUID: 'not-used-when-channel-is-set', BOKUN_PRODUCT_LIST_IDS: '115592,22', VITE_BOKUN_WIDGET_URL: '',
  });
  const app = express(); app.use(express.json()); registerBokun(app);
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  try {
    const direct = bokunEmbedConfig();
    assert.equal(direct.loaderUrl, `https://widgets.bokun.io/assets/javascripts/apps/build/BokunWidgetsLoader.js?bookingChannelUUID=${channel}`);
    assert.equal(direct.widgetUrl, `https://widgets.bokun.io/online-sales/${channel}/product-list/115592`);
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/bokun/embed`);
    const body = await response.json();
    const serialized = JSON.stringify(body);
    assert.equal(response.status, 200);
    assert.deepEqual(body, { enabled: true, loaderUrl: direct.loaderUrl, widgetUrl: direct.widgetUrl });
    assert.equal(serialized.includes('secret-access-should-not-leak'), false);
    assert.equal(serialized.includes('secret-key-should-not-leak'), false);
    assert.equal(serialized.includes('smtp-secret-should-not-leak'), false);
  } finally {
    await new Promise(resolve => server.close(resolve));
    for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key];
    Object.assign(process.env, previous);
  }
});

test('blank widget URL uses the product list, the booking UUID alias works, and unsafe widget URLs stay disabled', () => {
  const channel = '36b9ea44-6f32-4951-a211-a2228caf9674';
  assert.equal(bokunEmbedConfig({ BOKUN_BOOKING_UUID: channel, BOKUN_PRODUCT_LIST_IDS: '115592' }).widgetUrl, `https://widgets.bokun.io/online-sales/${channel}/product-list/115592`);
  assert.equal(bokunEmbedConfig({ BOKUN_BOOKING_CHANNEL_UUID: channel, VITE_BOKUN_WIDGET_URL: 'https://widgets.bokun.io/online-sales/channel/experience/1' }).widgetUrl, 'https://widgets.bokun.io/online-sales/channel/experience/1');
  assert.equal(bokunEmbedConfig({ BOKUN_BOOKING_CHANNEL_UUID: channel, BOKUN_PRODUCT_LIST_IDS: '115592', VITE_BOKUN_WIDGET_URL: 'https://evil.example/widget' }).enabled, false);
  assert.equal(bokunEmbedConfig({ BOKUN_BOOKING_CHANNEL_UUID: 'not-a-uuid', BOKUN_PRODUCT_LIST_IDS: '115592' }).enabled, false);
  assert.equal(bokunEmbedConfig({}).enabled, false);
});
