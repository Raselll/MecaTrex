"use client";
import {useEffect,useState} from "react";
import {activeCampaigns} from "@/lib/business-offers";
import {montrealDate} from "@/lib/booking";
const messages = [
  "COMPARE LISTED PRICES",
  "CHOOSE YOUR TIME",
  "BOOK INSTANTLY",
  "GARAGES & TOWING",
  "NO PHONE TAG",
  "YOUR CAR, SORTED",
] as const;

export default function BrandMarquee() {
  const [day,setDay]=useState("");
  useEffect(()=>{const update=()=>setDay(montrealDate());update();const timer=window.setInterval(update,60000);return()=>window.clearInterval(timer)},[]);
  const live=day?activeCampaigns(day):[];
  const items=[...messages,...live.filter(c=>c.banner).map(c=>"SPONSORED · "+c.garage+" · "+c.banner)];
  const continuousMessages=Array.from({length:5},(_,repeat)=>items.map((message,index)=>({message,key:repeat+"-"+index}))).flat();
  return (
    <div
      className="bw-marquee"
      role="img"
      aria-label={items.join(" · ")}
    >
      <div className="bw-marquee-track" aria-hidden="true">
        {[0, 1].map((copy) => (
          <div className="bw-marquee-group" key={copy}>
            {continuousMessages.map(({ message, key }) => (
              <span className="bw-marquee-item" key={key}>
                <span aria-hidden="true" className="bw-marquee-spark">✳</span>
                {message}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
