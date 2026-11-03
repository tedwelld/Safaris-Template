const channelPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function officialWidgetUrl(value) {
  let url;
  try { url = new URL(value); } catch { return ''; }
  if (url.protocol !== 'https:' || url.hostname !== 'widgets.bokun.io' || !url.pathname.startsWith('/online-sales/')) return '';
  return url.href;
}

function officialLoaderUrl(value) {
  let url;
  try { url = new URL(String(value || '')); } catch { return ''; }
  if (url.protocol !== 'https:' || url.hostname !== 'widgets.bokun.io' || !url.pathname.endsWith('/BokunWidgetsLoader.js')) return '';
  if (!channelPattern.test(url.searchParams.get('bookingChannelUUID') || '')) return '';
  return url.href;
}

// Public widget embed derived from server configuration. API keys are never read or returned.
export function bokunEmbedConfig(env = process.env) {
  const channel = String(env.BOKUN_BOOKING_CHANNEL_UUID || env.BOKUN_BOOKING_UUID || '').trim();
  const listId = String(env.BOKUN_PRODUCT_LIST_IDS || env.BOKUN_PRODUCT_LIST_ID || '')
    .split(',').map(part => part.trim()).find(part => /^\d+$/.test(part)) || '';
  const override = String(env.VITE_BOKUN_WIDGET_URL || '').trim();
  const validChannel = channelPattern.test(channel);
  const loaderFromEnv = officialLoaderUrl(env.VITE_BOKUN_LOADER_URL);
  const loaderUrl = validChannel
    ? `https://widgets.bokun.io/assets/javascripts/apps/build/BokunWidgetsLoader.js?bookingChannelUUID=${encodeURIComponent(channel)}`
    : loaderFromEnv;
  const widgetUrl = override ? officialWidgetUrl(override) : (validChannel && listId
    ? `https://widgets.bokun.io/online-sales/${encodeURIComponent(channel)}/product-list/${encodeURIComponent(listId)}`
    : '');
  const enabled = Boolean(loaderUrl && widgetUrl);
  return { enabled, loaderUrl: enabled ? loaderUrl : '', widgetUrl: enabled ? widgetUrl : '' };
}
