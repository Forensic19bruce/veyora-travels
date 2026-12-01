'use client';
import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {PageIntro} from '@/components/SiteShell';
import {getSupabase,isSupabaseConfigured} from '@/lib/supabase';
import ApplyButton from '@/components/ApplyButton';

type Opportunity = {id:string;title:string;provider:string;country:string;category:string;summary:string;description?:string|null;eligibility?:string|null;qualifications?:string|null;benefits?:string|null;funding_details?:string|null;required_documents?:string[]|null;application_instructions?:string|null;deadline:string|null;verification_status:string;source_url:string|null;last_checked_at:string|null;review_fee_amount?:number|null;review_fee_currency?:string|null;featured?:boolean};
const categories = ['employment','study','scholarship','training','internship','fellowship','exchange','tourism','volunteer','conference','travel_grant','graduate_programme','short_course','work_exchange','au_pair','other'];
const label = (v:string) => v.replaceAll('_',' ').replace(/^\w/,c=>c.toUpperCase());
export default function Page(){
 const [items,setItems]=useState<Opportunity[]>([]),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(''),[filter,setFilter]=useState('all'),[country,setCountry]=useState('all'),[search,setSearch]=useState('');
useEffect(() => {
  let live = true;
  const s = getSupabase();

  if (!s) {
    setLoading(false);
    return;
  }

  s.from('opportunities')
    .select('id,title,provider,country,category,summary,description,eligibility,qualifications,benefits,funding_details,required_documents,application_instructions,deadline,verification_status,source_url,last_checked_at,review_fee_amount,review_fee_currency,featured')
    .eq('status', 'published')
    .neq('verification_status', 'expired')
    .order('featured', { ascending: false })
    .order('created_at', { ascending: false })
    .then(({ data, error }: { data: Opportunity[] | null; error: unknown }) => {
      if (!live) return;

      if (error) {
        setLoadError('We could not load listings right now. Please refresh or contact support.');
      } else {
        setItems((data || []) as Opportunity[]);
      }

      setLoading(false);
    });

  return () => {
    live = false;
  };
}, []);
 const countries=useMemo(()=>Array.from(new Set(items.map(x=>x.country).filter(Boolean))).sort(),[items]);
 const visible=useMemo(()=>items.filter(x=>(filter==='all'||x.category===filter)&&(country==='all'||x.country===country)&&(!search||[x.title,x.provider,x.country,x.summary,x.description].filter(Boolean).join(' ').toLowerCase().includes(search.toLowerCase()))),[items,filter,country,search]);
 return <><PageIntro eyebrow="EXPLORE OPPORTUNITIES" title="Possibilities worth exploring. Information worth checking." body="Explore employment information, education, scholarships, internships, fellowships, exchange and travel-related programmes. Each listing should link to its original source and carry a clear verification status."/><section className="section"><div className="container"><div className="notice-box subtle"><b>Important information</b><p>Veyora does not guarantee visas, jobs, admission, scholarships or selection. Employment listings must be independently verified and any recruitment or placement service must be delivered by appropriately authorised partners. Review fees, where applicable, pay for Veyora's review service only.</p></div>
 {!isSupabaseConfigured()&&<div className="notice-box"><b>Opportunity directory is being prepared</b><p>Live listings will appear here once the database is connected and verified opportunities have been added. We will not invent sample vacancies.</p></div>}
 {loading&&<p>Loading published opportunities…</p>}{loadError&&<div className="notice-box" role="alert">{loadError}</div>}
 {items.length>0&&<><div className="filter-row"><label>Search<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Title, provider or keyword" /></label><label>Category<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All categories</option>{categories.map(c=><option key={c} value={c}>{label(c)}</option>)}</select></label><label>Country<select value={country} onChange={e=>setCountry(e.target.value)}><option value="all">All countries</option>{countries.map(c=><option key={c}>{c}</option>)}</select></label><span>{visible.length} listing(s)</span></div>
 <div className="opportunity-grid">{visible.map(x=><article className="opportunity-card" key={x.id}><div className="opportunity-meta"><span>{label(x.category)}</span><span className={'status-pill '+(x.verification_status==='verified'?'green':'')}>{label(x.verification_status)}</span></div>{x.featured&&<p className="eyebrow">FEATURED</p>}<h3>{x.title}</h3><p className="muted">{x.provider} · {x.country}</p><p>{x.summary}</p>{x.description&&<details><summary>Full opportunity details</summary><p>{x.description}</p>{x.eligibility&&<p><b>Eligibility:</b> {x.eligibility}</p>}{x.qualifications&&<p><b>Qualifications:</b> {x.qualifications}</p>}{x.benefits&&<p><b>Benefits:</b> {x.benefits}</p>}{x.funding_details&&<p><b>Funding / salary:</b> {x.funding_details}</p>}{x.required_documents?.length?<p><b>Required documents:</b> {x.required_documents.join(', ')}</p>:null}{x.application_instructions&&<p><b>Instructions:</b> {x.application_instructions}</p>}</details>}<p className="small-muted">Deadline: {x.deadline||'Check provider source'}</p><p className="small-muted">Last checked: {x.last_checked_at?new Date(x.last_checked_at).toLocaleDateString():'Date not recorded'}</p>{x.review_fee_amount? <p className="small-muted">Veyora review fee: {x.review_fee_currency||'KES'} {(x.review_fee_amount/100).toFixed(2)}. This is not a third-party application fee.</p>:<p className="small-muted">Veyora review fee: Not set</p>}{x.source_url&&<a className="under-link" href={x.source_url} target="_blank" rel="noreferrer">View original source ↗</a>}<div className="apply-action"><ApplyButton opportunityId={x.id}/></div></article>)}</div></>}
 {!loading&&isSupabaseConfigured()&&!visible.length&&!loadError&&<p className="empty-state">No matching published opportunities. Try changing your filters or check back later.</p>}
 <div className="content-cta"><div><h2>Need help understanding an opportunity?</h2><p>We can help you review the information and identify the official application route.</p></div><Link className="button" href="/contact/">Ask a question ↗</Link></div></div></section></>;
}
