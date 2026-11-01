import { catalogueProduct } from './bokun-catalogue.js';

// Bókun product lists contain wrappers such as { productCategory, activity }.
// Keep activity data intact for the custom pages and ignore other product types.
export async function readProductLists(api, configuredIds, currency = 'USD', language = 'EN') {
  const roots = String(configuredIds || '').split(',').map(value => value.trim()).filter(Boolean);
  if (!roots.length || roots.some(id => !/^\d+$/.test(id))) {
    throw Object.assign(new Error('Set BOKUN_PRODUCT_LIST_IDS to your new Bókun account’s product-list ID(s).'), { status: 503 });
  }
  const pending = [...new Set(roots)], visited = new Set(), products = new Map();
  while (pending.length) {
    const id = pending.shift();
    if (visited.has(id)) continue;
    if (visited.size >= 100) throw new Error('The configured product lists contain too many child lists. Please contact us.');
    visited.add(id);
    const response = await api('GET', `/product-list.json/${id}?currency=${encodeURIComponent(currency)}&lang=${encodeURIComponent(language)}`);
    const items = Array.isArray(response) ? response : response.items || response.products;
    if (!Array.isArray(items)) throw new Error('Bókun returned an unexpected product-list response. Please contact us.');
    for (const wrapper of items) {
      if (wrapper.productCategory && wrapper.productCategory !== 'ACTIVITIES') continue;
      if (wrapper.accommodation || wrapper.vehicle) continue;
      const activity = wrapper.activity || wrapper.product || wrapper;
      const activityId = Number(activity.id ?? activity.productId);
      if (!Number.isSafeInteger(activityId) || activityId <= 0 || typeof activity.title !== 'string') continue;
      const normalized = catalogueProduct({ ...activity, id: activityId });
      products.set(activityId, { ...products.get(activityId), ...normalized });
    }
    const childIds = (response.children || []).map(child => String(child.id || ''))
      .filter(childId => /^\d+$/.test(childId) && !visited.has(childId));
    pending.unshift(...childIds);
  }
  return [...products.values()];
}
