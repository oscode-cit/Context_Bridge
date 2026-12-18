"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { Activity, ArrowUpRight, BookOpen, ChevronDown, Command, Compass, FolderKanban, LogOut, MessageSquareText, Settings2, ShieldCheck, Sparkles, Users } from "lucide-react";
import { apiRequest } from "../../lib/api/interview";

type Account={id:string;email:string;name:string;role:string};
type Club={id:string;name:string;description:string};
type Health={api:string;ai:{status:string;model:string|null}};
const nav=[{label:"Overview",href:"/",icon:Compass},{label:"Ask the archive",href:"/query",icon:MessageSquareText},{label:"Knowledge base",href:"/knowledge",icon:BookOpen},{label:"Projects & topics",href:"/knowledge/entities",icon:FolderKanban}];

export function AppShell({children}:{children:ReactNode}){
  const path=usePathname();const router=useRouter();const [account,setAccount]=useState<Account|null>(null);const [clubs,setClubs]=useState<Club[]>([]);const [health,setHealth]=useState<Health|null>(null);const [mobileOpen,setMobileOpen]=useState(false);
  useEffect(()=>{
    apiRequest<Account>("/api/auth/me").then(setAccount).catch(()=>setAccount(null));
    apiRequest<Club[]>("/api/clubs").then(setClubs).catch(()=>setClubs([]));
    apiRequest<Health>("/api/health").then(setHealth).catch(()=>setHealth(null));
  },[path]);
  if(path==="/login"||path==="/register") return <><header className="auth-top"><Link className="wordmark" href="/"><span className="wordmark-icon">C</span>ContextBridge</Link><span>Knowledge that moves with your team.</span></header>{children}</>;
  const active=nav.find(item=>item.href===path||(item.href==="/knowledge"&&path.startsWith("/knowledge/")))?.label??(path.startsWith("/admin")?"Admin":path.startsWith("/interview")?"Handover interview":path.startsWith("/privacy")?"Privacy & consent":path.startsWith("/clubs")?"Clubs & projects":"Workspace");
  function signOut(){localStorage.removeItem("cb_token");setAccount(null);router.push("/login");}
  const side=<><Link href="/" className="wordmark"><span className="wordmark-icon">C</span><span>context<span className="wordmark-light">bridge</span></span></Link>
    <Link href="/clubs" className="workspace-switch"><span className="workspace-avatar">{clubs[0]?.name.slice(0,1).toUpperCase()??"+"}</span><span className="workspace-meta"><b>{clubs[0]?.name??"Set up workspace"}</b><small>{clubs.length?`${clubs.length} team${clubs.length===1?"":"s"} connected`:"Create your first club"}</small></span><ChevronDown size={15}/></Link>
    <p className="sidebar-label">WORKSPACE</p><nav className="side-nav" aria-label="Workspace">{nav.map(({label,href,icon:Icon})=>{const selected=path===href||(href==="/knowledge"&&path.startsWith("/knowledge/"));return <Link key={href} href={href} aria-current={selected?"page":undefined} className={`side-link ${selected?"selected":""}`}><Icon size={17}/><span>{label}</span>{href==="/query"&&<kbd><Command size={10}/> K</kbd>}</Link>})}</nav>
    <p className="sidebar-label sidebar-label-gap">CONTRIBUTE</p><nav className="side-nav" aria-label="Contribute"><Link href="/interview" className={`side-link ${path.startsWith("/interview")?"selected":""}`}><Sparkles size={17}/><span>Share your knowledge</span></Link>{account?.role==="admin"&&<><Link href="/admin/interviews" className="side-link"><Users size={17}/><span>Handover sessions</span></Link><Link href="/admin/queries" className="side-link"><Activity size={17}/><span>Knowledge gaps</span></Link><Link href="/admin/audit" className="side-link"><ShieldCheck size={17}/><span>Privacy audit</span></Link></>}</nav>
    <div className="sidebar-bottom"><div className="ai-health"><span className={`health-dot ${health?.ai.status==="ready"?"online":""}`}/><span><b>{health?.ai.status==="ready"?"Local AI is ready":"Local AI is offline"}</b><small>{health?.ai.status==="ready"?health.ai.model??"Connected":"Using built-in fallback"}</small></span><Settings2 size={15}/></div><button className="account-button" onClick={()=>account?signOut():router.push("/login")}><span className="account-avatar">{account?.name.split(/\s+/).map(s=>s[0]).slice(0,2).join("").toUpperCase()??"?"}</span><span className="workspace-meta"><b>{account?.name??"Sign in"}</b><small>{account?.role??"Connect your account"}</small></span>{account?<LogOut size={15}/>:<ArrowUpRight size={15}/>}</button></div></>;
  return <div className="product-layout"><aside className="desktop-sidebar">{side}</aside>{mobileOpen&&<div className="mobile-scrim" onClick={()=>setMobileOpen(false)}><aside className="mobile-sidebar" onClick={e=>e.stopPropagation()}>{side}</aside></div>}<div className="product-main"><header className="product-topbar"><button className="mobile-menu" onClick={()=>setMobileOpen(!mobileOpen)} aria-label="Toggle navigation"><span/><span/></button><div className="top-crumb">{active}</div><div className="top-actions"><Link href="/query" className="top-search"><MessageSquareText size={15}/><span>Search team knowledge</span><kbd><Command size={10}/> K</kbd></Link><span className={`top-health ${health?.api==="ready"?"": "disconnected"}`} title={health?.api==="ready"?"API connected":"API disconnected"}><i/></span>{account?<button className="top-avatar" aria-label="Sign out" onClick={signOut}>{account.name.slice(0,1).toUpperCase()}</button>:<Link href="/login" className="signin-link">Sign in</Link>}</div></header><div className="product-content">{children}<footer className="product-footer"><span>ContextBridge <span>·</span> Team memory, carried forward</span><Link href="/privacy">Privacy &amp; consent</Link></footer></div></div></div>
}
