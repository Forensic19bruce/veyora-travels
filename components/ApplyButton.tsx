'use client';
import {useState} from 'react';
import {getSupabase} from '@/lib/supabase';

export default function ApplyButton({opportunityId}:{opportunityId:string}) {
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function apply() {
    const s=getSupabase();
    if(!s){setMessage('Account services are not connected yet.');return;}
    setBusy(true); setMessage('');
    try {
      const {data:{user},error:userError}=await s.auth.getUser();
      if(userError) throw userError;
      if(!user){window.location.href='/login/';return;}
      const {error}=await s.from('applications').insert({user_id:user.id,opportunity_id:opportunityId});
      if(error) {
        if(error.code==='23505') setMessage('You have already expressed interest in this opportunity.');
        else if(error.code==='42501') setMessage('This listing is not currently accepting applications.');
        else setMessage('We could not record your interest. Please try again or contact support.');
      } else setMessage('Your expression of interest has been recorded. View its progress in your customer portal.');
    } catch { setMessage('We could not verify your account. Please sign in again and retry.'); }
    finally {setBusy(false);}
  }
  return <div><button className="button button-small" onClick={apply} disabled={busy}>{busy?'Submitting…':'Express interest →'}</button>{message&&<p className="small-muted" role="status">{message}</p>}</div>;
}
