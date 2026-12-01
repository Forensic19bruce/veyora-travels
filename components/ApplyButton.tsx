'use client';
import {useState} from 'react';
import {getSupabase} from '@/lib/supabase';

type Opportunity = { id:string; title:string; review_fee_amount:number|null; review_fee_currency:string|null; status:string; verification_status:string; deadline:string|null };

export default function ApplyButton({opportunityId}:{opportunityId:string}) {
 const [open,setOpen]=useState(false); const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false);
 async function begin(){
  const s=getSupabase(); if(!s){setMessage('Account services are not connected yet.');return;}
  const {data:{user},error:userError}=await s.auth.getUser(); if(userError||!user){window.location.href='/login/';return;}
  const {data:opportunity,error}=await s.from('opportunities').select('id,title,review_fee_amount,review_fee_currency,status,verification_status,deadline').eq('id',opportunityId).single();
  if(error||!opportunity){setMessage('We could not verify this opportunity. Please refresh and try again.');return;}
  const o=opportunity as Opportunity;
  if(o.status!=='published'||o.verification_status==='expired'||(o.deadline&&o.deadline<new Date().toISOString().slice(0,10))){setMessage('This opportunity is not currently accepting applications.');return;}
  const {data:existing}=await s.from('applications').select('reference_code,status').eq('opportunity_id',opportunityId).maybeSingle();
  if(existing){setMessage(`You already have an application for this opportunity (${existing.reference_code}, ${existing.status.replaceAll('_',' ')}). Track it in your dashboard.`);return;}
  setOpen(true);setMessage('');
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault(); const s=getSupabase(); if(!s)return; setBusy(true);setMessage('');
  const form=new FormData(e.currentTarget); const customerMessage=String(form.get('message')||'').trim();
  const consent=form.get('consent')==='on'; if(!consent){setMessage('Please provide consent before continuing.');setBusy(false);return;}
  const {data:{user}}=await s.auth.getUser(); if(!user){window.location.href='/login/';setBusy(false);return;}
  const {data:o,error:oe}=await s.from('opportunities').select('id,review_fee_amount,review_fee_currency,status,verification_status,deadline').eq('id',opportunityId).single();
  if(oe||!o||o.status!=='published'||o.verification_status==='expired'||(o.deadline&&o.deadline<new Date().toISOString().slice(0,10))){setMessage('This opportunity is no longer accepting applications.');setBusy(false);return;}
  const fee=Math.max(0,Number(o.review_fee_amount||0)); const feeCurrency=String(o.review_fee_currency||'KES');
  const paymentStatus=fee>0?'pending':'not_required'; const status=fee>0?'payment_pending':'paid_awaiting_review';
  const {data:created,error}=await s.from('applications').insert({user_id:user.id,opportunity_id:opportunityId,status,payment_status:paymentStatus,review_fee_amount:fee,review_fee_currency:feeCurrency,customer_message:customerMessage,client_consent_at:new Date().toISOString()}).select('reference_code').single();
  if(error){setMessage(error.code==='23505'?'An application for this opportunity already exists in your account.':`We could not submit your application: ${error.message}`);setBusy(false);return;}
  setMessage(fee>0?`Application ${created.reference_code} created. Payment is PENDING. No payment has been taken, and your application will not enter the review queue until a provider verifies payment.`:`Application ${created.reference_code} submitted. No review fee is required; it is awaiting Veyora review.`);
  setOpen(false);setBusy(false); if(fee>0) window.location.href='/payments/';
 }
 return <div><button className="button button-small" onClick={begin} disabled={busy}>Apply now →</button>{message&&<p className="small-muted" role="status">{message}</p>}{open&&<form className="admin-form" onSubmit={submit}><label>Message to Veyora (optional)<textarea name="message" rows={3} maxLength={3000} placeholder="Briefly explain your interest and relevant background." /></label><label className="admin-wide"><span><input name="consent" type="checkbox" required /> I consent to Veyora processing my application information for this service. I understand that my documents will only be shared with an external partner with my consent, and that Veyora cannot guarantee employment, admission, scholarships or visas.</span></label><div className="admin-wide inline-actions"><button className="button button-small" disabled={busy}>{busy?'Submitting…':'Submit application'}</button><button type="button" className="button button-small button-outline" onClick={()=>setOpen(false)}>Cancel</button></div></form>}</div>;
}
