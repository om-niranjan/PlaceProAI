import { ArrowRight, ArrowUpRight, BriefcaseBusiness, Check, ChevronRight, FileSearch2, GraduationCap, ShieldCheck, Users, Workflow } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Layout/Navbar';

const capabilities = [
  { icon: FileSearch2, title: 'Resume intelligence', text: 'Turn a resume into a structured profile your team can review and refine.' },
  { icon: ShieldCheck, title: 'Clear eligibility', text: 'Compare academic criteria with each opportunity and show what needs review.' },
  { icon: Users, title: 'One candidate view', text: 'Keep applications, screening notes and hiring stages together in one place.' },
];

const steps = [
  ['01', 'Build a complete profile', 'Students add academic details, skills and a current resume.'],
  ['02', 'Publish an opportunity', 'Recruiters define the role and the criteria applicants should meet.'],
  ['03', 'Review with context', 'Placement teams can follow applications and make informed decisions.'],
];

export default function LandingPage() {
  return (
    <div className="site-shell">
      <Navbar />
      <main>
        <section className="hero-section">
          <div className="hero-content">
            <div className="eyebrow"><span className="eyebrow-dot" /> CAMPUS RECRUITMENT, IN ONE PLACE</div>
            <h1>Better placements<br /><span>start with clarity.</span></h1>
            <p className="hero-copy">A shared workspace for students, recruiters and placement teams to move from opportunity to outcome with confidence.</p>
            <div className="hero-actions">
              <Link to="/register" className="button button-dark">Create your account <ArrowRight size={17} /></Link>
              <Link to="/jobs" className="button button-light">Browse opportunities <ArrowUpRight size={16} /></Link>
            </div>
            <div className="hero-note"><ShieldCheck size={16} /> Built for transparent, human-reviewed hiring</div>
          </div>
          <div className="product-preview" aria-label="Recruitment dashboard preview">
            <div className="preview-top"><div className="preview-brand"><span className="brand-mark">P</span><span>Recruitment overview</span></div><span className="preview-period">PLACEMENT CYCLE · 2026</span></div>
            <div className="preview-heading"><div><small>MONDAY, 14 SEPTEMBER</small><h2>Good morning, team</h2><p>Here’s where this placement cycle stands.</p></div><span className="cycle-pill"><span /> Active cycle</span></div>
            <div className="preview-stats">
              <div><span>Open roles</span><strong>18</strong><small className="stat-up">Across 12 companies</small></div>
              <div><span>Applications</span><strong>246</strong><small>Since the cycle opened</small></div>
              <div><span>To review</span><strong>32</strong><small>Across 6 open roles</small></div>
            </div>
            <div className="preview-lower"><div className="pipeline-card"><div className="preview-card-head"><strong>Hiring pipeline</strong><span>All roles <ChevronRight size={13} /></span></div><div className="pipeline-bars"><div style={{height:'78%'}}/><div style={{height:'58%'}}/><div style={{height:'42%'}}/><div style={{height:'27%'}}/><div style={{height:'17%'}}/></div><div className="pipeline-labels"><span>Applied</span><span>Review</span><span>Shortlist</span><span>Interview</span><span>Offer</span></div></div><div className="recent-card"><div className="preview-card-head"><strong>Recent activity</strong><span>Today</span></div><div className="activity-row"><i className="activity-icon activity-green"><GraduationCap size={15}/></i><div><b>New application</b><small>Product Design Intern</small></div><time>9:42</time></div><div className="activity-row"><i className="activity-icon activity-blue"><BriefcaseBusiness size={15}/></i><div><b>Role published</b><small>Software Engineer · Northstar</small></div><time>9:18</time></div></div></div>
            <div className="preview-foot"><span><span className="live-dot"/> Workspace updated just now</span><span>RecruitX <ArrowUpRight size={12}/></span></div>
          </div>
          <div className="hero-caption"><span>01 / 03</span><span className="caption-rule"/><span>THE PLACEMENT WORKSPACE</span></div>
        </section>

        <section className="trust-strip"><p>ONE CONNECTED WORKFLOW</p><div><span><GraduationCap/> STUDENTS</span><i/><span><BriefcaseBusiness/> RECRUITERS</span><i/><span><Workflow/> PLACEMENT TEAMS</span></div></section>

        <section className="capabilities section-wrap">
          <div className="section-intro"><div><div className="eyebrow eyebrow-muted">A MORE THOUGHTFUL PROCESS</div><h2>Everything in its<br/>right place.</h2></div><p>From the first profile to the final interview, give every person a clearer view of what happens next.</p></div>
          <div className="capability-grid">{capabilities.map(({icon:Icon,title,text},index)=><article className="capability-card" key={title}><div className="capability-top"><span className="capability-icon"><Icon size={20}/></span><span className="card-index">0{index+1}</span></div><h3>{title}</h3><p>{text}</p><Link to={index===0?'/register':'/jobs'} aria-label={`Explore ${title}`}><ArrowUpRight size={17}/></Link></article>)}</div>
        </section>

        <section className="workflow-section"><div className="section-wrap workflow-inner"><div className="workflow-heading"><div className="eyebrow">A SIMPLE, SHARED FLOW</div><h2>From profile<br/>to possibility.</h2><p>Clear steps help people spend less time chasing updates and more time preparing for what’s next.</p><Link to="/register" className="text-link">Get started <ArrowRight size={16}/></Link></div><div className="steps-list">{steps.map(([number,title,text])=><article className="step-row" key={number}><span className="step-number">{number}</span><div><h3>{title}</h3><p>{text}</p></div><Check size={17} className="step-check"/></article>)}</div></div></section>

        <section className="closing-cta"><div><div className="eyebrow">PLACEPRO AI RECRUITX</div><h2>Make the next placement<br/>cycle your clearest one yet.</h2></div><Link to="/register" className="button button-cream">Join the workspace <ArrowRight size={17}/></Link></section>
      </main>
      <footer className="site-footer"><Link to="/" className="footer-brand"><span className="brand-mark">P</span> PlacePro <b>AI</b></Link><span>Campus recruitment, with a little more clarity.</span><div><Link to="/jobs">Opportunities</Link><Link to="/login">Sign in</Link></div><small>© {new Date().getFullYear()} PlacePro AI RecruitX</small></footer>
    </div>
  );
}
