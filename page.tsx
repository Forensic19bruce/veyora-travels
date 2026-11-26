"use client";

import { FormEvent, useState } from "react";

const countries = [
  "Kenya", "Uganda", "Tanzania", "Rwanda", "Ethiopia", "Nigeria", "Ghana", "South Africa",
  "United States", "United Kingdom", "Canada", "Australia", "United Arab Emirates", "Germany",
  "France", "India", "Other"
];

function BrandMark() {
  return (
    <a className="brand" href="/" aria-label="Veyora Travels home">
      <span className="brand-symbol" aria-hidden="true">
        <svg viewBox="0 0 48 48" role="img">
          <path d="M5 29.5 20.5 8l5.3 11.2L42 13 27.2 39l-5.1-11.1L5 29.5Z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round"/>
          <path d="m10 29 11-4.1 5.3 10.6L37 16" fill="none" stroke="#C7A45B" strokeWidth="2.4" strokeLinecap="round"/>
          <circle cx="20.5" cy="8" r="2.1" fill="#C7A45B"/>
        </svg>
      </span>
      <span className="brand-wordmark">
        <strong>VEYORA</strong>
        <span>TRAVELS</span>
      </span>
    </a>
  );
}

function FieldIcon({ type }: { type: "user" | "mail" | "phone" | "globe" | "lock" }) {
  const common = { width: 17, height: 17, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths = {
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.7-3.4 3.1-5.2 7-5.2s6.3 1.8 7 5.2"/></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></>,
    phone: <path d="M7 3h3l1.5 4-2 1.6a15 15 0 0 0 5.9 5.9L17 12l4 1.5v3c0 1.4-1.1 2.5-2.5 2.5C10.5 19 5 13.5 5 5.5 5 4.1 5.6 3 7 3Z"/>,
    globe: <><circle cx="12" cy="12" r="9"/><path d="M3.5 9h17M3.5 15h17M12 3c2.2 2.4 3.2 5.4 3.2 9s-1 6.6-3.2 9c-2.2-2.4-3.2-5.4-3.2-9S9.8 5.4 12 3Z"/></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>
  };
  return <svg {...common} aria-hidden="true">{paths[type]}</svg>;
}

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [notice, setNotice] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get("password") !== data.get("confirmPassword")) {
      setNotice("Your passwords do not match. Please check and try again.");
      return;
    }
    setNotice("Your details passed the page checks. Secure account creation will be connected in the authentication milestone; no account has been created yet.");
  }

  return (
    <main className="page-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <header className="topbar"><BrandMark /><span className="topbar-note">TRAVEL · EDUCATION · OPPORTUNITY</span></header>

      <section className="register-layout" aria-labelledby="register-title">
        <aside className="intro-panel">
          <div className="eyebrow"><span /> OPEN A WORLD OF POSSIBILITIES</div>
          <h1>Where your next<br/><em>journey begins.</em></h1>
          <p className="intro-copy">Create your Veyora account and take the first step towards discovering travel, study and international opportunities.</p>
          <div className="trust-points">
            <div><span className="checkmark">✓</span><span><b>Clear guidance</b><small>Understand your options and next steps.</small></span></div>
            <div><span className="checkmark">✓</span><span><b>Opportunities in one place</b><small>Explore information that matters to you.</small></span></div>
            <div><span className="checkmark">✓</span><span><b>Your information matters</b><small>Privacy-conscious account experience.</small></span></div>
          </div>
          <div className="panel-foot">YOUR JOURNEY, OUR PRIORITY.</div>
        </aside>

        <section className="form-card">
          <div className="card-heading">
            <div className="mobile-brand"><BrandMark /></div>
            <div className="mini-label">WELCOME TO VEYORA</div>
            <h2 id="register-title">Create Account</h2>
            <p>Join Veyora Travels and start exploring.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="fullName">FULL NAME</label>
              <div className="input-wrap"><FieldIcon type="user"/><input id="fullName" name="fullName" placeholder="Enter your full name" autoComplete="name" required minLength={2}/></div>
            </div>
            <div className="field">
              <label htmlFor="email">EMAIL ADDRESS</label>
              <div className="input-wrap"><FieldIcon type="mail"/><input id="email" name="email" type="email" placeholder="Enter your email address" autoComplete="email" required/></div>
            </div>
            <div className="field">
              <label htmlFor="phone">MOBILE NUMBER</label>
              <div className="input-wrap"><FieldIcon type="phone"/><input id="phone" name="phone" type="tel" placeholder="Enter your mobile number" autoComplete="tel" required/></div>
            </div>
            <div className="field">
              <label htmlFor="country">COUNTRY</label>
              <div className="input-wrap"><FieldIcon type="globe"/><select id="country" name="country" defaultValue="Kenya" required>{countries.map(country => <option key={country}>{country}</option>)}</select><span className="select-chevron">⌄</span></div>
            </div>
            <div className="field">
              <label htmlFor="password">PASSWORD</label>
              <div className="input-wrap"><FieldIcon type="lock"/><input id="password" name="password" type={showPassword ? "text" : "password"} placeholder="Create a password" autoComplete="new-password" minLength={8} required/><button className="reveal" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "HIDE" : "SHOW"}</button></div>
              <small className="field-hint">Use at least 8 characters.</small>
            </div>
            <div className="field">
              <label htmlFor="confirmPassword">CONFIRM PASSWORD</label>
              <div className="input-wrap"><FieldIcon type="lock"/><input id="confirmPassword" name="confirmPassword" type={showConfirm ? "text" : "password"} placeholder="Re-enter your password" autoComplete="new-password" minLength={8} required/><button className="reveal" type="button" onClick={() => setShowConfirm(!showConfirm)} aria-label={showConfirm ? "Hide password" : "Show password"}>{showConfirm ? "HIDE" : "SHOW"}</button></div>
            </div>

            <label className="consent"><input type="checkbox" name="consent" required/><span>I agree to the <a href="/terms">Terms of Service</a> and <a href="/privacy">Privacy Policy</a>.</span></label>
            {notice && <div className="notice" role="status">{notice}</div>}
            <button className="submit-button" type="submit"><span>＋</span> Create My Account <b>→</b></button>
          </form>
          <div className="signin-line">Already have an account? <a href="/login">Sign in</a></div>
          <div className="secure-note"><span>▣</span> Your information is treated with care and respect.</div>
        </section>
      </section>
      <footer className="page-footer">© {new Date().getFullYear()} Veyora Travels. All rights reserved. <span>KENYA · CONNECTING YOU TO THE WORLD</span></footer>
    </main>
  );
}
