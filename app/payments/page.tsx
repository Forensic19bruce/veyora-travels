'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { PageIntro } from '@/components/SiteShell';

type PaymentApplication = {
  id: string; reference_code: string; status: string; payment_status: string;
  review_fee_amount: number; review_fee_currency: string; created_at: string;
  opportunities?: { title?: string } | null;
};
type Payment = { id: string; application_id: string; provider: string; provider_reference: string | null; amount: number; currency: string; status: string; created_at: string; verified_at: string | null };
const money = (minor: number, currency: string) => `${currency || 'KES'} ${(minor / 100).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}`;
export default function PaymentsPage() {
  const [apps, setApps] = useState<PaymentApplication[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    async function load() {
      const supabase = getSupabase();
      if (!supabase) { setBusy(false); return; }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { if (active) { setNotice('Sign in to view your application fees and payment records.'); setBusy(false); } return; }
      const [a, p] = await Promise.all([
        supabase.from('applications').select('id,reference_code,status,payment_status,review_fee_amount,review_fee_currency,created_at,opportunities(title)').eq('user_id', user.id).order('created_at', {ascending:false}),
        supabase.from('application_payments').select('id,application_id,provider,provider_reference,amount,currency,status,created_at,verified_at').eq('user_id', user.id).order('created_at', {ascending:false})
      ]);
      if (!active) return;
      if (a.error) setNotice('We could not load your application fee records. Please try again later.');
      else setApps((a.data || []) as unknown as PaymentApplication[]);
      if (p.error && !/application_payments/i.test(p.error.message)) setNotice('Some payment details could not be loaded.');
      else setPayments((p.data || []) as Payment[]);
      setBusy(false);
    }
    load(); return () => { active = false; };
  }, []);
  return <><PageIntro eyebrow="SECURE PAYMENT CENTRE" title="Clear fees. Traceable payment records." body="Review any Veyora service or application fee associated with your account. A payment is only confirmed after the payment provider verifies it."/><section className="section"><div className="container">
    <div className="notice-box"><b>Payment gateway status: activation in progress</b><p>M-Pesa Daraja and card checkout are not yet connected. Do not send money to a personal number or account, and do not treat an uploaded receipt or screenshot as proof of payment. We will publish official payment instructions here once secure provider checkout and server-side confirmation are enabled.</p></div>
    {!isSupabaseConfigured() && <div className="notice-box">Account and payment records are not connected yet.</div>}
    {notice && <div className="notice-box" role="status">{notice} {notice.startsWith('Sign in') && <Link className="under-link" href="/login/">Sign in ↗</Link>}</div>}
    <div className="dashboard-card"><div className="card-head"><div><span className="eyebrow">YOUR ACCOUNT</span><h3>Application fees</h3></div><Link href="/dashboard/">My dashboard ↗</Link></div>
      {busy ? <p>Loading payment records…</p> : apps.length ? apps.map(a => <article className="data-row" key={a.id}><div><b>{a.opportunities?.title || 'Veyora service application'}</b><small>{a.reference_code} · {new Date(a.created_at).toLocaleDateString()}</small></div><div className="inline-actions"><span className="status-pill">{a.payment_status.replaceAll('_',' ')}</span><b>{a.review_fee_amount > 0 ? money(a.review_fee_amount,a.review_fee_currency) : 'No Veyora review fee'}</b></div></article>) : !notice.startsWith('Sign in') && <p className="empty-state">No application fees are recorded on your account yet.</p>}
    </div>
    <div className="dashboard-card"><span className="eyebrow">PROVIDER CONFIRMATIONS</span><h3>Payment transactions</h3>{payments.length ? payments.map(p=><article className="data-row" key={p.id}><div><b>{p.provider.toUpperCase()} · {money(p.amount,p.currency)}</b><small>{p.provider_reference || 'Provider reference pending'} · {new Date(p.created_at).toLocaleString()}</small></div><span className="status-pill">{p.status}</span></article>) : <p className="empty-state">No provider-confirmed transactions yet. When checkout is activated, verified transactions will appear here.</p>}</div>
    <div className="content-cta"><div><h2>Need a fee clarification?</h2><p>Contact our team before making any payment. Request an official invoice or written fee explanation.</p></div><Link className="button" href="/contact/">Contact Veyora ↗</Link></div>
  </div></section></>;
}
