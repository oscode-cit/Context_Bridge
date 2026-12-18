"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, CircleHelp, Clock3, FolderKanban, MessageSquareText, Plus, ShieldCheck, Sparkles, Users } from "lucide-react";
import { apiRequest } from "../lib/api/interview";

type DashboardData={clubs_count:number;total_chunks:number;total_entities:number;contributors:number;questions_this_month:number;unanswered:number;topics:Record<string,number>;recent_chunks:{id:string;content:string;topic:string;speaker:string;created_at:string}[]};
type Account={id:string;email:string;name:string;role:string};
const labels:Record<string,string>={projects:"Projects",technical_decisions:"Technical decisions",workflows:"Workflows & tools",contacts:"People & roles",failures:"Lessons learned",events:"Events",handover:"Handover tasks"};
const colors=["#7761b5","#638f84","#b48a54","#a86f72","#6686a2","#88775d","#647f78"];

export default function HomePage(){
  const [data,setData]=useState<DashboardData|null>(null);const [account,setAccount]=useState<Account|null>(null);const [error,setError]=useState("");const [loaded,setLoaded]=useState(false);
  useEffect(()=>{apiRequest<Account>("/api/auth/me").then(user=>{setAccount(user);return apiRequest<DashboardData>("/api/dashboard")}).then(setData).catch(e=>setError(e instanceof Error?e.message:"Could not load workspace")).finally(()=>setLoaded(true))},[]);
  const entries=Object.entries(data?.topics??{}).sort((a,b)=>b[1]-a[1]);const max=Math.max(...entries.map(([,n])=>n),1);
  const first=account?.name.trim().split(/\s+/)[0]??"there";
  if(loaded&&!account)return <main className="public-home"><div className="public-index">CONTEXTBRIDGE <span>·</span> TEAM MEMORY, CARRIED FORWARD</div><div className="public-grid"><section><p className="overline">KNOWLEDGE THAT STAYS WITH THE TEAM</p><h1>Make the next handover<br/>feel like a head start.</h1><p className="public-copy">Capture the decisions, workflows, and lessons your team can’t afford to lose. Find them later with answers grounded in real handovers.</p><div className="public-actions"><Link href="/register" className="button-primary">Create your workspace <ArrowRight size={15}/></Link><Link href="/login" className="button-secondary">Sign in</Link></div><div className="public-proof"><ShieldCheck size={15}/> Consent-first. Searchable. Built for your team.</div></section><aside className="public-feature"><div className="feature-number">01 / 03</div><BookOpen size={23}/><h2>Keep the why,<br/>not just the what.</h2><p>Decisions, launch steps, and lessons in one shared place—with a source behind every answer.</p><div className="feature-rule"/><span>CAPTURE → CONNECT → CARRY FORWARD</span></aside></div></main>;
  return <main className="dashboard-page">
    <section className="dashboard-heading"><div><p className="overline">YOUR TEAM WORKSPACE</p><h1>{account?`Good to see you, ${first}.`:"A shared memory for your team."}</h1><p className="heading-copy">Keep useful decisions, hard-won lessons, and the next steps close at hand.</p></div><div className="heading-actions"><Link href="/query" className="button-secondary"><MessageSquareText size={16}/>Ask a question</Link><Link href="/interview" className="button-primary"><Plus size={16}/>Start a handover</Link></div></section>
    {error&&<div role="alert" className="notice-error">{error} <Link href="/login">Sign in to load your workspace</Link></div>}
    {data?.clubs_count===0&&!error&&<section className="setup-banner"><div className="setup-icon"><FolderKanban size={20}/></div><div><h2>Start with your first club</h2><p>Create a private team space, then invite teammates and capture what they know.</p></div><Link href="/clubs" className="button-primary">Set up workspace <ArrowRight size={15}/></Link></section>}
    <section className="metric-grid" aria-label="Workspace at a glance">
      <Metric icon={<BookOpen size={17}/>} label="Knowledge notes" value={data?.total_chunks} detail="Reviewed and searchable" tone="violet"/>
      <Metric icon={<Users size={17}/>} label="Contributors" value={data?.contributors} detail="People who shared context" tone="green"/>
      <Metric icon={<MessageSquareText size={17}/>} label="Questions this month" value={data?.questions_this_month} detail="Asked across your workspace" tone="amber"/>
      <Metric icon={<CircleHelp size={17}/>} label="Knowledge gaps" value={data?.unanswered} detail="Questions needing a handover" tone="rose"/>
    </section>
    <section className="dashboard-columns">
      <article className="surface topic-surface"><div className="surface-heading"><div><p className="overline">COLLECTED KNOWLEDGE</p><h2>What your team knows</h2></div><Link href="/knowledge" className="small-link">Browse knowledge <ArrowUpRight size={14}/></Link></div>
        {entries.length?<div className="topic-bars">{entries.map(([topic,count],index)=><Link href="/knowledge/chunks" key={topic} className="topic-bar-row"><span className="topic-bar-label">{labels[topic]??topic.replaceAll("_"," ")}</span><span className="topic-bar-track"><i style={{width:`${Math.max(5,count/max*100)}%`,background:colors[index%colors.length]}}/></span><b>{count}</b></Link>)}</div>:<div className="quiet-empty"><BookOpen size={22}/><span>Notes from completed handovers will appear here.</span></div>}
        <div className="surface-foot"><span>{data?.total_entities??0} useful tools and topics found</span><Link href="/knowledge/entities">Explore extracted entities <ArrowRight size={13}/></Link></div>
      </article>
      <article className="surface recent-surface"><div className="surface-heading"><div><p className="overline">LATEST CONTRIBUTIONS</p><h2>Recently shared</h2></div><Link href="/knowledge/chunks" className="small-link">See all <ArrowUpRight size={14}/></Link></div>
        {data?.recent_chunks.length?<div className="recent-items">{data.recent_chunks.map((chunk)=><Link href="/knowledge/chunks" key={chunk.id} className="recent-item"><span className="recent-icon"><BookOpen size={15}/></span><span className="recent-item-copy"><b>{chunk.content.length>66?`${chunk.content.slice(0,66)}…`:chunk.content}</b><small>{chunk.speaker} <span>·</span> {labels[chunk.topic]??chunk.topic}</small></span><time><Clock3 size={12}/>{new Date(chunk.created_at).toLocaleDateString()}</time></Link>)}</div>:<div className="quiet-empty"><Sparkles size={22}/><span>Your team’s new handover notes will show up here.</span></div>}
        <Link href="/interview" className="contribute-link"><span className="contribute-plus"><Plus size={16}/></span><span><b>Add what you know</b><small>Start a guided handover conversation.</small></span><ArrowRight size={15}/></Link>
      </article>
    </section>
    <section className="dashboard-bottom"><div className="bottom-note"><span className="bottom-icon"><ShieldCheck size={16}/></span><span><b>Consent-first by design</b><small>Contributors can review or revoke consent at any time.</small></span><Link href="/privacy">Privacy controls <ArrowRight size={13}/></Link></div><div className="bottom-note"><span className="bottom-icon"><Users size={16}/></span><span><b>Built for handovers</b><small>Invite the people who know how the work gets done.</small></span><Link href="/clubs">Manage your club <ArrowRight size={13}/></Link></div></section>
  </main>;
}
function Metric({icon,label,value,detail,tone}:{icon:React.ReactNode;label:string;value:number|undefined;detail:string;tone:string}){return <article className="metric-card"><span className={`metric-icon ${tone}`}>{icon}</span><div className="metric-value">{value??"—"}</div><div className="metric-label">{label}</div><div className="metric-detail">{detail}</div></article>}
