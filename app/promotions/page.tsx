import Link from "next/link";
import BrandLogo from "@/components/brand/bandwhip-logo";
import HomeAuthActions from "@/components/home/home-auth-actions";
import PromotionExperience from "@/components/home/promotion-experience";
export const metadata={title:"Seasonal Promotions & Social Media | BandWhip",description:"Seasonal automotive magazines, homepage advertising and custom content production for garages."};
export default function PromotionsPage(){return <main className="bw-page min-h-screen bg-[#F7F8FA] text-[#101828]">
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

<PromotionExperience/>
<footer className="border-t bg-white px-6 py-6 text-center text-sm text-slate-500"><Link href="/">BandWhip home</Link> · <Link href="/detailed-calendar">Detailed calendar</Link></footer>
</main>;}
