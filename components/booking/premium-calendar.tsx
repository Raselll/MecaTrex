"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {montrealDate,formatMontrealTime,type GarageBooking,type CalendarBlock,type BusinessHour} from "@/lib/booking";

const dayAdd=(day:string,n:number)=>{const d=new Date(day+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const weekStart=(day:string)=>dayAdd(day,-((new Date(day+"T12:00:00Z").getUTCDay()+6)%7));
const clock=(value:string)=>new Intl.DateTimeFormat("en-GB",{timeZone:"America/Toronto",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(value));
const minutes=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
const time=(m:number)=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const input="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const accent="rounded-lg bg-[#FF5B13] px-4 py-2 text-sm font-bold text-white disabled:opacity-50";
type Entry={id:string;start:string;end:string;title:string;detail:string;manual:boolean;cancelled:boolean};
export default function PremiumCalendar({providerId,hours,onRefresh}:{providerId:string;hours:BusinessHour[];onRefresh:()=>Promise<void>}){
 const db=useMemo(()=>createClient(),[]);
 const [access,setAccess]=useState<boolean|null>(null),[open,setOpen]=useState(false),[anchor,setAnchor]=useState(()=>montrealDate()),[mode,setMode]=useState<"day"|"week">("week");
 const [entries,setEntries]=useState<Entry[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false);
 const [draft,setDraft]=useState<{day:string;start:string;end:string;title:string;note:string}|null>(null),[selected,setSelected]=useState<Entry|null>(null);
 const first=mode==="week"?weekStart(anchor):anchor;
 const days=Array.from({length:mode==="week"?7:1},(_,i)=>dayAdd(first,i));
 const check=useCallback(async()=>{if(process.env.NODE_ENV==="development"){setAccess(true);return true;}const {data,error}=await db.from("premium_calendar_access").select("active_until").eq("provider_id",providerId).maybeSingle();const ok=!error&&!!data&&new Date(data.active_until).getTime()>Date.now();setAccess(ok);if(!ok)setOpen(false);return ok;},[db,providerId]);
 useEffect(()=>{void check();const timer=window.setInterval(()=>void check(),60000);return()=>window.clearInterval(timer)},[check]);
 const refresh=useCallback(async()=>{
  if(!open||!access)return;
  setLoading(true);setError("");
  try{
   // UTC bounds padded to include every Toronto local day, including DST transitions.
   const lo=dayAdd(first,-1)+"T00:00:00Z",hi=dayAdd(first,mode==="week"?8:2)+"T00:00:00Z";
   const [b,k]=await Promise.all([db.from("garage_bookings").select("id,starts_at,ends_at,service_name,client_name,status").eq("provider_id",providerId).lt("starts_at",hi).gt("ends_at",lo),db.from("garage_calendar_blocks").select("id,starts_at,ends_at,kind,label").eq("provider_id",providerId).lt("starts_at",hi).gt("ends_at",lo)]);
   if(b.error||k.error)throw Error(b.error?.message||k.error?.message);
   const blocks=(k.data??[]) as CalendarBlock[];
   const notes=blocks.length?await db.from("garage_block_private_notes").select("block_id,private_note").in("block_id",blocks.map(x=>x.id)):{data:[],error:null};
   if(notes.error)throw Error(notes.error.message);
   const map=new Map((notes.data??[]).map(x=>[x.block_id,x.private_note]));
   setEntries([...(b.data??[] as Partial<GarageBooking>[]).map(x=>({id:x.id,start:x.starts_at,end:x.ends_at,title:x.service_name,detail:x.client_name,manual:false,cancelled:x.status!=="confirmed"})),...blocks.map(x=>({id:x.id,start:x.starts_at,end:x.ends_at,title:x.kind==="walk_in"?"Manual appointment":"Unavailable",detail:map.get(x.id)||"",manual:true,cancelled:false}))] as Entry[]);
  }catch(e){setEntries([]);setError(e instanceof Error?e.message:"Unable to load schedule.");}finally{setLoading(false)}
 },[db,providerId,first,mode,open,access]);
 useEffect(()=>{void refresh();const timer=window.setInterval(()=>void refresh(),20000);return()=>window.clearInterval(timer)},[refresh]);
 function add(day:string,m:number){if(day<montrealDate()||m>=1410)return;setSelected(null);setDraft({day,start:time(m),end:time(m+30),title:"",note:""});setError("")}
 async function save(){if(!draft||busy)return;setBusy(true);setError("");try{
  if(!await check())throw Error("Premium access is inactive.");
  if(!draft.title.trim()||draft.start>=draft.end||draft.day<montrealDate())throw Error("Enter a title and a valid future time.");
  if(draft.day===montrealDate()&&draft.start<=clock(new Date().toISOString()))throw Error("Choose a future start time.");
  const {error}=await db.rpc("add_garage_calendar_block_with_notes",{p_provider_id:providerId,p_day:draft.day,p_start_time:draft.start,p_end_time:draft.end,p_kind:"walk_in",p_private_note:[draft.title.trim(),draft.note.trim()].filter(Boolean).join(" — ").slice(0,160),p_public_note:""});
  if(error)throw Error(error.message);setDraft(null);await onRefresh();await refresh();
 }catch(e){setError(e instanceof Error?e.message:"Could not save appointment.")}finally{setBusy(false)}}
 async function remove(){if(!selected?.manual||busy||!window.confirm("Remove this manual appointment or block?"))return;setBusy(true);try{if(!await check())throw Error("Premium access is inactive.");const {error}=await db.rpc("remove_garage_calendar_block",{p_block_id:selected.id});if(error)throw Error(error.message);setSelected(null);await onRefresh();await refresh()}catch(e){setError(e instanceof Error?e.message:"Could not remove appointment.")}finally{setBusy(false)}}
 if(access===null)return null;
 return <section className="rounded-[25px] border border-[#E2D9D2] bg-white p-5 sm:p-7">
  <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-wider text-[#DD4E0D]">BandWhip Premium</p><h3 className="mt-1 text-xl font-extrabold">Detailed calendar</h3><p className="mt-1 text-sm text-slate-500">Your online bookings and your own appointments, together.</p></div>{access?<button className={accent} onClick={()=>setOpen(x=>!x)}>{open?"Close calendar":"Open detailed calendar"}{process.env.NODE_ENV==="development"&&!open?" · Free preview":""}</button>:<div className="text-right"><p className="font-bold">$100 / month</p><p className="text-xs text-slate-500">Optional add-on · contact BandWhip to activate</p></div>}</div>
  {access&&open&&<div className="mt-5 space-y-4">
   <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><button className={input} aria-label="Previous period" onClick={()=>setAnchor(dayAdd(anchor,mode==="week"?-7:-1))}>‹</button><button className={input} onClick={()=>setAnchor(montrealDate())}>Today</button><button className={input} aria-label="Next period" onClick={()=>setAnchor(dayAdd(anchor,mode==="week"?7:1))}>›</button><input aria-label="Jump to date" className={input} type="date" value={anchor} onChange={e=>e.target.value&&setAnchor(e.target.value)}/></div><div className="flex gap-2"><button className={mode==="day"?accent:input} onClick={()=>setMode("day")}>Day</button><button className={mode==="week"?accent:input} onClick={()=>setMode("week")}>Week</button><button className={accent} onClick={()=>add(anchor,540)}>+ Appointment</button></div></div>
   <div className="flex flex-wrap gap-4 text-xs text-slate-600"><span>● BandWhip booking</span><span className="text-blue-700">● Manual / blocked time</span><span className="text-red-700">● Cancelled</span>{loading&&<span>Refreshing…</span>}</div>
   {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
   <div className="max-h-[560px] overflow-auto rounded-xl border border-slate-200"><div style={{minWidth:mode==="week"?740:300,display:"grid",gridTemplateColumns:"64px repeat("+days.length+",minmax(0,1fr))"}}>
    <div className="sticky top-0 z-20 bg-slate-50 p-2 text-xs font-bold">Time</div>{days.map(d=><div key={d} className={"sticky top-0 z-20 border-l border-slate-200 p-2 text-center text-xs font-bold "+(d===montrealDate()?"bg-orange-50 text-orange-700":"bg-slate-50")}>{new Intl.DateTimeFormat("en-CA",{weekday:"short",month:"short",day:"numeric",timeZone:"UTC"}).format(new Date(d+"T12:00:00Z"))}</div>)}
    <div>{Array.from({length:24},(_,h)=><div key={h} className="h-16 border-t border-slate-200 px-2 pt-1 text-xs text-slate-500">{time(h*60)}</div>)}</div>
    {days.map(d=>{const h=hours.find(x=>x.weekday===new Date(d+"T12:00:00Z").getUTCDay());return <div key={d} className="relative border-l border-slate-200" style={{height:1536}}>{Array.from({length:48},(_,i)=>{const m=i*30;const available=h?.is_open&&(minutes(h.open_time)<=m&&m<minutes(h.close_time));return <button key={i} type="button" disabled={d<montrealDate()||i===47} aria-label={"Add appointment "+d+" "+time(m)} className={"block h-8 w-full border-t border-slate-100 hover:bg-orange-50 disabled:cursor-default "+(available?"bg-white":"bg-slate-50")} onClick={()=>add(d,m)}/>})}{entries.filter(e=>montrealDate(new Date(e.start))<=d&&montrealDate(new Date(e.end))>=d).map(e=>{const start=montrealDate(new Date(e.start))===d?minutes(clock(e.start)):0;const end=montrealDate(new Date(e.end))===d?minutes(clock(e.end)):1440;if(end<=start)return null;return <button key={e.id} type="button" onClick={()=>{setSelected(e);setDraft(null)}} className={"absolute inset-x-1 z-10 overflow-hidden rounded-md border px-1.5 py-1 text-left text-[11px] font-bold "+(e.cancelled?"border-red-200 bg-red-50 text-red-700 line-through":e.manual?"border-blue-200 bg-blue-50 text-blue-900":"border-orange-200 bg-orange-100 text-orange-900")} style={{top:start*64/60,height:Math.max(20,(end-start)*64/60)}} title={e.title+" · "+e.detail}><span className="block truncate">{e.title}</span><span className="block truncate font-normal">{e.detail}</span></button>})}</div>})}
   </div></div>
   {draft&&<form className="space-y-3 rounded-xl border bg-slate-50 p-4" onSubmit={e=>{e.preventDefault();void save()}}><h4 className="font-bold">New manual appointment</h4><div className="grid gap-2 sm:grid-cols-3"><label className="text-xs">Date<input required type="date" className={input+" block w-full"} value={draft.day} onChange={e=>setDraft({...draft,day:e.target.value})}/></label><label className="text-xs">Start<input required type="time" className={input+" block w-full"} value={draft.start} onChange={e=>setDraft({...draft,start:e.target.value})}/></label><label className="text-xs">End<input required type="time" className={input+" block w-full"} value={draft.end} onChange={e=>setDraft({...draft,end:e.target.value})}/></label></div><input required maxLength={60} className={input+" w-full"} placeholder="Appointment / customer name" value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/><textarea maxLength={95} className={input+" w-full"} placeholder="Private notes" value={draft.note} onChange={e=>setDraft({...draft,note:e.target.value})}/><p className="text-xs text-slate-500">This time will be unavailable for online bookings. Notes are private.</p><button disabled={busy} className={accent} type="submit">Save appointment</button> <button type="button" className={input} onClick={()=>setDraft(null)}>Cancel</button></form>}
   {selected&&<div className="rounded-xl border bg-slate-50 p-4"><h4 className="font-bold">{selected.title}</h4><p className="text-sm">{montrealDate(new Date(selected.start))} · {formatMontrealTime(selected.start)} – {formatMontrealTime(selected.end)}</p><p className="my-2 whitespace-pre-wrap text-sm">{selected.detail}</p>{selected.manual&&<button disabled={busy} className={input+" text-red-700"} onClick={()=>void remove()}>Remove block</button>} <button className={input} onClick={()=>setSelected(null)}>Close</button></div>}
  </div>}
 </section>
}
