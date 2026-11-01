import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { money, type Cart } from './api';

export function OrderSummary({ cart, amount, currency, children }: { cart: Cart; amount?: number | null; currency?: string; children?: ReactNode }) {
  const guests = cart.activityBookings.every(item => item.guestCount !== null) ? cart.activityBookings.reduce((sum, item) => sum + (item.guestCount || 0), 0) : null;
  const total = amount === undefined ? cart.totalPrice : amount;
  const totalCurrency = currency || cart.currency;
  return <aside className="bk-summary bk-order-summary"><span className="eyebrow">YOUR DOVE JOURNEY</span><h2>Booking summary</h2>
    <p>{cart.activityBookings.length} {cart.activityBookings.length === 1 ? 'experience' : 'experiences'}{guests !== null && ` · ${guests} ${guests === 1 ? 'traveller' : 'travellers'}`}</p>
    <div className="bk-summary-items">{cart.activityBookings.map(item => <div key={item.id}><strong>{item.activity.title}</strong><span>{item.date || 'Flexible pass'}{item.startTime && ` · ${item.startTime}`}</span>{item.totalPrice !== null && <span>{money(item.totalPrice, cart.currency)} {cart.currency}</span>}</div>)}</div>
    <div className="bk-price"><span>{amount === undefined ? 'Cart total' : 'Booking total'}</span><strong>{total !== null ? money(total, totalCurrency) : 'Calculated at checkout'}<small>{totalCurrency}</small></strong></div>
    {children}
    <p className="bk-small">Final pricing and availability are checked by Bókun when you book.</p><Link className="text-link" to="/contact">Need help? Talk to our team.</Link>
  </aside>;
}
