import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { bokun, cartId, money, type Booking, type Cart, type Checkout, type CheckoutResult } from '../bokun/api';
import { answerTree, answers, type Values } from '../bokun/Questions';
import { BookingError } from '../bokun/Shared';
import { BookingDocuments } from '../bokun/BookingDocuments';
import { CheckoutFlow } from '../bokun/CheckoutFlow';

function redirectPayment(request: NonNullable<CheckoutResult['redirectRequest']>) {
  const url = new URL(request.url);
  if (url.protocol !== 'https:') throw new Error('The payment provider returned an invalid payment address. Please contact us.');
  if (!['GET', 'POST'].includes(request.method.toUpperCase())) throw new Error('Unsupported payment redirect. Please contact us.');
  const form = document.createElement('form');
  form.method = request.method; form.action = url.href;
  for (const p of request.parameters || []) { const input = document.createElement('input'); input.type = 'hidden'; input.name = p.name; input.value = p.value; form.appendChild(input); }
  document.body.appendChild(form); form.submit();
}
export function CheckoutPage() {
  const [checkoutId] = useState(cartId);
  const navigate = useNavigate();
  const [data, setData] = useState<Checkout>();
  const [cart, setCart] = useState<Cart>();
  const [selected, setSelected] = useState('');
  const [values, setValues] = useState<Values>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const option = data?.options.find(o => o.type === selected);
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      const selection = await bokun<Cart>(`/cart/${checkoutId}`, undefined, 'GET', controller.signal);
      if (controller.signal.aborted) return;
      setCart(selection);
      if (!selection.activityBookings.length) return;
      const checkout = await bokun<Checkout>(`/cart/${checkoutId}/checkout`, undefined, 'GET', controller.signal);
      if (controller.signal.aborted) return;
      setData({ ...checkout, options: checkout.options || [], questions: checkout.questions || {} }); setSelected(checkout.options?.[0]?.type || '');
    })().catch(e => { if (!controller.signal.aborted) setError(e.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry, checkoutId]);
  function change(key: string, value: string[]) { setValues(v => ({ ...v, [key]: value })); }
  async function submit() {
    if (!data || !option || busy) return;
    setBusy(true); setError('');
    try {
      sessionStorage.setItem('dove-bokun-last-checkout', checkoutId);
      const response = await bokun<CheckoutResult>(`/cart/${checkoutId}/checkout`, { checkoutOption: option.type, bookingAnswers: answerTree(data.questions || {}, values), checkoutOptionAnswers: answers(option.questions, `option.${option.type}`, values), cardPaymentProviderAnswers: answers(option.paymentMethods.cardProvider?.questions, `provider.${option.type}`, values) });
      if (response.dccQuote) throw new Error('Your provider offered a currency conversion. Please contact our team to complete payment.');
      if (response.redirectRequest) redirectPayment(response.redirectRequest);
      else if (response.booking) navigate('/checkout/return', { replace: true });
      else throw new Error('The booking result could not be verified. Please contact us before trying again.');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <div className="route-page bk-page"><section className="section-wrap bk-flow-heading"><span className="eyebrow">THE DETAILS THAT MAKE IT YOURS</span><h1>Complete your booking.</h1><p>Traveller details, payment choice, and a final review of your journey.</p></section><section className="section-wrap bk-flow-body">
    {error && <BookingError message={error} retry={!busy ? () => { setError(''); setLoading(true); setRetry(value => value + 1); } : undefined} />}
    {loading ? <p className="bk-message" role="status">Retrieving your cart and booking options…</p> : cart && !cart.activityBookings.length ? <div className="bk-message"><h2>Your cart is empty.</h2><p>Choose an activity before continuing to checkout.</p><Link className="primary-btn" to="/activities">Explore activities</Link></div> : data && !data.options.length ? <div className="bk-message"><h2>Let’s finish this together.</h2><p>{data.checkoutNotice || 'No supported online payment option is currently available for this selection. Your cart is saved; our team can help complete the booking.'}</p><div className="bk-actions"><Link className="secondary-btn" to="/cart">Back to cart</Link><Link className="primary-btn" to="/contact">Contact our team</Link></div></div> : data && cart && <CheckoutFlow cart={cart} checkout={data} selected={selected} select={setSelected} values={values} change={change} busy={busy} submit={submit} />}
  </section></div>;
}
function BookingOutcome({ booking, checkoutId, refresh }: { booking: Booking; checkoutId: string; refresh: () => void }) {
  const confirmed = booking.status === 'CONFIRMED';
  return <section className="section-wrap bk-message"><span className="eyebrow">YOUR DOVE JOURNEY</span><i className={`pi ${confirmed ? 'pi-check-circle' : 'pi-clock'}`} aria-hidden="true" /><h1>{confirmed ? 'Your adventure awaits.' : 'Your booking update.'}</h1><p>{confirmed ? 'Your booking has been confirmed by Bókun.' : `Booking status: ${booking.status.toLowerCase().replaceAll('_', ' ')}. Our team can help with the next steps.`}</p><p>Reference: <strong>{booking.confirmationCode}</strong></p><p>Paid: {money(booking.totalPaid || 0, booking.currency)} · Balance: {money(booking.totalDue || 0, booking.currency)}</p>{confirmed && <BookingDocuments checkoutId={checkoutId} />}{!confirmed && <button className="secondary-btn" onClick={refresh}>Check booking status</button>}<div className="bk-actions"><Link className="primary-btn" to="/activities">Explore more experiences</Link><Link className="secondary-btn" to="/contact">Contact us</Link></div></section>;
}
export function CheckoutReturnPage() {
  const [params] = useSearchParams();
  const [result, setResult] = useState<{ verified: boolean; booking?: Booking }>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [checkoutId] = useState(() => sessionStorage.getItem('dove-bokun-last-checkout') || cartId());
  useEffect(() => {
    const controller = new AbortController();
    bokun<{ verified: boolean; booking?: Booking }>(`/cart/${checkoutId}/result`, undefined, 'GET', controller.signal).then(data => {
      if (controller.signal.aborted) return;
      setResult(data);
      if (data.verified && ['CONFIRMED', 'REQUESTED'].includes(data.booking?.status || '')) {
        if (localStorage.getItem('dove-bokun-cart') === checkoutId) localStorage.removeItem('dove-bokun-cart');
        window.dispatchEvent(new Event('bokun-cart-updated'));
      }
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [retry, checkoutId]);
  useEffect(() => {
    if (result?.booking?.status !== 'RESERVED' || retry >= 12) return;
    const timer = window.setTimeout(() => setRetry(value => value + 1), 5000);
    return () => window.clearTimeout(timer);
  }, [result, retry]);
  if (result?.verified && result.booking) return <BookingOutcome booking={result.booking} checkoutId={checkoutId} refresh={() => setRetry(value => value + 1)} />;
  return <section className="section-wrap bk-message">{error ? <BookingError message={error} /> : !result ? <p role="status">Checking your booking with Bókun…</p> : <><h1>{params.get('status') === 'cancelled' ? 'Payment cancelled.' : params.get('status') === 'error' ? 'Payment needs attention.' : 'We’re checking your booking.'}</h1><p>We have not yet verified a confirmed booking. Please check again or contact our team before starting another payment.</p></>}<div className="bk-actions"><button className="secondary-btn" onClick={() => { setError(''); setResult(undefined); setRetry(retry + 1); }}>Check booking status</button><Link className="primary-btn" to="/contact">Contact our team</Link></div></section>;
}
