const loaderUrl = officialBokunUrl(import.meta.env.VITE_BOKUN_LOADER_URL || __BOKUN_EMBED_LOADER_URL__, 'loader');
const widgetUrl = officialBokunUrl(import.meta.env.VITE_BOKUN_WIDGET_URL || __BOKUN_EMBED_WIDGET_URL__, 'widget');

function officialBokunUrl(value: string | undefined, kind: 'loader' | 'widget') {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'widgets.bokun.io') return '';
    if (kind === 'loader') {
      if (!url.pathname.endsWith('/BokunWidgetsLoader.js')) return '';
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(url.searchParams.get('bookingChannelUUID') || '')) return '';
    } else if (!url.pathname.includes('/product-list/')) return '';
    return url.href;
  } catch {
    return '';
  }
}

export function BokunEmbed() {
  if (!loaderUrl || !widgetUrl) return null;
  return (
    <>
      <script type="text/javascript" src={loaderUrl} async />
      <div className="bokunWidget" data-src={widgetUrl} />
      <noscript>Please enable JavaScript in your browser to book.</noscript>
    </>
  );
}
