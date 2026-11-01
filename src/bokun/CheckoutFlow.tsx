import { useState } from 'react';
import { Link } from 'react-router-dom';
import { money, type Cart, type Checkout } from './api';
import { Questions, QuestionTree, QuestionReview, type Values } from './Questions';
import { OrderSummary } from './OrderSummary';

export function CheckoutFlow({ cart, checkout, selected, select, values, change, busy, submit }: {
  cart: Cart; checkout: Checkout; selected: string; select: (value: string) => void;
  values: Values; change: (key: string, value: string[]) => void; busy: boolean; submit: () => Promise<void>;
}) {
  const [step, setStep] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const option = checkout.options.find(item => item.type === selected);
  if (!option) return null;
  const stages = ['Traveller details', 'Payment method', 'Review & confirm'];
  const payable = option.partialPayment ? option.minPartialAmount || 0 : option.amount;
  const update = (key: string, value: string[]) => { setAccepted(false); change(key, value); };
  return <>
    <ol className="bk-checkout-progress" aria-label="Checkout progress">{stages.map((title, index) => <li key={title} aria-current={step === index ? 'step' : undefined}><span>{index < step ? <i className="pi pi-check" aria-hidden="true" /> : index + 1}</span><strong>{title}</strong></li>)}</ol>
    <div className="bk-checkout-layout"><form className="bk-checkout-main" onSubmit={event => { event.preventDefault(); if (step < 2) setStep(value => value + 1); else void submit(); }}>
      <fieldset disabled={busy}><legend>{stages[step]}</legend>
        {step === 0 && <><p>Enter the contact and traveller information requested by your experience provider. Fields marked * are required.</p><QuestionTree group={checkout.questions || {}} values={values} change={update} /></>}
        {step === 1 && <><p>Choose from the payment options available for your booking.</p><div className="bk-payment-methods">{checkout.options.map(item => <label className={`bk-payment-option ${selected === item.type ? 'selected' : ''}`} key={item.type}>
          <input type="radio" name="checkout-payment-method" value={item.type} checked={selected === item.type} onChange={() => { select(item.type); setAccepted(false); }} required />
          <span><strong>{item.label || (item.type === 'CUSTOMER_NO_PAYMENT' ? 'Pay later' : item.partialPayment ? 'Pay a deposit' : 'Pay in full')}</strong><span>{item.type === 'CUSTOMER_NO_PAYMENT' ? 'No online payment at this step' : `${money(item.partialPayment ? item.minPartialAmount || 0 : item.amount, item.currency)} ${item.currency} payable now`}</span>
          <small>{item.type === 'CUSTOMER_NO_PAYMENT' ? 'Payment remains due under the supplier’s terms.' : item.partialPayment ? 'The remaining balance is due under the supplier’s terms.' : 'Continue to the configured secure payment provider.'}</small></span>
        </label>)}</div><Questions questions={option.questions} path={`option.${option.type}`} values={values} change={update} /><Questions questions={option.paymentMethods.cardProvider?.questions} path={`provider.${option.type}`} values={values} change={update} /></>}
        {step === 2 && <><p>Review your traveller details and the booking summary before confirming.</p><QuestionReview group={checkout.questions || {}} values={values} />
          <div className="bk-payment-review"><h3>Your payment choice</h3><p><strong>{option.label || (option.type === 'CUSTOMER_NO_PAYMENT' ? 'Pay later' : 'Secure online payment')}</strong></p>
            <p>{option.type === 'CUSTOMER_NO_PAYMENT' ? 'Your booking will remain unpaid until you pay under the supplier’s terms.' : `${money(payable, option.currency)} ${option.currency} payable now through ${option.paymentMethods.cardProvider?.title || 'the payment provider'}.`}</p>
            {option.partialPayment && <p>Remaining balance: <strong>{money(Math.max(0, option.amount - payable), option.currency)} {option.currency}</strong>. Review the supplier’s terms for when this is due.</p>}
          </div><label className="bk-consent"><input type="checkbox" required checked={accepted} onChange={event => setAccepted(event.target.checked)} /><span>I have reviewed the activities, dates, traveller details, <Link to="/terms" target="_blank">booking terms</Link> and cancellation policies.</span></label></>}
      </fieldset>
      <div className="bk-checkout-navigation">{step > 0 ? <button className="secondary-btn" type="button" disabled={busy} onClick={() => setStep(value => value - 1)}>← Back</button> : <Link className="secondary-btn" to="/cart">← Back to cart</Link>}
        <button className="primary-btn" disabled={busy || (step === 2 && !accepted)}>{busy ? 'Processing…' : step === 0 ? 'Continue to payment' : step === 1 ? 'Review booking' : option.type === 'CUSTOMER_NO_PAYMENT' ? 'Confirm booking · pay later' : 'Continue to secure payment'} <i className={`pi ${step === 2 ? 'pi-lock' : 'pi-arrow-right'}`} aria-hidden="true" /></button>
      </div><p className="bk-small">Your booking is processed only after the final confirmation step. Please keep this page open while it is processing.</p>
    </form><OrderSummary cart={cart} amount={option.amount} currency={option.currency}><div className="bk-summary-payment"><span>{option.type === 'CUSTOMER_NO_PAYMENT' ? 'Payment due separately' : 'Payable now'}</span><strong>{option.type === 'CUSTOMER_NO_PAYMENT' ? 'Pay later' : `${money(payable, option.currency)} ${option.currency}`}</strong></div><Link className="text-link" to="/cart">Edit your cart</Link></OrderSummary></div>
  </>;
}
