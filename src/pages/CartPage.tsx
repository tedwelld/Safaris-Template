import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bokun, cartId, money, type Cart } from '../bokun/api';
import { BookingError, BookingSteps } from '../bokun/Shared';
import { OrderSummary } from '../bokun/OrderSummary';
export function CartPage() {
  const [cart, setCart] = useState<Cart>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    bokun<Cart>(`/cart/${cartId()}`, undefined, 'GET', controller.signal).then(setCart).catch(e => { if (!controller.signal.aborted) setError(e.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry]);
  async function remove(code: string) {
    setRemoving(code); setError('');
    try { setCart(await bokun<Cart>(`/cart/${cartId()}/items/${encodeURIComponent(code)}`, undefined, 'DELETE')); window.dispatchEvent(new Event('bokun-cart-updated')); }
    catch (e) { setError((e as Error).message); } finally { setRemoving(''); }
  }
  return <div className="route-page bk-page"><section className="bk-flow-heading section-wrap"><span className="eyebrow">YOUR DOVE JOURNEY</span><h1>Your shopping cart.</h1><p>Review your activities, dates and travellers before continuing.</p></section>
    <section className="section-wrap bk-flow-body"><BookingSteps step={1} />
      {error && <BookingError message={error} retry={() => { setLoading(true); setError(''); setRetry(value => value + 1); }} />}
      {loading ? <p role="status">Retrieving your selection…</p> : cart?.activityBookings?.length ? <div className="bk-cart-layout"><div>
        {cart.activityBookings.map(item => <article className="bk-cart-item" key={item.id}>
          <img src={item.activity.keyPhoto?.originalUrl || '/images/safari.jpg'} alt="" />
          <div><span className="eyebrow">YOUR EXPERIENCE</span><h2>{item.activity.id ? <Link to={`/product/${item.activity.id}`}>{item.activity.title}</Link> : item.activity.title}</h2>
            <p><i className="pi pi-calendar" aria-hidden="true" /> {item.date || 'Flexible pass'}{item.startTime && ` · ${item.startTime}`}</p>
            {item.guestCategories.length ? <p>{item.guestCategories.map(category => `${category.count} × ${category.title}`).join(' · ')}</p> : item.guestCount !== null && <p>{item.guestCount} {item.guestCount === 1 ? 'traveller' : 'travellers'}</p>}
            <button className="text-link" disabled={Boolean(removing) || !item.productConfirmationCode} onClick={() => remove(item.productConfirmationCode)}>{removing === item.productConfirmationCode ? 'Removing…' : 'Remove activity'}</button>
          </div><strong>{item.totalPrice !== null ? money(item.totalPrice, cart.currency) : 'At checkout'}<small>{cart.currency}</small></strong>
        </article>)}
        <Link className="secondary-btn" to="/activities"><i className="pi pi-plus" aria-hidden="true" /> Continue browsing</Link>
      </div><OrderSummary cart={cart}><Link className="primary-btn" to="/checkout">Continue booking <i className="pi pi-arrow-right" aria-hidden="true" /></Link><p className="bk-small">Your cart does not reserve a place until the booking is processed.</p></OrderSummary></div> : !error && <div className="bk-message"><i className="pi pi-compass" aria-hidden="true" /><h2>Your cart is waiting for an adventure.</h2><p>Choose an activity and departure to begin.</p><Link className="primary-btn" to="/activities">Explore activities</Link></div>}
    </section></div>;
}

