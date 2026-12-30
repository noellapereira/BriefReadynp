import { useEffect, useState } from 'react';
import {
  ArrowUpRight, Check, ChevronDown, CircleHelp, Clipboard, Clock3, Download, FileText,
  LayoutDashboard, LoaderCircle, Menu, Plus, Search, Sparkles,
  TriangleAlert, X,
} from 'lucide-react';
import { downloadProjectPlan } from './pdfExport.js';
import { isBriefConfirmed } from './taskPlanner.js';

const EXAMPLE_REQUEST = 'Build me a modern, user-friendly website ASAP. It should have a homepage, about page, and contact form. The site needs to work on mobile. I will provide the photos and copy.';
const STORAGE_KEY = 'briefready-projects-v1';
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

function readProjects() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}

function App() {
  const [projects, setProjects] = useState(readProjects);
  const [activeId, setActiveId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const activeProject = projects.find((project) => project.id === activeId);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(projects)); }, [projects]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function startProject() {
    setCreating(true);
    setMenuOpen(false);
  }

  async function createProject({ name, request }) {
    const project = { id: crypto.randomUUID(), name: name.trim() || request.trim().split(/[.!?\n]/)[0].slice(0, 42), request: request.trim(), createdAt: new Date().toISOString(), analysis: null, analyzing: true };
    setProjects((current) => [project, ...current]);
    setActiveId(project.id);
    setCreating(false);
    try {
      const response = await fetch(`${API_BASE_URL}/api/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request: project.request }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Analysis failed.');
      setProjects((current) => current.map((item) => item.id === project.id ? { ...item, analysis: result, analyzing: false } : item));
    } catch (error) {
      setProjects((current) => current.map((item) => item.id === project.id ? { ...item, analyzing: false, error: error.message } : item));
    }
  }

  function updateProject(id, patch) {
    setProjects((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  async function reanalyzeProject(id, request) {
    updateProject(id, { request, analysis: null, analyzing: true, error: '' });
    try {
      const response = await fetch(`${API_BASE_URL}/api/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Analysis failed.');
      updateProject(id, { analysis: result, analyzing: false });
    } catch (error) {
      updateProject(id, { analyzing: false, error: error.message });
    }
  }

  async function copySummary() {
    if (!activeProject?.analysis) return;
    const lines = activeProject.analysis.requirements.map((item) => `${item.label} (${item.status}): ${item.value || 'Not mentioned'}`);
    const questions = activeProject.analysis.questions.map((item) => `Ask: ${item.question}`);
    await navigator.clipboard.writeText(`${activeProject.name}\n\n${lines.join('\n')}\n\n${questions.join('\n')}`);
    setToast('Brief summary copied');
  }

  function downloadTaskPlan() {
    if (!activeProject) return;
    try {
      downloadProjectPlan(activeProject);
      setToast('Project task planner downloaded');
    } catch (error) {
      setToast(error.message);
    }
  }

  const visibleProjects = projects.filter((project) => project.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="app-shell min-h-screen">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`} aria-label="Main navigation">
        <button className="brand" onClick={() => { setActiveId(projects[0]?.id || null); setCreating(false); }} aria-label="BriefReady home">
          <span className="brand-mark">b.</span><span>BriefReady</span>
        </button>
        <div className="side-label">Workspace</div>
        <button className={`nav-item ${!creating && !activeProject ? 'nav-active' : ''}`} onClick={() => { setCreating(false); setActiveId(null); setMenuOpen(false); }}><LayoutDashboard size={17} /> Overview</button>
        <button className={`nav-item ${creating ? 'nav-active' : ''}`} onClick={startProject}><Plus size={17} /> New project</button>
        <div className="project-head"><span>Recent projects</span><button aria-label="Search projects" title="Search projects" onClick={() => document.getElementById('project-search')?.focus()}><Search size={15} /></button></div>
        {projects.length > 2 && <input id="project-search" className="project-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a project" aria-label="Find a project" />}
        <div className="project-list">
          {visibleProjects.slice(0, 7).map((project) => <button key={project.id} className={`project-link ${project.id === activeId ? 'project-link-active' : ''}`} onClick={() => { setActiveId(project.id); setCreating(false); setMenuOpen(false); }}><span className="project-dot" />{project.name}</button>)}
        </div>
        <div className="side-account"><span className="account-avatar">B</span><span><strong>BriefReady workspace</strong><small>Freelancer account</small></span><ChevronDown size={15} /></div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMenuOpen((open) => !open)}><Menu size={19} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{creating ? 'New project' : activeProject?.name || 'Overview'}</strong></div>
          <div className="topbar-right"><span className="saved-indicator"><span className="saved-dot" /> Saved in this browser</span></div>
        </header>

        <div className="content-wrap">
          {creating ? <CreateProject onCancel={() => setCreating(false)} onCreate={createProject} />
            : activeProject ? <ProjectView project={activeProject} onCopy={copySummary} onNew={startProject} onDownloadPdf={downloadTaskPlan} onEdit={(request) => reanalyzeProject(activeProject.id, request)} onSaveBrief={(requirements) => updateProject(activeProject.id, { analysis: { ...activeProject.analysis, requirements } })} onAnalyze={() => reanalyzeProject(activeProject.id, activeProject.request)} />
              : <Overview projects={projects} onNew={startProject} onSelect={(id) => setActiveId(id)} />}
        </div>
        {toast && <div className="toast" role="status"><Check size={16} />{toast}</div>}
      </main>
      {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    </div>
  );
}

function Overview({ projects, onNew, onSelect }) {
  return <section className="overview-page">
    <div className="overview-kicker"><span className="kicker-rule" /> Your workspace</div>
    <div className="overview-title-row"><div><h1>Understand first.<br /><em>Build right.</em></h1><p className="overview-lede">Make the unspoken visible before it becomes a problem.</p></div><div className="orbit-stamp"><Sparkles size={20} /><span>Clear work<br />starts here</span></div></div>
    <div className="create-strip"><div className="strip-icon"><FileText size={20} /></div><div><h2>Start with what you know</h2><p><strong>Start with what you have. We'll help you figure out what's missing.</strong></p></div><button className="button button-dark" onClick={onNew}><Plus size={16} /> New project</button></div>
    <div className="recent-section"><div className="section-title-row"><div><div className="eyebrow">Your workbench</div><h2>Recent projects</h2></div><span className="item-count">{projects.length} {projects.length === 1 ? 'project' : 'projects'}</span></div>
      {projects.length ? <div className="overview-projects">{projects.map((project) => <button className="overview-project" key={project.id} onClick={() => onSelect(project.id)}><span className="overview-project-icon"><FileText size={18} /></span><span className="overview-project-copy"><strong>{project.name}</strong><small>{new Date(project.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</small></span><span className="project-state">{project.analyzing ? 'Analyzing' : project.error ? 'Try again' : project.analysis ? 'Brief in progress' : 'Request added'}</span><ArrowUpRight size={16} /></button>)}</div> : <div className="empty-recent"><span className="empty-mark">01</span><p>Your first project will show up here.</p><button className="text-button" onClick={onNew}>Create a project <ArrowUpRight size={14} /></button></div>}
    </div>
    <div className="overview-foot"><span>BUILT FOR THE SPACE BETWEEN “SOUNDS GOOD” AND “DONE.”</span><span>01 — UNDERSTAND</span></div>
  </section>;
}

function CreateProject({ onCancel, onCreate }) {
  const [name, setName] = useState('');
  const [request, setRequest] = useState('');
  const [error, setError] = useState('');
  function submit(event) {
    event.preventDefault();
    if (!request.trim()) { setError('Add the request you received to get started.'); return; }
    onCreate({ name, request });
  }
  return <section className="create-page">
    <button className="back-link" onClick={onCancel}><X size={15} /> Close</button>
    <div className="create-layout"><div className="create-intro"><div className="eyebrow"><span className="eyebrow-number">01</span> Project creation</div><h1>Start with<br /><em>the raw ask.</em></h1><p>Paste the message as it arrived. Half-formed thoughts and all. We’ll sort what’s there, then show what still needs a conversation.</p><div className="note-line"><Sparkles size={15} /><span>Your original request stays attached to the brief.</span></div></div>
      <form className="request-form" onSubmit={submit}><label htmlFor="project-name">Project name <span>OPTIONAL</span></label><input id="project-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Studio website refresh" maxLength={70} />
        <label htmlFor="project-request">Client request <span>REQUIRED</span></label><textarea id="project-request" value={request} onChange={(event) => { setRequest(event.target.value); setError(''); }} placeholder={'Paste the email, message, or notes here…\n\n“Build me a modern, user-friendly website ASAP.”'} maxLength={12000} rows={8} autoFocus />
        <div className="form-meta"><span>{request.length.toLocaleString()} / 12,000</span><button type="button" className="example-button" onClick={() => { setRequest(EXAMPLE_REQUEST); if (!name) setName('Studio website refresh'); }}>Use example request</button></div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="form-actions"><span><CircleHelp size={15} /> No detail is too small to include.</span><button className="button button-dark" type="submit"><Sparkles size={16} /> Understand request <ArrowUpRight size={15} /></button></div>
      </form>
    </div>
  </section>;
}

function ProjectView({ project, onCopy, onNew, onDownloadPdf, onEdit, onSaveBrief, onAnalyze }) {
  const [editing, setEditing] = useState(false);
  const [editingBrief, setEditingBrief] = useState(false);
  const [draft, setDraft] = useState(project.request);
  const [briefDraft, setBriefDraft] = useState([]);
  const analysis = project.analysis;
  const canDownloadPdf = isBriefConfirmed(analysis);
  const counts = (analysis?.requirements || []).reduce((result, item) => ({ ...result, [item.status]: (result[item.status] || 0) + 1 }), {});
  function saveEdit() { onEdit(draft); setEditing(false); onAnalyze(); }
  return <section className="analysis-page">
    <div className="page-head"><div><div className="eyebrow"><span className="live-dot" /> Requirement analysis <span className="eyebrow-divider">·</span> {new Date(project.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</div><h1>{project.name}</h1><p>The request, sorted by how clearly each detail is stated.</p></div><div className="page-actions"><button className="button button-light" onClick={() => { setDraft(project.request); setEditing(true); }}><FileText size={15} /> Edit request</button><button className="button button-light" onClick={onCopy} disabled={!analysis}><Clipboard size={15} /> Copy brief</button>{canDownloadPdf && <button className="button button-light" onClick={onDownloadPdf}><Download size={15} /> Download PDF</button>}<button className="button button-dark" onClick={onNew}><Plus size={16} /> New project</button></div></div>
    {editing && <div className="edit-panel"><div className="edit-head"><strong>Edit original request</strong><button className="icon-button" onClick={() => setEditing(false)} aria-label="Close editor"><X size={17} /></button></div><textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={4} maxLength={12000} /><div className="edit-actions"><span>Reanalyzing replaces the current extraction.</span><button className="button button-dark" onClick={saveEdit}><Sparkles size={15} /> Save and reanalyze</button></div></div>}
    {project.analyzing && <div className="loading-banner"><LoaderCircle className="spin" size={18} /><div><strong>Reading between the lines</strong><span>Sorting the request into clear details and open questions.</span></div></div>}
    {project.error && <div className="error-banner"><TriangleAlert size={18} /><div><strong>We couldn’t analyze this request.</strong><span>{project.error}</span></div><button className="button button-light" onClick={onAnalyze}>Try again</button></div>}
    {analysis && <>
      <div className="summary-stats"><Stat label="Confirmed" number={counts.confirmed || 0} noun="details" color="green" /><Stat label="Unclear" number={counts.unclear || 0} noun="to clarify" color="amber" /><Stat label="Missing" number={counts.missing || 0} noun="not mentioned" color="rose" /><Stat label="Conflicts" number={analysis.conflicts.length} noun={analysis.conflicts.length === 1 ? 'to resolve' : 'found'} color={analysis.conflicts.length ? 'rose' : 'green'} /></div>
      {analysis.conflicts.length > 0 && <section className="conflict-section"><div className="section-title-row"><div><div className="eyebrow">Needs a decision</div><h2>Conflicting details</h2></div><span className="item-count">{analysis.conflicts.length} {analysis.conflicts.length === 1 ? 'conflict' : 'conflicts'}</span></div><div className="conflict-list">{analysis.conflicts.map((item, index) => <div className="conflict-card" key={index}><TriangleAlert size={17} /><p>{item}</p></div>)}</div></section>}
      <section className="requirements-section"><div className="section-title-row"><div><div className="eyebrow">Requirement map</div><h2>What the request tells us</h2></div><div className="section-tools"><span className="item-count">{analysis.requirements.length} areas</span>{editingBrief ? <><button className="button button-light brief-action" onClick={() => setEditingBrief(false)}>Cancel</button><button className="button button-dark brief-action" onClick={() => { onSaveBrief(briefDraft); setEditingBrief(false); }}><Check size={14} /> Save changes</button></> : <button className="button button-light brief-action" onClick={() => { setBriefDraft(analysis.requirements.map((item) => ({ ...item }))); setEditingBrief(true); }}><FileText size={14} /> Edit brief</button>}</div></div><div className="requirement-grid">{analysis.requirements.map((item) => { const draftItem = briefDraft.find((draftField) => draftField.key === item.key) || item; return <article className={`requirement-card status-${editingBrief ? draftItem.status : item.status}`} key={item.key}><div className="requirement-head"><h3>{item.label}</h3>{editingBrief ? <select aria-label={`Status for ${item.label}`} value={draftItem.status} onChange={(event) => setBriefDraft((current) => current.map((field) => field.key === item.key ? { ...field, status: event.target.value } : field))}><option value="confirmed">Confirmed</option><option value="unclear">Unclear</option><option value="missing">Missing</option></select> : <span className={`status-pill pill-${item.status}`}>{item.status}</span>}</div>{editingBrief ? <textarea className="requirement-input" aria-label={`${item.label} details`} value={draftItem.value} placeholder="Not mentioned in request" rows={2} onChange={(event) => setBriefDraft((current) => current.map((field) => field.key === item.key ? { ...field, value: event.target.value } : field))} /> : <p>{item.value || <em>Not mentioned in request</em>}</p>}</article>; })}</div></section>
      {analysis.questions.length > 0 && <section className="questions-section"><div className="section-title-row"><div><div className="eyebrow">Make it specific</div><h2>Needs clarification</h2></div><span className="item-count">{analysis.questions.length} questions</span></div><div className="question-grid">{analysis.questions.map((item, index) => <article className="question-card" key={`${item.field}-${index}`}><span className="question-icon"><CircleHelp size={16} /></span><div><strong>{item.field}</strong><p>{item.question}</p></div></article>)}</div></section>}
      <section className="source-section"><div className="source-heading"><span><FileText size={15} /> Original request</span><span>Source text</span></div><p>{project.request}</p></section>
      <div className="analysis-bottom"><Clock3 size={14} /><span>Early analysis is a starting point. Review every detail with your client.</span><span className="bottom-stage">STAGE 1—3</span></div>
    </>}
  </section>;
}

function Stat({ label, number, noun, color }) {
  return <div className={`stat stat-${color}`}><span className="stat-label">{label}</span><strong><span className="stat-dot" /> {number} <small>{noun}</small></strong></div>;
}

export default App;