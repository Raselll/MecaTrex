import Link from "next/link";
import {CALENDAR_MONTHLY_PRICE} from "@/lib/business-offers";
import BrandLogo from "@/components/brand/bandwhip-logo";
import HomeAuthActions from "@/components/home/home-auth-actions";

export const metadata = { title: "Detailed Calendar | BandWhip", description: "One calendar for your garage appointments, with or without BandWhip marketplace bookings." };

const days=["Mon","Tue","Wed","Thu","Fri"];
const events=[["Oil change","","Inspection","","Tire change"],["","Brake service","","Oil change",""],["Inspection","","","Maintenance",""],["","Tire change","Oil change","","Inspection"]];
export default function DetailedCalendarPage(){
 return <main className="bw-page min-h-screen bg-[#F7F8FA] text-[#101828]">
 <header className="bw-header">
          <div className="bw-shell bw-nav-inner">
            <BrandLogo href="/" />
            <nav className="bw-desktop-nav" aria-label="Main navigation">
              <a href="/garages#garage-results">Find a garage</a>
              <a href="/#services">Services</a>
              <a href="/#journey">How it works</a>
              <a href="/#business">For businesses</a><Link href="/detailed-calendar" style={{color:"#D94A0B",fontWeight:800}}>Detailed calendar</Link><Link href="/promotions" style={{color:"#D94A0B",fontWeight:800}}>Promotions</Link>
            </nav>
            <div className="bw-nav-actions"><HomeAuthActions /></div>
            <details className="bw-mobile-nav">
              <summary aria-label="Open navigation menu"><span /><span /><span /></summary>
              <nav aria-label="Mobile navigation">
                <a href="/garages#garage-results">Find garages & towing</a>
                <a href="/#services">Services</a>
                <a href="/#journey">How it works</a>
                <a href="/#business">For businesses</a><Link href="/detailed-calendar" style={{color:"#D94A0B",fontWeight:800}}>Detailed calendar</Link><Link href="/promotions" style={{color:"#D94A0B",fontWeight:800}}>Promotions</Link>
                <Link href="/login">Log in</Link>
                <Link href="/signup">Create an account</Link>
              </nav>
            </details>
          </div>
        </header>
 <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-[0.85fr_1.15fr]">
 <div><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#D94A0B]">BandWhip · Optional business software</p><h1 className="mt-5 text-5xl font-extrabold tracking-tight sm:text-6xl">Your entire workshop.<br/><span className="text-[#FF5B13]">One calendar.</span></h1><p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">Organize your own appointments and BandWhip reservations in one place. Use the calendar even if you do not take bookings through our marketplace.</p><div className="mt-8 flex flex-wrap gap-3"><Link href="/login?next=%2Faccount%3Fview%3Dcalendar%26premium%3D1" className="rounded-xl bg-[#FF5B13] px-6 py-4 font-bold text-white">Open detailed calendar ↗</Link><Link href="/signup?next=%2Faccount%3Fview%3Dcalendar%26premium%3D1" className="rounded-xl border border-slate-300 bg-white px-6 py-4 font-bold">Create business account</Link></div><p className="mt-4 text-sm text-slate-500">Existing business accounts can sign in directly.</p></div>
 <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl sm:p-7"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-widest text-[#D94A0B]">Schedule preview</p><h2 className="mt-2 text-2xl font-bold">Weekly overview</h2></div><span className="rounded-lg bg-orange-50 px-3 py-2 text-sm font-semibold text-orange-800">Week</span></div><div className="mt-6 overflow-x-auto"><div className="grid min-w-[460px] grid-cols-[56px_repeat(5,minmax(0,1fr))] gap-1 text-xs"><div/>{days.map(d=><div key={d} className="bg-slate-50 p-3 text-center font-bold">{d}</div>)}{events.map((row,i)=><div key={i} className="contents"><div className="py-5 text-slate-500">{9+i*2}:00</div>{row.map((event,j)=><div key={j} className="min-h-16 rounded-md border border-slate-100 p-1">{event&&<div className="rounded-md bg-orange-100 px-2 py-3 font-semibold text-orange-900">{event}</div>}</div>)}</div>)}</div></div><p className="mt-4 text-right text-xs text-slate-500">Illustrative schedule — no real customer data.</p></div>
 </section>
 <section className="mx-auto max-w-7xl px-6 pb-16"><h2 className="text-3xl font-extrabold">Built for your working day.</h2><div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{[["Flexible views","Daily, weekly, monthly and custom date ranges."],["Manual appointments","Select time slots, enter customer details and keep private notes."],["Unified schedule","See marketplace bookings and your own appointments together."],["Business hours","Focus on your opening hours and block unavailable time."],["Team access · planned","Invite employees and assign view-only or editing permissions."]].map(([title,description])=><article key={title} className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="font-bold">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{description}</p></article>)}</div></section>
 <section className="mx-auto max-w-7xl px-6 pb-20"><div className="grid gap-6 rounded-3xl bg-[#171D24] p-8 text-white md:grid-cols-2 md:p-12"><div><p className="text-xs font-bold uppercase tracking-widest text-orange-300">Separate subscription</p><h2 className="mt-3 text-3xl font-extrabold">Detailed Calendar</h2><p className="mt-3 text-slate-300">The standard marketplace calendar remains free. Upgrade only if you want the detailed scheduling tools.</p></div><div className="md:text-right"><p className="text-4xl font-extrabold">${CALENDAR_MONTHLY_PRICE} <span className="text-base font-normal">CAD / month</span></p><p className="mt-2 text-sm text-slate-300">Planned price · subscription checkout not available yet.</p><Link href="/login?next=%2Faccount%3Fview%3Dcalendar%26premium%3D1" className="mt-5 inline-block rounded-xl bg-[#FF5B13] px-6 py-3 font-bold">Access calendar ↗</Link></div></div></section>
 <footer className="border-t bg-white px-6 py-6 text-center text-sm text-slate-500"><Link href="/">BandWhip home</Link> · <Link href="/#business">Marketplace for businesses</Link></footer>
 </main>;
}
