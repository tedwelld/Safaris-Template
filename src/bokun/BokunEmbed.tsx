import { useEffect, useRef, useState } from 'react';
import { bokun } from './api';

interface EmbedConfig { enabled?: boolean; loaderUrl?: string; widgetUrl?: string }

function bokunAsset(value: string | undefined, kind: 'loader' | 'widget') {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'widgets.bokun.io') return '';
    if (kind === 'loader') {
      if (!url.pathname.endsWith('/BokunWidgetsLoader.js')) return '';
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(url.searchParams.get('bookingChannelUUID') || '')) return '';
    } else if (!url.pathname.startsWith('/online-sales/')) return '';
    return url.href;
  } catch {
    return '';
  }
}

function pair(loader: string | undefined, widget: string | undefined) {
  const loaderUrl = bokunAsset(loader, 'loader');
  const widgetUrl = bokunAsset(widget, 'widget');
  return loaderUrl && widgetUrl ? { loaderUrl, widgetUrl } : null;
}

export function BokunEmbed() {
  const host = useRef<HTMLDivElement>(null);
  const [embed, setEmbed] = useState<{ loaderUrl: string; widgetUrl: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const fallback = pair(__BOKUN_EMBED_LOADER_URL__, __BOKUN_EMBED_WIDGET_URL__);
    bokun<EmbedConfig>('/embed', undefined, 'GET', controller.signal)
      .then(data => { if (active) setEmbed((data.enabled ? pair(data.loaderUrl, data.widgetUrl) : null) || fallback); })
      .catch(() => { if (active) setEmbed(fallback); });
    return () => { active = false; controller.abort(); };
  }, []);

  useEffect(() => {
    const node = host.current;
    if (!node || !embed) return;
    const widget = document.createElement('div');
    widget.className = 'bokunWidget';
    widget.dataset.src = embed.widgetUrl;
    node.replaceChildren(widget);
    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.async = true;
    script.src = embed.loaderUrl;
    document.body.appendChild(script);
    return () => { script.remove(); node.replaceChildren(); };
  }, [embed]);

  if (!embed) return null;
  return <div ref={host} className="bokun-embed" />;
}
