'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

type UserInfo = { id: string; email?: string };
type ApplicationRow = {
  id: string; reference_code: string; status: string; created_at: string; payment_status?: string; review_fee_amount?: number; review_fee_currency?: string;
  user_id?: string; customer_message?: string | null;
  opportunities?: { title?: string | null } | null;
};
type DocumentRow = { id: string; file_name: string; storage_path?: string; created_at: string; user_id?: string; category?: string | null; mime_type?: string; review_status?: string | null; admin_note?: string | null };
type StatusEvent = { id: string; application_id: string; old_status: string | null; new_status: string; created_at: string };
const DOCUMENT_CATEGORIES = ['Passport / National ID','Birth Certificate','Passport Photo','Academic Certificates / Transcripts','CV / Resume','Recommendation Letter','Motivation / Personal Statement','Bank Statement / Proof of Funds','Sponsorship Letter','Employment Certificate','Professional Licence','Language Certificate','Police Clearance','Medical Document','Travel Insurance','Invitation Letter','Previous Visa / Travel History','Other Supporting Document'];
type ContactRow = { id: string; name: string; email: string; topic: string; message: string; created_at: string };

export function CustomerDashboard() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState<ApplicationRow[]>([]);
  const [statusEvents, setStatusEvents] = useState<StatusEvent[]>([]);
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [msg, setMsg] = useState('');
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileCountry, setProfileCountry] = useState('Kenya');
  const [profileSaving, setProfileSaving] = useState(false);
  const [documentCategory, setDocumentCategory] = useState(DOCUMENT_CATEGORIES[0]);
  const [uploading, setUploading] = useState(false);

  async function refreshDocuments() {
    const s = getSupabase();
    if (!s) return;
    const { data, error } = await s.from('documents').select('id,file_name,storage_path,created_at,category,mime_type').order('created_at', { ascending: false });
    if (error) setMsg(`Could not load documents: ${error.message}`);
    else setDocs((data || []) as DocumentRow[]);
  }

  useEffect(() => {
    const s = getSupabase();
    if (!s) { setLoading(false); return; }
    let active = true;
    (async () => {
      const { data, error } = await s.auth.getUser();
      if (!active) return;
      if (error || !data.user) { window.location.href = '/login/'; return; }
      setUser({ id: data.user.id, email: data.user.email });
      setProfileName(String(data.user.user_metadata?.full_name || ''));
      setProfilePhone(String(data.user.user_metadata?.phone || ''));
      setProfileCountry(String(data.user.user_metadata?.country || 'Kenya'));
      const { error: profileError } = await s.from('profiles').upsert({
        id: data.user.id,
        full_name: String(data.user.user_metadata?.full_name || ''),
        phone: String(data.user.user_metadata?.phone || ''),
        country: String(data.user.user_metadata?.country || 'Kenya'),
      }, { onConflict: 'id' });
      if (profileError) setMsg(`Profile notice: ${profileError.message}`);
      const { data: rows, error: appError } = await s.from('applications')
        .select('id,reference_code,status,payment_status,review_fee_amount,review_fee_currency,created_at,opportunities(title)')
        .order('created_at', { ascending: false });
      if (appError) setMsg(`Could not load applications: ${appError.message}`);
      if (active) setApps((rows || []) as ApplicationRow[]);
      const { data: events, error: eventError } = await s.from('application_status_events').select('id,application_id,old_status,new_status,created_at').order('created_at', { ascending: false });
      if (eventError && !/application_status_events/i.test(eventError.message)) setMsg(`Status history notice: ${eventError.message}`);
      if (active) setStatusEvents((events || []) as StatusEvent[]);
      await refreshDocuments();
      if (active) setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const s = getSupabase(); if (!s) return; setProfileSaving(true); setMsg('');
    const { error } = await s.auth.updateUser({ data: { full_name: profileName.trim(), phone: profilePhone.trim(), country: profileCountry } });
    if (error) setMsg(`Profile update failed: ${error.message}`);
    else { const { data: current } = await s.auth.getUser(); if (current.user) { const { error: dbError } = await s.from('profiles').upsert({ id: current.user.id, full_name: profileName.trim(), phone: profilePhone.trim(), country: profileCountry }, { onConflict: 'id' }); setMsg(dbError ? `Account updated, but profile sync needs attention: ${dbError.message}` : 'Your profile has been updated.'); } }
    setProfileSaving(false);
  }

  async function deleteDocument(doc: DocumentRow) {
    const s = getSupabase(); if (!s || !doc.storage_path || !window.confirm(`Delete ${doc.file_name}? This cannot be undone.`)) return;
    const { error: storageError } = await s.storage.from('customer-documents').remove([doc.storage_path]);
    if (storageError) { setMsg(`Could not delete file: ${storageError.message}`); return; }
    const { error: rowError } = await s.from('documents').delete().eq('id', doc.id);
    if (rowError) setMsg(`File removed, but its record needs administrator attention: ${rowError.message}`); else { setMsg('Document deleted.'); await refreshDocuments(); }
  }

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget; const files = Array.from(input.files || []);
    if (!files.length || !user) return;
    const s = getSupabase(); if (!s) return; setUploading(true); setMsg('');
    const allowed = new Set(['application/pdf','image/jpeg','image/png','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
    let successes = 0; const failures: string[] = [];
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) { failures.push(`${file.name}: over 5 MB`); continue; }
      if (!allowed.has(file.type)) { failures.push(`${file.name}: unsupported file type`); continue; }
      const path = `${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: uploadError } = await s.storage.from('customer-documents').upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) { failures.push(`${file.name}: upload failed`); continue; }
      const { error: dbError } = await s.from('documents').insert({ user_id:user.id, file_name:file.name, storage_path:path, mime_type:file.type, size_bytes:file.size, category:documentCategory });
      if (dbError) { await s.storage.from('customer-documents').remove([path]); failures.push(`${file.name}: record could not be saved`); } else successes++;
    }
    setMsg(`${successes} document(s) uploaded.${failures.length ? ` Issues: ${failures.join('; ')}` : ''}`);
    await refreshDocuments(); input.value=''; setUploading(false);
  }

  async function downloadDocument(doc: DocumentRow) {
    const s = getSupabase();
    if (!s || !doc.storage_path) return;
    const { data, error } = await s.storage.from('customer-documents').createSignedUrl(doc.storage_path, 60);
    if (error) { setMsg(`Could not prepare download: ${error.message}`); return; }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function withdrawApplication(id: string) { const s=getSupabase(); if(!s || !window.confirm('Withdraw this application?')) return; const {error}=await s.from('applications').update({status:'withdrawn'}).eq('id',id).in('status',['submitted','payment_pending']); if(error) setMsg(`Could not withdraw application: ${error.message}`); else { setMsg('Application withdrawn.'); const {data}=await s.from('applications').select('id,reference_code,status,payment_status,review_fee_amount,review_fee_currency,created_at,opportunities(title)').order('created_at',{ascending:false}); setApps((data||[]) as ApplicationRow[]); } }

  async function signout() {
    const s = getSupabase();
    await s?.auth.signOut();
    window.location.href = '/';
  }

  if (!isSupabaseConfigured()) return <div className="notice-box"><b>Customer portal setup pending</b><p>Supabase connection details have not yet been added. Your account portal will become available after the administrator completes the setup described in the deployment guide.</p><Link href="/contact/">Contact Veyora support</Link></div>;
  if (loading) return <div className="notice-box">Loading your secure account…</div>;
  return <>
    <div className="dashboard-top"><div><span className="eyebrow">CUSTOMER PORTAL</span><h2>Welcome back</h2><p>{user?.email}</p></div><button className="button button-outline" onClick={signout}>Sign out</button></div>
    <div className="dashboard-grid">
      <section className="dashboard-card"><span className="eyebrow">ACCOUNT DETAILS</span><h3>Your profile</h3><form className="admin-form" onSubmit={saveProfile}><label>Full name<input value={profileName} onChange={e=>setProfileName(e.target.value)} maxLength={120} required /></label><label>Phone number<input value={profilePhone} onChange={e=>setProfilePhone(e.target.value)} maxLength={30} /></label><label>Country<select value={profileCountry} onChange={e=>setProfileCountry(e.target.value)}>{['Kenya','Uganda','Tanzania','Rwanda','Nigeria','Ghana','South Africa','Other'].map(c=><option key={c}>{c}</option>)}</select></label><div><button className="button button-small" disabled={profileSaving}>{profileSaving?'Saving…':'Save profile'}</button></div></form></section>
      <section className="dashboard-card"><div className="card-head"><div><span className="eyebrow">YOUR ACTIVITY</span><h3>Applications</h3></div><Link href="/opportunities/">Explore opportunities ↗</Link></div>
        {apps.length ? apps.map(a => <article className="data-row" key={a.id}><div><b>{a.opportunities?.title || 'Opportunity application'}</b><small>{a.reference_code || a.id.slice(0, 8)} · {new Date(a.created_at).toLocaleDateString()}</small><small>History: {statusEvents.filter(ev=>ev.application_id===a.id).slice(0,4).map(ev=>`${ev.new_status.replaceAll('_',' ')} (${new Date(ev.created_at).toLocaleDateString()})`).join(' → ') || 'No status changes recorded yet.'}</small><small>Veyora status updates are separate from decisions made by employers, institutions, scholarship providers or immigration authorities.</small></div><div className="inline-actions"><span className="status-pill">{a.status.replaceAll('_', ' ')}</span><small>Payment: {(a.payment_status || 'not recorded').replaceAll('_',' ')}{a.review_fee_amount ? ` · ${a.review_fee_currency||'KES'} ${(a.review_fee_amount/100).toFixed(2)}` : ' · No review fee'}</small>{['submitted','payment_pending'].includes(a.status)&&<button className="button button-small button-outline" onClick={()=>withdrawApplication(a.id)}>Withdraw</button>}</div></article>) : <p className="empty-state">You have no applications yet. Browse opportunities to discover what may suit you.</p>}
      </section>
      <section className="dashboard-card"><span className="eyebrow">PRIVATE FILES</span><h3>Your document centre</h3><p className="muted">PDF, JPG, PNG, DOC or DOCX · Maximum 5 MB per file. You can select multiple files in one upload.</p><label className="admin-form">Document category<select value={documentCategory} onChange={e=>setDocumentCategory(e.target.value)}>{DOCUMENT_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label><label className="upload-button">{uploading?'Uploading…':'＋ Upload document(s)'}<input type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,application/pdf,image/jpeg,image/png,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple onChange={upload} disabled={uploading} hidden /></label>
        {msg && <p className="form-success" role="status">{msg}</p>}
        {docs.map(d => <div className="data-row" key={d.id}><div><b>{d.file_name}</b><small>{d.category || 'Uncategorised'} · {new Date(d.created_at).toLocaleDateString()}</small></div><div className="inline-actions"><button className="button button-small button-outline" onClick={() => downloadDocument(d)}>Download</button><button className="button button-small button-outline" onClick={() => deleteDocument(d)}>Delete</button></div></div>)}
      </section>
    </div>
    <div className="notice-box subtle"><b>Need help?</b><p>Veyora provides guidance and application support. We do not guarantee visas, employment, admission or scholarships.</p><Link href="/contact/">Contact our team →</Link></div>
  </>;
}

export function AdminDashboard() {
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [messages, setMessages] = useState<ContactRow[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  async function refresh() {
    const s = getSupabase();
    if (!s) return;
    const [{ data: opps, error: oppError }, { data: apps, error: appError }] = await Promise.all([
      s.from('opportunities').select('*').order('created_at', { ascending: false }),
      s.from('applications').select('id,user_id,reference_code,status,payment_status,review_fee_amount,review_fee_currency,created_at,customer_message,opportunities(title)').order('created_at', { ascending: false }),
    ]);
    const [{ data: docs, error: docError }, { data: inbox, error: inboxError }] = await Promise.all([
      s.from('documents').select('id,user_id,file_name,storage_path,category,review_status,admin_note,created_at').order('created_at', { ascending: false }),
      s.from('contact_messages').select('id,name,email,topic,message,created_at').order('created_at', { ascending: false }),
    ]);
    if (docError) setError(docError.message); else setDocuments((docs || []) as DocumentRow[]);
    if (inboxError) setError(inboxError.message); else setMessages((inbox || []) as ContactRow[]);
    if (oppError) setError(oppError.message);
    else setRows(opps || []);
    if (appError) setError(appError.message);
    else setApplications((apps || []) as ApplicationRow[]);
  }

  useEffect(() => {
    const s = getSupabase();
    if (!s) { setLoading(false); return; }
    (async () => {
      const { data, error: userError } = await s.auth.getUser();
      if (userError || !data.user) { window.location.href = '/login/'; return; }
      const { data: session } = await s.auth.getSession();
      if (session.session?.user.app_metadata?.role !== 'admin') {
        setError('Administrator access is restricted. Your signed-in account does not have the trusted admin role.');
        setLoading(false); return;
      }
      setAllowed(true);
      await refresh();
      setLoading(false);
    })();
  }, []);

  async function addOpportunity(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const s = getSupabase(); if (!s) return;
    setSaving(true); setNotice('');
    const form = e.currentTarget; const f = new FormData(form);
    const { data: { user } } = await s.auth.getUser();
    const payload = {
      title: String(f.get('title') || '').trim(), provider: String(f.get('provider') || '').trim(),
      country: String(f.get('country') || '').trim(), category: f.get('category'),
      summary: String(f.get('summary') || '').trim(), source_url: String(f.get('source_url') || '').trim(),
      description: String(f.get('description') || '').trim(), eligibility: String(f.get('eligibility') || '').trim(),
      qualifications: String(f.get('qualifications') || '').trim(), benefits: String(f.get('benefits') || '').trim(),
      funding_details: String(f.get('funding_details') || '').trim(),
      required_documents: String(f.get('required_documents') || '').split(',').map(v=>v.trim()).filter(Boolean),
      application_instructions: String(f.get('application_instructions') || '').trim(),
      review_fee_amount: Math.max(0, Math.floor(Number(f.get('review_fee_amount') || 0))),
      review_fee_currency: String(f.get('review_fee_currency') || 'KES').toUpperCase(),
      deadline: f.get('deadline') || null, verification_status: f.get('verification_status'),
      status: f.get('status'), last_checked_at: new Date().toISOString(), created_by: user?.id,
    };
    const { error: insertError } = await s.from('opportunities').insert(payload);
    if (insertError) setNotice(insertError.message);
    else { setNotice('Opportunity saved. Review its source and status before publishing.'); form.reset(); await refresh(); }
    setSaving(false);
  }

  async function updateOpportunity(id: string, field: 'status' | 'verification_status', value: string) {
    const s = getSupabase(); if (!s) return;
    const { error: updateError } = await s.from('opportunities').update({ [field]: value, updated_at: new Date().toISOString(), last_checked_at: new Date().toISOString() }).eq('id', id);
    if (updateError) setError(updateError.message); else await refresh();
  }

  async function downloadCustomerDocument(doc: DocumentRow) { const s=getSupabase(); if(!s || !doc.storage_path) return; const {data,error}=await s.storage.from('customer-documents').createSignedUrl(doc.storage_path,60); if(error) setError(error.message); else window.open(data.signedUrl,'_blank','noopener,noreferrer'); }

  async function updateApplication(id: string, status: string) {
    const s = getSupabase(); if (!s) return;
    const target = applications.find(a=>a.id===id);
    const reviewStatuses = ['paid_awaiting_review','under_review','documents_required','approved_for_next_stage','forwarded_to_partner','under_external_review','successful','unsuccessful','completed'];
    if (target && reviewStatuses.includes(status) && target.payment_status !== 'paid' && target.payment_status !== 'not_required') { setError('This application cannot enter review until its payment is verified by the payment provider.'); return; }
    setError('');
    const { error: updateError } = await s.from('applications').update({ status }).eq('id', id);
    if (updateError) setError(`Application update failed: ${updateError.message}`); else { setNotice('Application status updated.'); await refresh(); }
  }

  async function reviewDocument(id: string, review_status: string, admin_note = '') {
    const s = getSupabase(); if (!s) return;
    setError('');
    const { data: { user } } = await s.auth.getUser();
    const { error: updateError } = await s.from('documents').update({
      review_status, admin_note: admin_note.trim() || null,
      reviewed_at: new Date().toISOString(), reviewed_by: user?.id || null,
    }).eq('id', id);
    if (updateError) setError(`Document review failed: ${updateError.message}`);
    else { setNotice('Document review saved.'); await refresh(); }
  }


  if (loading) return <div className="notice-box">Checking administrator access…</div>;
  if (!allowed) return <div className="notice-box"><b>Access restricted</b><p>{error || 'Please sign in with an administrator account.'}</p><Link href="/dashboard/">Return to customer portal</Link></div>;

  return <>
    <div className="dashboard-top"><div><span className="eyebrow">CONTROL CENTRE</span><h2>Administrator dashboard</h2><p>Review customer applications and maintain opportunity information.</p></div><button className="button button-outline" onClick={()=>{setError('');refresh();}}>Refresh records ↻</button></div>
    <div className="admin-stats"><div><span>Opportunities</span><b>{rows.length}</b></div><div><span>Applications</span><b>{applications.length}</b></div><div><span>Pending payments</span><b>{applications.filter(a=>a.payment_status==='pending').length}</b></div><div><span>Paid / review eligible</span><b>{applications.filter(a=>a.payment_status==='paid'||a.payment_status==='not_required').length}</b></div><div><span>Customer documents</span><b>{documents.length}</b></div><div><span>Enquiries</span><b>{messages.length}</b></div></div>
    {notice && <p className="form-success" role="status">{notice}</p>}
    <div className="dashboard-card admin-create"><h3>Add an opportunity</h3><p className="muted">Only enter a listing after checking the original provider and source. Draft is the safest starting status.</p>
      <form className="admin-form" onSubmit={addOpportunity}>
        <label>Opportunity title<input name="title" required maxLength={180} /></label>
        <label>Employer / institution / provider<input name="provider" required maxLength={180} /></label>
        <label>Country<input name="country" required maxLength={100} /></label>
        <label>Category<select name="category">{['employment','study','scholarship','training','internship','fellowship','exchange','tourism','volunteer','conference','travel_grant','graduate_programme','short_course','work_exchange','au_pair','other'].map(c=><option key={c} value={c}>{c.replaceAll('_',' ')}</option>)}</select></label>
        <label>Official source URL<input name="source_url" type="url" required placeholder="https://official-provider.example" /></label>
        <label>Full description<textarea name="description" rows={4} maxLength={12000}/></label>
        <label>Eligibility<textarea name="eligibility" rows={3} maxLength={6000}/></label>
        <label>Qualifications<textarea name="qualifications" rows={3} maxLength={6000}/></label>
        <label>Benefits<textarea name="benefits" rows={3} maxLength={6000}/></label>
        <label>Funding / salary details<input name="funding_details" maxLength={2000}/></label>
        <label>Required documents (comma separated)<input name="required_documents" maxLength={2000}/></label>
        <label>Application instructions<textarea name="application_instructions" rows={3} maxLength={6000}/></label>
        <label>Veyora review fee (minor units, e.g. KES cents)<input name="review_fee_amount" type="number" min="0" step="1" defaultValue="0" /></label>
        <label>Fee currency<input name="review_fee_currency" defaultValue="KES" maxLength={3}/></label>
        <label>Deadline (if stated)<input name="deadline" type="date" /></label>
        <label>Verification status<select name="verification_status"><option value="pending_verification">Pending verification</option><option value="verified">Verified</option><option value="expired">Expired</option></select></label>
        <label>Publication status<select name="status"><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></select></label>
        <label className="admin-wide">Summary<textarea name="summary" rows={3} required minLength={20} maxLength={1200} /></label>
        <div className="admin-wide"><button className="button" disabled={saving}>{saving ? 'Saving…' : 'Save opportunity →'}</button></div>
      </form>{notice && <p className="form-success">{notice}</p>}
    </div>
    <div className="dashboard-card admin-list"><h3>Application payment queues</h3><p className="muted">Only provider-verified payments may enter the paid review queue. This dashboard does not accept screenshots or manually mark payments as paid.</p><h4>Pending payments ({applications.filter(a=>a.payment_status==='pending'||a.status==='payment_pending').length})</h4>{applications.filter(a=>a.payment_status==='pending'||a.status==='payment_pending').map(a=><div className="admin-record" key={a.id}><div><b>{a.opportunities?.title||'Application'}</b><small>{a.reference_code} · {a.review_fee_currency||'KES'} {(a.review_fee_amount||0)/100} · PAYMENT PENDING</small></div></div>)}<h4>Paid applications awaiting review ({applications.filter(a=>a.payment_status==='paid'||a.status==='paid_awaiting_review').length})</h4>{applications.filter(a=>a.payment_status==='paid'||a.status==='paid_awaiting_review').map(a=><div className="admin-record" key={a.id}><div><b>{a.opportunities?.title||'Application'}</b><small>{a.reference_code} · {a.review_fee_currency||'KES'} {(a.review_fee_amount||0)/100} · VERIFIED PAYMENT</small></div><label>Review status<select value={a.status} onChange={e=>updateApplication(a.id,e.target.value)}><option value="paid_awaiting_review">Paid – Awaiting Review</option><option value="under_review">Under Review</option><option value="documents_required">Documents Required</option><option value="approved_for_next_stage">Approved for Next Stage</option><option value="forwarded_to_partner">Forwarded to Partner</option><option value="under_external_review">Under External Review</option><option value="successful">Successful</option><option value="unsuccessful">Unsuccessful</option><option value="completed">Completed</option></select></label></div>)}</div>
    <div className="dashboard-card admin-list"><h3>Customer applications</h3><p className="muted">Update a customer's application status. Do not use this as a promise of admission, employment, a visa or a scholarship.</p>
      {applications.map(a => <div className="admin-record" key={a.id}><div className="admin-record-title"><b>{a.opportunities?.title || 'General application'}</b><small>{a.reference_code} · Customer: {a.user_id} · {new Date(a.created_at).toLocaleDateString()} · Payment: {a.payment_status||'not recorded'} · Fee: {a.review_fee_currency||'KES'} {((a.review_fee_amount||0)/100).toFixed(2)}</small></div><label>Status<select value={a.status} onChange={e => updateApplication(a.id, e.target.value)}>{['draft','payment_pending','paid_awaiting_review','under_review','documents_required','approved_for_next_stage','forwarded_to_partner','under_external_review','successful','unsuccessful','completed','submitted','awaiting_customer','withdrawn'].map(v=><option key={v} value={v}>{v.replaceAll('_',' ')}</option>)}</select></label></div>)}
      {!applications.length && <p className="empty-state">No customer applications have been received.</p>}
    </div>
    <div className="dashboard-card admin-list"><h3>Customer documents</h3><p className="muted">Access is restricted to administrators. Download only when required to provide the requested service.</p>{documents.map(d=><div className="admin-record" key={d.id}><div className="admin-record-title"><b>{d.file_name}</b><small>Customer ID: {d.user_id} · {d.category||'Uncategorised'} · Review: {d.review_status||'uploaded'} · {d.admin_note ? `Note: ${d.admin_note} · ` : ''}{new Date(d.created_at).toLocaleDateString()}</small></div><div className="inline-actions"><button className="button button-small button-outline" onClick={()=>downloadCustomerDocument(d)}>Secure download</button><select aria-label={`Review status for ${d.file_name}`} value={d.review_status||'uploaded'} onChange={e=>reviewDocument(d.id,e.target.value)}><option value="uploaded">Uploaded</option><option value="verified">Verified</option><option value="rejected">Rejected</option><option value="needs_replacement">Needs replacement</option></select><button className="button button-small button-outline" onClick={()=>{const note=window.prompt('Enter a note for this document (avoid sensitive information):');if(note!==null)reviewDocument(d.id,d.review_status||'uploaded',note);}}>Add note</button></div></div>)}{!documents.length&&<p className="empty-state">No customer documents.</p>}</div>
    <div className="dashboard-card admin-list"><h3>Contact inbox</h3>{messages.map(m=><article className="admin-record" key={m.id}><div className="admin-record-title"><b>{m.topic} · {m.name}</b><small>{m.email} · {new Date(m.created_at).toLocaleString()}</small><p>{m.message}</p></div></article>)}{!messages.length&&<p className="empty-state">No enquiries received.</p>}</div>
    <div className="dashboard-card admin-list"><h3>Opportunity records</h3><p className="muted">Publishing makes a listing visible in the public directory. Expired listings cannot receive new expressions of interest.</p>
      {error && <p className="form-error">{error}</p>}
      {rows.map(r => <div className="admin-record" key={r.id}><div className="admin-record-title"><b>{r.title}</b><small>{r.provider} · {r.country} · {r.source_url}</small></div><label>Verification<select value={r.verification_status} onChange={e => updateOpportunity(r.id, 'verification_status', e.target.value)}><option value="verified">Verified</option><option value="pending_verification">Pending verification</option><option value="expired">Expired</option></select></label><label>Publication<select value={r.status} onChange={e => updateOpportunity(r.id, 'status', e.target.value)}><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></select></label></div>)}
      {!rows.length && <p className="empty-state">No opportunity records yet. Add a listing only after verifying its original source.</p>}
    </div>
  </>;
}
