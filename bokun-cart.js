const text = value => typeof value === 'string' ? value : '';
const amount = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;

export function calendarDate(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:$|T|\s)/.test(value)) return Number.isFinite(Date.parse(value)) ? value.slice(0, 10) : null;
  const numeric = typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)) ? Number(value) : NaN;
  if (!Number.isFinite(numeric)) return null;
  const date = new Date(numeric < 1e12 ? numeric * 1000 : numeric);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : null;
}

export function departureTime(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return null;
  if (typeof value.time === 'string') return value.time;
  const hour = value.hour ?? value.hours, minute = value.minute ?? value.minutes;
  if (Number.isInteger(hour) && hour >= 0 && hour <= 23 && Number.isInteger(minute) && minute >= 0 && minute <= 59) return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return null;
}

export function normalizeCart(cart, currency = 'USD') {
  if (!cart || typeof cart !== 'object' || Array.isArray(cart)) throw new Error('Bókun returned an unreadable cart. Please try again.');
  const bookings = Array.isArray(cart.activityBookings) ? cart.activityBookings : [];
  const activityBookings = bookings.filter(item => item && typeof item === 'object').map((item, index) => {
    const product = item.activity || item.product || {};
    const id = Number(product.id);
    const categories = new Map();
    const guests = Array.isArray(item.pricingCategoryBookings) ? item.pricingCategoryBookings : [];
    for (const guest of guests) {
      if (!guest || typeof guest !== 'object') continue;
      const title = text(guest.pricingCategory?.title) || text(guest.bookedTitle) || 'Guest';
      const count = amount(guest.quantity ?? guest.count) ?? 1;
      if (count > 0) categories.set(title, (categories.get(title) || 0) + count);
    }
    return {
      id: String(item.id ?? item.productConfirmationCode ?? index),
      activity: { id: Number.isSafeInteger(id) && id > 0 ? id : null, title: text(product.title) || text(item.title) || 'Your activity', keyPhoto: { originalUrl: text(product.keyPhoto?.originalUrl) } },
      date: calendarDate(item.date), startTime: departureTime(item.startTime),
      totalPrice: amount(item.totalPrice), productConfirmationCode: text(item.productConfirmationCode) || text(item.confirmationCode),
      guestCount: guests.length ? [...categories.values()].reduce((sum, count) => sum + count, 0) : amount(item.totalParticipants),
      guestCategories: [...categories].map(([title, count]) => ({ title, count })),
    };
  });
  return { sessionId: text(cart.sessionId), currency: /^[A-Z]{3}$/.test(cart.currency || '') ? cart.currency : currency,
    size: activityBookings.length, totalPrice: amount(cart.totalPrice), activityBookings,
  };
}
