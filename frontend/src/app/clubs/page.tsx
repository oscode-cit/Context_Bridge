"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowRight, FolderPlus, Plus, UserPlus, Users } from "lucide-react";
import { apiRequest } from "../../lib/api/interview";

type Club = { id: string; name: string; description: string };

export default function ClubsPage() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectName, setProjectName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<Club[]>("/api/clubs");
      setClubs(data);
      setSelected((current) => current || data[0]?.id || "");
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load clubs");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function submitAction(event: FormEvent, action: () => Promise<void>) {
    event.preventDefault(); setBusy(true); setNotice(""); setError("");
    try { await action(); } catch (err) { setError(err instanceof Error ? err.message : "That action could not be completed"); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-5xl px-5 py-10">
    <div className="mb-8 rounded-2xl border border-[#e8e4dc] bg-[#f5f3ee] p-7 sm:p-9">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-violet-700"><Users size={15}/> Workspace setup</div>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Clubs &amp; projects</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Give every team its own home for decisions, workflows, and the knowledge people carry forward.</p>
    </div>
    {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
    <section className="grid gap-3 sm:grid-cols-2">
      {clubs.map((club) => <article key={club.id} className="group rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg hover:shadow-violet-950/5">
        <div className="flex items-start justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><Users size={18}/></span><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">Active</span></div>
        <h2 className="mt-4 font-semibold text-slate-900">{club.name}</h2><p className="mt-1 min-h-10 text-sm leading-5 text-slate-500">{club.description || "A shared space for team knowledge."}</p>
        <Link href={`/interview?club=${club.id}`} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-violet-700">Start a handover <ArrowRight size={14}/></Link>
      </article>)}
      {clubs.length===0&&<div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center sm:col-span-2"><Users className="mx-auto text-slate-300" size={26}/><p className="mt-3 font-medium text-slate-700">Your team’s first workspace starts here</p><p className="mt-1 text-sm text-slate-500">Create a club below, then invite teammates and add projects.</p></div>}
    </section>
    <section className="mt-6 grid gap-4 lg:grid-cols-3">
      <form onSubmit={(event)=>submitAction(event,async()=>{await apiRequest("/api/clubs",{method:"POST",body:JSON.stringify({name,description})});setName("");setDescription("");setNotice("Club created.");await load()})} className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Plus size={17} className="text-violet-700"/>Create a club</h2>
        <input required value={name} onChange={e=>setName(e.target.value)} placeholder="Club name" className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10"/>
        <textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="What is this team about?" rows={2} className="mt-2 w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10"/>
        <button disabled={busy} className="mt-3 w-full rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:opacity-50">{busy?"Creating…":"Create club"}</button>
      </form>
      {clubs.length>0&&<>
        <form onSubmit={(event)=>submitAction(event,async()=>{await apiRequest("/api/projects",{method:"POST",body:JSON.stringify({club_id:selected,name:projectName})});setProjectName("");setNotice("Project added to your club.")})} className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900"><FolderPlus size={17} className="text-violet-700"/>Add a project</h2>
          <select value={selected} onChange={e=>setSelected(e.target.value)} className="mt-4 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">{clubs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input required value={projectName} onChange={e=>setProjectName(e.target.value)} placeholder="Project name" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10"/>
          <button disabled={busy} className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Add project</button>
        </form>
        <form onSubmit={(event)=>submitAction(event,async()=>{await apiRequest(`/api/clubs/${selected}/members`,{method:"POST",body:JSON.stringify({email,role:"member"})});setEmail("");setNotice("Teammate added to the club.")})} className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900"><UserPlus size={17} className="text-violet-700"/>Add a teammate</h2>
          <select value={selected} onChange={e=>setSelected(e.target.value)} className="mt-4 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">{clubs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Registered teammate email" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10"/>
          <button disabled={busy} className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Add teammate</button>
          <p className="mt-2 text-xs text-slate-400">Teammates need an account before you can add them.</p>
        </form>
      </>}
    </section>
  </main>;
}
