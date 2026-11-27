'use client';

import { useEffect } from 'react';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error('Veyora page error:', error); }, [error]);
  return <section className="section"><div className="container"><div className="notice-box"><b>We could not load this page.</b><p>Your information has not necessarily been lost. Please try again. If the problem continues, contact Veyora support.</p><button className="button" onClick={() => reset()}>Try again</button></div></div></section>;
}
