"""ContextBridge API. SQLite is the zero-config local development store."""
from __future__ import annotations

import hashlib, hmac, json, os, secrets, sqlite3, time, uuid, re, urllib.request, urllib.error
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field

DB = Path(os.getenv("CONTEXTBRIDGE_DB", Path(__file__).parent / "contextbridge.db"))
SECRET = os.getenv("JWT_SECRET", "dev-only-change-this-secret")
OLLAMA_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2:3b")
app = FastAPI(title="ContextBridge API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:3000").split(","), allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

def conn():
    c=sqlite3.connect(DB); c.row_factory=sqlite3.Row; c.execute("PRAGMA foreign_keys=ON"); return c
def now(): return datetime.now(timezone.utc).isoformat()
def uid(): return str(uuid.uuid4())
def init():
    with conn() as c:
        c.executescript('''CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'member');
        CREATE TABLE IF NOT EXISTS clubs(id TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',created_by TEXT,created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS memberships(club_id TEXT NOT NULL,user_id TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'member',created_at TEXT NOT NULL,PRIMARY KEY(club_id,user_id));
        CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,club_id TEXT NOT NULL,name TEXT NOT NULL,description TEXT DEFAULT '',created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS consents(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,interview_id TEXT,granted INTEGER,scope TEXT,granted_at TEXT,revoked_at TEXT);
        CREATE TABLE IF NOT EXISTS interviews(id TEXT PRIMARY KEY,club_id TEXT,project_id TEXT,user_id TEXT,consent_id TEXT,status TEXT,started_at TEXT,completed_at TEXT,coverage TEXT DEFAULT '{}');
        CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,interview_id TEXT,role TEXT,content TEXT,topic TEXT,created_at TEXT);
        CREATE TABLE IF NOT EXISTS chunks(id TEXT PRIMARY KEY,interview_id TEXT,club_id TEXT,project_id TEXT,content TEXT,chunk_index INTEGER,topic TEXT,speaker TEXT,created_at TEXT);
        CREATE TABLE IF NOT EXISTS entities(id TEXT PRIMARY KEY,club_id TEXT,chunk_id TEXT,name TEXT,type TEXT,canonical_name TEXT,created_at TEXT);
        CREATE TABLE IF NOT EXISTS queries(id TEXT PRIMARY KEY,user_id TEXT,club_id TEXT,question TEXT,answer TEXT,confidence REAL,abstained INTEGER,citations TEXT,created_at TEXT);
        CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY,user_id TEXT,action TEXT,target TEXT,created_at TEXT);''')
init()

def enc(data: dict):
    raw=json.dumps(data,separators=(",",":")).encode(); sig=hmac.new(SECRET.encode(),raw,hashlib.sha256).hexdigest().encode(); import base64; return base64.urlsafe_b64encode(raw).decode().rstrip("=")+"."+sig.decode()
def decode(token: str):
    import base64
    try:
        a,b=token.split("."); raw=base64.urlsafe_b64decode(a+"="*(-len(a)%4)); assert hmac.compare_digest(b,hmac.new(SECRET.encode(),raw,hashlib.sha256).hexdigest()); d=json.loads(raw); assert d["exp"]>time.time(); return d
    except Exception: raise HTTPException(401,"Invalid or expired session")
def current(authorization: str|None=Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "): raise HTTPException(401,"Sign in required")
    d=decode(authorization[7:])
    with conn() as c: r=c.execute("SELECT * FROM users WHERE id=?",(d["sub"],)).fetchone()
    if not r: raise HTTPException(401,"Account not found")
    return dict(r)
def model(**kwargs): return kwargs

class Register(BaseModel): email: EmailStr; name: str=Field(min_length=1,max_length=100); password: str=Field(min_length=8)
class Login(BaseModel): email: EmailStr; password: str
class ClubIn(BaseModel): name: str=Field(min_length=1,max_length=120); description: str=""
class ProjectIn(BaseModel): club_id: str; name: str; description: str=""
class MemberIn(BaseModel): email: EmailStr; role: str="member"
class ConsentIn(BaseModel): interview_id: str|None=None; granted: bool=True; scope: list[str]=Field(min_length=1)
class StartIn(BaseModel): club_id: str; project_id: str|None=None; consent_id: str
class MessageIn(BaseModel): content: str=Field(min_length=1,max_length=12000)
class QueryIn(BaseModel): question: str=Field(min_length=2,max_length=2000); club_id: str|None=None

def userout(r): return {"id":r["id"],"email":r["email"],"name":r["name"],"role":r["role"]}
def interviewout(r):
    d=dict(r); d["coverage"]=json.loads(d.get("coverage") or "{}"); return d
def nextq(topic, prior):
    prompts={"projects":"What were the main projects you worked on, and what should the next person know?","technical_decisions":"Which technical decision had the biggest impact, and why did you choose that approach?","workflows":"Walk me through an important workflow or deployment process someone new should follow.","contacts":"Which roles or teams should the next maintainer coordinate with?","failures":"What broke or surprised you, and what would you do differently?","events":"What should someone know to run your club’s events smoothly?","handover":"What are the most important tasks to complete in the first few weeks?"}
    return prompts.get(topic,"Could you share one more practical detail about that?")
def local_llm(prompt:str,system:str="") -> str|None:
    """Call a local Ollama model without making it a required dependency."""
    payload=json.dumps({"model":OLLAMA_MODEL,"prompt":prompt,"system":system,"stream":False,"options":{"temperature":0.25}}).encode()
    req=urllib.request.Request(OLLAMA_URL+"/api/generate",data=payload,headers={"Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(req,timeout=20) as response: return json.loads(response.read()).get("response","").strip() or None
    except (urllib.error.URLError,TimeoutError,ValueError): return None
def clean_and_redact(value:str)->str:
    value=re.sub(r"\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b","[email redacted]",value)
    value=re.sub(r"(?<!\w)(?:\+?\d[\d ().-]{7,}\d)(?!\w)","[phone redacted]",value)
    value=re.sub(r"\b(?:um+|uh+|erm+|you know)\b[,.]?\s*","",value,flags=re.I)
    return re.sub(r"\s+"," ",value).strip()
def extract_entities(content:str):
    patterns=[("tool",r"\b(?:GitHub|GitLab|Docker|Kubernetes|PostgreSQL|Supabase|Cloudflare|Ollama|Python|React|Next\.js|FastAPI|Figma|Notion|Slack|Discord)\b"),("event",r"\b(?:hackathon|demo day|orientation|workshop|conference|competition)\b")]
    found=[]
    for kind,pattern in patterns:
        for name in re.findall(pattern,content,re.I):
            canonical=re.sub(r"[^a-z0-9]+","-",name.lower()).strip("-")
            if canonical not in {e[1] for e in found}: found.append((name,canonical,kind))
    return found
TOPICS=["projects","technical_decisions","workflows","contacts","failures","events","handover"]

@app.get("/health")
def health(): return {"status":"ok","time":now()}
@app.get("/api/health")
def service_health():
    try:
        with urllib.request.urlopen(OLLAMA_URL+"/api/tags",timeout=1) as response:
            payload=json.loads(response.read()); installed=[m.get("name","") for m in payload.get("models",[])]; available=any(m.split(":")[0]==OLLAMA_MODEL.split(":")[0] for m in installed)
        ai={"status":"ready" if available else "model_missing","model":OLLAMA_MODEL if available else None}
    except (urllib.error.URLError,TimeoutError,ValueError): ai={"status":"offline","model":None}
    return {"api":"ready","ai":ai}
@app.get("/api/dashboard")
def dashboard(u=Depends(current)):
    with conn() as c:
        club_ids=[r["club_id"] for r in c.execute("SELECT club_id FROM memberships WHERE user_id=?",(u["id"],)).fetchall()]
        if not club_ids: return {"clubs_count":0,"total_chunks":0,"total_entities":0,"contributors":0,"questions_this_month":0,"unanswered":0,"topics":{},"recent_chunks":[]}
        marks=",".join("?" for _ in club_ids)
        topics={r["topic"]:r["n"] for r in c.execute(f"SELECT topic,COUNT(*) n FROM chunks WHERE club_id IN ({marks}) GROUP BY topic",club_ids)}
        chunks=c.execute(f"SELECT ch.id,ch.content,ch.topic,ch.created_at,u.name speaker FROM chunks ch JOIN interviews i ON i.id=ch.interview_id JOIN users u ON u.id=i.user_id WHERE ch.club_id IN ({marks}) ORDER BY ch.created_at DESC LIMIT 4",club_ids).fetchall()
        contributors=c.execute(f"SELECT COUNT(DISTINCT user_id) FROM interviews WHERE club_id IN ({marks})",club_ids).fetchone()[0]
        month=datetime.now(timezone.utc).strftime("%Y-%m")
        questions=c.execute("SELECT COUNT(*) FROM queries WHERE user_id=? AND created_at LIKE ?",(u["id"],month+"%" )).fetchone()[0]
        unanswered=c.execute(f"SELECT COUNT(*) FROM queries WHERE abstained=1 AND club_id IN ({marks})",club_ids).fetchone()[0]
        entities=c.execute(f"SELECT COUNT(*) FROM entities WHERE club_id IN ({marks})",club_ids).fetchone()[0]
        return {"clubs_count":len(club_ids),"total_chunks":sum(topics.values()),"total_entities":entities,"contributors":contributors,"questions_this_month":questions,"unanswered":unanswered,"topics":topics,"recent_chunks":[dict(x) for x in chunks]}
@app.post("/api/auth/register",status_code=201)
def register(x:Register):
    salt=secrets.token_bytes(16); pw=salt.hex()+":"+hashlib.scrypt(x.password.encode(),salt=salt,n=2**14,r=8,p=1).hex(); ident=uid()
    try:
        with conn() as c:
            role="admin" if c.execute("SELECT COUNT(*) FROM users").fetchone()[0]==0 else "member"
            c.execute("INSERT INTO users VALUES(?,?,?,?,?)",(ident,x.email,x.name,pw,role))
    except sqlite3.IntegrityError: raise HTTPException(409,"Email already registered")
    return {"user":{"id":ident,"email":x.email,"name":x.name,"role":role},"token":enc({"sub":ident,"exp":time.time()+86400*7})}
@app.post("/api/auth/login")
def login(x:Login):
    with conn() as c: r=c.execute("SELECT * FROM users WHERE email=?",(x.email,)).fetchone()
    if not r: raise HTTPException(401,"Email or password is incorrect")
    salt,pwh=r["password"].split(":",1)
    if not hmac.compare_digest(pwh,hashlib.scrypt(x.password.encode(),salt=bytes.fromhex(salt),n=2**14,r=8,p=1).hex()): raise HTTPException(401,"Email or password is incorrect")
    return {"user":userout(r),"token":enc({"sub":r["id"],"exp":time.time()+86400*7})}
@app.get("/api/auth/me")
def me(u=Depends(current)): return userout(u)
@app.get("/api/clubs")
def clubs(u=Depends(current)):
    with conn() as c: return [dict(r) for r in c.execute("SELECT c.* FROM clubs c JOIN memberships m ON m.club_id=c.id WHERE m.user_id=? ORDER BY c.created_at",(u["id"],))]
@app.post("/api/clubs",status_code=201)
def create_club(x:ClubIn,u=Depends(current)):
    i=uid()
    with conn() as c:
        t=now(); c.execute("INSERT INTO clubs VALUES(?,?,?,?,?)",(i,x.name,x.description,u["id"],t)); c.execute("INSERT INTO memberships VALUES(?,?,?,?)",(i,u["id"],"admin",t))
    return {"id":i,"name":x.name,"description":x.description,"created_by":u["id"],"created_at":t}
def require_member(club_id:str,user_id:str,c):
    if not c.execute("SELECT 1 FROM memberships WHERE club_id=? AND user_id=?",(club_id,user_id)).fetchone(): raise HTTPException(403,"You are not a member of this club")
@app.post("/api/clubs/{club_id}/members",status_code=201)
def add_member(club_id:str,x:MemberIn,u=Depends(current)):
    with conn() as c:
        require_member(club_id,u["id"],c)
        owner=c.execute("SELECT role FROM memberships WHERE club_id=? AND user_id=?",(club_id,u["id"])).fetchone()
        if owner["role"]!="admin": raise HTTPException(403,"Club admin role required")
        target=c.execute("SELECT id FROM users WHERE email=?",(x.email,)).fetchone()
        if not target: raise HTTPException(404,"Create an account for this teammate first")
        c.execute("INSERT OR IGNORE INTO memberships VALUES(?,?,?,?)",(club_id,target["id"],x.role,now()))
        return {"club_id":club_id,"user_id":target["id"],"role":x.role}
@app.get("/api/clubs/{club_id}/projects")
def projects(club_id:str,u=Depends(current)):
    with conn() as c: require_member(club_id,u["id"],c); return [dict(r) for r in c.execute("SELECT * FROM projects WHERE club_id=?",(club_id,))]
@app.post("/api/projects",status_code=201)
def create_project(x:ProjectIn,u=Depends(current)):
    i=uid()
    with conn() as c: require_member(x.club_id,u["id"],c); c.execute("INSERT INTO projects VALUES(?,?,?,?,?)",(i,x.club_id,x.name,x.description,now()))
    return {"id":i,"club_id":x.club_id,"name":x.name,"description":x.description,"created_at":now()}
@app.post("/api/consent",status_code=201)
def consent(x:ConsentIn,u=Depends(current)):
    i=uid(); t=now()
    with conn() as c:
        c.execute("INSERT INTO consents VALUES(?,?,?,?,?,?,NULL)",(i,u["id"],x.interview_id,int(x.granted),json.dumps(x.scope),t))
        c.execute("INSERT INTO audit VALUES(?,?,?,?,?)",(uid(),u["id"],"consent.granted",i,t))
    return {"id":i,"user_id":u["id"],"interview_id":x.interview_id,"granted":x.granted,"scope":x.scope,"granted_at":t,"revoked_at":None}
@app.get("/api/consent/me")
def consents(u=Depends(current)):
    with conn() as c: rows=c.execute("SELECT * FROM consents WHERE user_id=?",(u["id"],)).fetchall()
    return [{**dict(r),"granted":bool(r["granted"]),"scope":json.loads(r["scope"])} for r in rows]
@app.post("/api/consent/{cid}/revoke")
def revoke(cid:str,u=Depends(current)):
    t=now()
    with conn() as c:
        r=c.execute("SELECT * FROM consents WHERE id=? AND user_id=?",(cid,u["id"])).fetchone()
        if not r: raise HTTPException(404,"Consent not found")
        c.execute("UPDATE consents SET granted=0,revoked_at=? WHERE id=?",(t,cid))
        if r["interview_id"]:
            chunk_ids=[x["id"] for x in c.execute("SELECT id FROM chunks WHERE interview_id=?",(r["interview_id"],)).fetchall()]
            for q in c.execute("SELECT id,citations FROM queries").fetchall():
                cites=json.loads(q["citations"])
                if any(z.get("chunk_id") in chunk_ids for z in cites):
                    cites=[{**z,"quote":"","source_removed":True} if z.get("chunk_id") in chunk_ids else z for z in cites]
                    c.execute("UPDATE queries SET citations=?,answer=? WHERE id=?",(json.dumps(cites),"Some sources for this answer have been removed." if cites else "Source removed",q["id"]))
            c.execute("DELETE FROM chunks WHERE interview_id=?",(r["interview_id"],)); c.execute("DELETE FROM messages WHERE interview_id=?",(r["interview_id"],)); c.execute("UPDATE interviews SET status='deleted' WHERE id=?",(r["interview_id"],))
        c.execute("INSERT INTO audit VALUES(?,?,?,?,?)",(uid(),u["id"],"consent.revoked",cid,t))
    return {**dict(r),"granted":False,"scope":json.loads(r["scope"]),"revoked_at":t}
@app.get("/api/privacy/deletions")
def deletion_status(u=Depends(current)):
    with conn() as c: rows=c.execute("SELECT * FROM consents WHERE user_id=?",(u["id"],)).fetchall()
    return [{"interview_id":r["interview_id"],"consent_id":r["id"],"status":"active" if r["granted"] else "deleted","updated_at":r["revoked_at"] or r["granted_at"]} for r in rows]
@app.post("/api/interviews",status_code=201)
def start(x:StartIn,u=Depends(current)):
    with conn() as c:
        require_member(x.club_id,u["id"],c)
        co=c.execute("SELECT * FROM consents WHERE id=? AND user_id=? AND granted=1",(x.consent_id,u["id"])).fetchone()
        if not co: raise HTTPException(403,"Active consent is required")
        i=uid(); t=now(); c.execute("INSERT INTO interviews VALUES(?,?,?,?,?,?,?,?,?)",(i,x.club_id,x.project_id,u["id"],x.consent_id,"in_progress",t,None,json.dumps({k:{"asked":0,"minimum":1} for k in TOPICS})))
        c.execute("UPDATE consents SET interview_id=? WHERE id=?",(i,x.consent_id)); m=uid(); c.execute("INSERT INTO messages VALUES(?,?,?,?,?,?)",(m,i,"ai",nextq(TOPICS[0],[]),TOPICS[0],t)); r=c.execute("SELECT * FROM interviews WHERE id=?",(i,)).fetchone()
    return {"interview":interviewout(r),"id":i,"club_id":x.club_id,"project_id":x.project_id,"interviewee_id":u["id"],"consent_id":x.consent_id,"status":"in_progress","started_at":t,"messages":[{"id":m,"role":"ai","content":nextq(TOPICS[0],[]),"topic":TOPICS[0],"created_at":t}]}
@app.get("/api/interviews")
def list_interviews(u=Depends(current)):
    with conn() as c: rows=c.execute("SELECT * FROM interviews WHERE user_id=? ORDER BY started_at DESC",(u["id"],)).fetchall()
    return [interviewout(r) for r in rows]
def owned(i,u,c):
    r=c.execute("SELECT * FROM interviews WHERE id=? AND user_id=?",(i,u["id"])).fetchone()
    if not r: raise HTTPException(404,"Interview not found")
    return r
@app.get("/api/interviews/{iid}")
def get_interview(iid:str,u=Depends(current)):
    with conn() as c:
        r=owned(iid,u,c); ms=[dict(x) for x in c.execute("SELECT * FROM messages WHERE interview_id=? ORDER BY created_at",(iid,))]
    return {"interview":interviewout(r),"messages":ms}
@app.post("/api/interviews/{iid}/messages")
def send(iid:str,x:MessageIn,u=Depends(current)):
    with conn() as c:
        r=owned(iid,u,c)
        if r["status"]!="in_progress": raise HTTPException(409,"Interview is not active")
        ms=c.execute("SELECT * FROM messages WHERE interview_id=? ORDER BY created_at",(iid,)).fetchall(); topic=TOPICS[min(sum(m["role"]=="user" for m in ms),len(TOPICS)-1)]; t=now(); userm=uid(); aim=uid()
        c.execute("INSERT INTO messages VALUES(?,?,?,?,?,?)",(userm,iid,"user",x.content,topic,t)); nexttopic=TOPICS[min(TOPICS.index(topic)+1,len(TOPICS)-1)]
        history="\n".join(f"{m['role']}: {m['content']}" for m in ms[-8:])
        q=local_llm(f"Conversation so far:\n{history}\n\nThe latest answer was: {x.content}\nAsk one concise, useful follow-up question about {nexttopic}. If the answer already covers this area, ask a practical next question.","You conduct a warm, focused technical team handover interview. Ask exactly one question, do not invent facts, and stay on the requested topic.") or nextq(nexttopic,ms)
        c.execute("INSERT INTO messages VALUES(?,?,?,?,?,?)",(aim,iid,"ai",q,nexttopic,now())); cov=json.loads(r["coverage"]); cov[topic]["asked"]+=1; c.execute("UPDATE interviews SET coverage=? WHERE id=?",(json.dumps(cov),iid)); ir=c.execute("SELECT * FROM interviews WHERE id=?",(iid,)).fetchone()
    return {"user_message":{"id":userm,"role":"user","content":x.content,"topic":topic,"created_at":t},"ai_message":{"id":aim,"role":"ai","content":q,"topic":nexttopic,"created_at":now()},"interview":interviewout(ir)}
@app.post("/api/interviews/{iid}/pause")
def pause(iid:str,u=Depends(current)):
    with conn() as c:
        owned(iid,u,c); c.execute("UPDATE interviews SET status='paused' WHERE id=?",(iid,)); return interviewout(c.execute("SELECT * FROM interviews WHERE id=?",(iid,)).fetchone())
@app.post("/api/interviews/{iid}/resume")
def resume(iid:str,u=Depends(current)):
    with conn() as c:
        owned(iid,u,c); c.execute("UPDATE interviews SET status='in_progress' WHERE id=?",(iid,)); return interviewout(c.execute("SELECT * FROM interviews WHERE id=?",(iid,)).fetchone())
@app.post("/api/interviews/{iid}/complete")
def complete(iid:str,u=Depends(current)):
    with conn() as c:
        r=owned(iid,u,c); t=now(); c.execute("UPDATE interviews SET status='completed',completed_at=? WHERE id=?",(t,iid))
        c.execute("INSERT INTO audit VALUES(?,?,?,?,?)",(uid(),u["id"],"interview.completed",iid,t))
        return interviewout(c.execute("SELECT * FROM interviews WHERE id=?",(iid,)).fetchone())
@app.post("/api/interviews/{iid}/process",status_code=202)
def process(iid:str,u=Depends(current)):
    with conn() as c:
        r=owned(iid,u,c)
        if r["status"] not in ("completed","processed"): raise HTTPException(409,"Complete the interview before processing it")
        if r["status"]=="processed": return {"status":"processed","chunks_created":c.execute("SELECT COUNT(*) FROM chunks WHERE interview_id=?",(iid,)).fetchone()[0]}
        consent_row=c.execute("SELECT scope,granted FROM consents WHERE id=?",(r["consent_id"],)).fetchone()
        scopes=json.loads(consent_row["scope"]) if consent_row and consent_row["granted"] else []
        if "knowledge_base" not in scopes:
            c.execute("UPDATE interviews SET status='processed' WHERE id=?",(iid,)); return {"status":"processed","chunks_created":0,"message":"Knowledge base indexing was not included in consent."}
        # Delete previous output first so retries never duplicate chunks/entities.
        old=[z["id"] for z in c.execute("SELECT id FROM chunks WHERE interview_id=?",(iid,)).fetchall()]
        if old:
            c.executemany("DELETE FROM entities WHERE chunk_id=?",[(z,) for z in old]); c.execute("DELETE FROM chunks WHERE interview_id=?",(iid,))
        messages=c.execute("SELECT * FROM messages WHERE interview_id=? AND role='user' ORDER BY created_at",(iid,)).fetchall(); created=0
        for n,m in enumerate(messages):
            content=clean_and_redact(m["content"])
            for j in range(0,len(content),900):
                part=content[j:j+900]
                if not part: continue
                chunk_id=uid(); c.execute("INSERT INTO chunks VALUES(?,?,?,?,?,?,?,?,?)",(chunk_id,iid,r["club_id"],r["project_id"],part,n,m["topic"],u["name"],now())); created+=1
                for entity,canonical,kind in extract_entities(part): c.execute("INSERT INTO entities VALUES(?,?,?,?,?,?,?)",(uid(),r["club_id"],chunk_id,entity,kind,canonical,now()))
        c.execute("UPDATE interviews SET status='processed' WHERE id=?",(iid,)); return {"status":"processed","chunks_created":created}
@app.get("/api/interviews/{iid}/transcript")
def transcript(iid:str,u=Depends(current)):
    with conn() as c:
        r=owned(iid,u,c); ms=[dict(x) for x in c.execute("SELECT * FROM messages WHERE interview_id=? ORDER BY created_at",(iid,))]
    return {"interview_id":iid,"club_id":r["club_id"],"project_id":r["project_id"],"interviewee_id":u["id"],"messages":ms}
@app.get("/api/interviews/{iid}/summary")
def summary(iid:str,u=Depends(current)):
    with conn() as c:
        r=owned(iid,u,c); ms=c.execute("SELECT topic,content FROM messages WHERE interview_id=? AND role='user'",(iid,)).fetchall()
    takeaways=[clean_and_redact(m["content"]) for m in ms]
    rendered=local_llm("Summarize these technical team handover notes in 2-3 concise sentences. Use only the notes.\n\n"+"\n".join(takeaways),"You write clear handover summaries grounded in the provided transcript.") if takeaways else None
    return {"interview_id":iid,"summary":rendered or ("Key handover notes from your interview: "+" ".join(takeaways[:2])),"topics_covered":list(dict.fromkeys(m["topic"] for m in ms)),"key_takeaways":takeaways,"processing_status":"processed" if r["status"]=="processed" else "pending"}
@app.get("/api/knowledge/overview")
def knowledge_overview(club_id:str|None=None,u=Depends(current)):
    with conn() as c:
        if club_id: require_member(club_id,u["id"],c)
        if club_id: rows=c.execute("SELECT topic,COUNT(*) n FROM chunks WHERE club_id=? GROUP BY topic",(club_id,)).fetchall()
        else: rows=c.execute("SELECT ch.topic,COUNT(*) n FROM chunks ch JOIN memberships m ON m.club_id=ch.club_id WHERE m.user_id=? GROUP BY ch.topic",(u["id"],)).fetchall()
        if club_id: entity_count=c.execute("SELECT COUNT(*) FROM entities WHERE club_id=?",(club_id,)).fetchone()[0]
        else: entity_count=c.execute("SELECT COUNT(*) FROM entities e JOIN memberships m ON m.club_id=e.club_id WHERE m.user_id=?",(u["id"],)).fetchone()[0]
    topics={r["topic"]:r["n"] for r in rows}; return {"total_chunks":sum(topics.values()),"total_entities":entity_count,"topics":topics}
@app.get("/api/knowledge/chunks")
def list_chunks(club_id:str|None=None,topic:str|None=None,q:str|None=None,u=Depends(current)):
    sql="SELECT ch.* FROM chunks ch JOIN memberships m ON m.club_id=ch.club_id WHERE m.user_id=?"; args=[u["id"]]
    if club_id: sql+=" AND ch.club_id=?"; args.append(club_id)
    if topic: sql+=" AND ch.topic=?"; args.append(topic)
    if q: sql+=" AND ch.content LIKE ?"; args.append("%"+q+"%")
    with conn() as c: rows=c.execute(sql+" ORDER BY created_at DESC",args).fetchall()
    return [dict(r) for r in rows]
@app.get("/api/knowledge/chunks/{chunk_id}")
def chunk(chunk_id:str,u=Depends(current)):
    with conn() as c:
        r=c.execute("SELECT ch.* FROM chunks ch JOIN memberships m ON m.club_id=ch.club_id WHERE ch.id=? AND m.user_id=?",(chunk_id,u["id"])).fetchone()
    if not r: raise HTTPException(404,"Chunk not found")
    return dict(r)
@app.get("/api/knowledge/entities")
def entities(club_id:str|None=None,type:str|None=None,u=Depends(current)):
    sql="SELECT e.* FROM entities e JOIN memberships m ON m.club_id=e.club_id WHERE m.user_id=?"; args=[u["id"]]
    if club_id: sql+=" AND e.club_id=?"; args.append(club_id)
    if type: sql+=" AND e.type=?"; args.append(type)
    with conn() as c: return [dict(r) for r in c.execute(sql+" ORDER BY e.name",args)]
@app.post("/api/query")
def query(x:QueryIn,u=Depends(current)):
    import re, math
    tokens={w for w in re.findall(r"[a-z0-9]+",x.question.lower()) if len(w)>2}
    with conn() as c:
        if x.club_id: require_member(x.club_id,u["id"],c)
        rows=c.execute("SELECT ch.* FROM chunks ch JOIN memberships m ON m.club_id=ch.club_id WHERE m.user_id=? AND (? IS NULL OR ch.club_id=?)",(u["id"],x.club_id,x.club_id)).fetchall()
    docs=[set(re.findall(r"[a-z0-9]+",r["content"].lower())) for r in rows]
    df={t:sum(t in d for d in docs) for t in tokens}
    qv={t:math.log(1+(len(rows)+1)/(df[t]+1)) for t in tokens}
    ranked=[]
    for r,d in zip(rows,docs):
        dv={t:math.log(1+len(d)/(1+sum(t in other for other in docs))) for t in d if t in tokens}
        dot=sum(qv[t]*dv.get(t,0) for t in tokens); normq=math.sqrt(sum(v*v for v in qv.values())); normd=math.sqrt(sum(v*v for v in dv.values()))
        ranked.append((dot/(normq*normd) if normq and normd else 0,r))
    ranked.sort(key=lambda z:z[0],reverse=True)
    hits=[(s,r) for s,r in ranked if s>=0.12][:3]; abstained=not hits; confidence=0 if abstained else min(.96,.38+hits[0][0]*.75)
    citations=[{"chunk_id":r["id"],"interview_id":r["interview_id"],"quote":r["content"],"relevance_score":round(s,3),"source_removed":False} for s,r in hits]
    context="\n".join(f"[{i+1}] {c['quote']}" for i,c in enumerate(citations))
    generated=local_llm(f"Question: {x.question}\n\nRetrieved source excerpts:\n{context}\n\nAnswer using only these excerpts. Cite claims using [1], [2], etc. If the excerpts do not answer the question, say you could not find it.","You answer questions for a technical club from supplied handover excerpts only. Never use outside knowledge or invent details. Keep the answer concise and preserve source citation markers.") if not abstained else None
    answer="I couldn’t find this in the team’s shared knowledge yet." if abstained else (generated or "Here’s what the team has documented: "+" ".join(f"[{i+1}] {c['quote']}" for i,c in enumerate(citations)))
    ident=uid()
    with conn() as c: c.execute("INSERT INTO queries VALUES(?,?,?,?,?,?,?,?,?)",(ident,u["id"],x.club_id,x.question,answer,confidence,int(abstained),json.dumps(citations),now()))
    return {"query_id":ident,"answer":answer,"confidence":confidence,"abstained":abstained,"citations":citations,"latency_ms":1}
@app.get("/api/admin/queries")
def admin_queries(u=Depends(current)):
    if u["role"]!="admin": raise HTTPException(403,"Admin role required")
    with conn() as c: return [{**dict(r),"citations":json.loads(r["citations"]),"abstained":bool(r["abstained"])} for r in c.execute("SELECT * FROM queries ORDER BY created_at DESC")]
@app.get("/api/admin/interviews")
def admin_interviews(u=Depends(current)):
    if u["role"]!="admin": raise HTTPException(403,"Admin role required")
    with conn() as c: return [dict(r) for r in c.execute("SELECT i.id,i.club_id,i.project_id,i.user_id interviewee_id,i.status,i.started_at,i.completed_at,i.coverage,u.name interviewee_name FROM interviews i JOIN users u ON u.id=i.user_id ORDER BY i.started_at DESC")]
@app.get("/api/admin/interviews/{iid}/transcript")
def admin_transcript(iid:str,u=Depends(current)):
    if u["role"]!="admin": raise HTTPException(403,"Admin role required")
    with conn() as c:
        r=c.execute("SELECT i.*,c.scope FROM interviews i JOIN consents c ON c.id=i.consent_id WHERE i.id=?",(iid,)).fetchone()
        if not r: raise HTTPException(404,"Interview not found")
        if "admin_review" not in json.loads(r["scope"]): raise HTTPException(403,"Interviewee has not granted transcript review consent")
        return {"interview_id":iid,"messages":[dict(m) for m in c.execute("SELECT * FROM messages WHERE interview_id=? ORDER BY created_at",(iid,))]}
@app.get("/api/admin/audit")
def audit(u=Depends(current)):
    if u["role"]!="admin": raise HTTPException(403,"Admin role required")
    with conn() as c: return [dict(r) for r in c.execute("SELECT * FROM audit ORDER BY created_at DESC")]
