import { ArrowUpRight, FileText, Mail } from 'lucide-react'
import { person, education, achievements, roles, projects, moreProjects, skills, hackfusion } from '../data/portfolio.js'

const H = ({ children }) => <h3 className="mb-2 mt-8 text-lg font-bold first:mt-0">{children}</h3>
const Out = ({ href, children, className = 'btn btn-line' }) => (
  <a className={className} href={href} target="_blank" rel="noreferrer">
    {children}
    <ArrowUpRight size={16} aria-hidden />
  </a>
)

export function About({ focus }) {
  const parts = {
    background: (
      <section key="background">
        <H>Background</H>
        {person.about.map((p) => <p key={p} className="mb-3">{p}</p>)}
        <p className="font-semibold">{person.openTo}</p>
      </section>
    ),
    education: (
      <section key="education">
        <H>Education</H>
        {education.map((e) => (
          <p key={e.title}><strong>{e.title}</strong><br />{e.org}</p>
        ))}
      </section>
    ),
    achievements: (
      <section key="achievements">
        <H>Achievements</H>
        <ul className="space-y-3">
          {achievements.map((a) => <li key={a.title}><strong>{a.title}</strong><br /><span className="text-dust">{a.detail}</span></li>)}
        </ul>
      </section>
    ),
    hackfusion: (
      <section key="hackfusion">
        <H>{hackfusion.name}, {hackfusion.role.toLowerCase()}</H>
        <p className="mb-3">{hackfusion.detail}</p>
        <Out href={hackfusion.url}>Visit the HackFusion site</Out>
      </section>
    ),
    experience: (
      <section key="experience">
        <H>Experience</H>
        <ul className="space-y-4">
          {roles.map((r) => (
            <li key={r.title}>
              <strong>{r.title}</strong>, {r.org}
              <br /><span className="text-dust">{r.when}. {r.detail}</span>
            </li>
          ))}
        </ul>
      </section>
    ),
  }
  // A paper picked from the board is shown first; everything else stays below it.
  const order = Object.keys(parts).sort((a, b) => (b === focus) - (a === focus))
  return <div className="space-y-8">{order.map((k) => parts[k])}</div>
}

// Built and planned are kept visibly apart, in words as well as colour.
const Status = ({ s }) => (
  <>
    <H>Supported documents</H>
    <ul className="grid grid-cols-2 gap-x-6">
      {[...s.built.map((d) => [d, 'Working']), ...s.planned.map((d) => [d, 'Planned'])].map(([d, state]) => (
        <li key={d} className="flex items-center gap-2.5 border-b border-ash py-1.5">
          <span aria-hidden className={`size-2.5 rounded-full ${state === 'Working' ? 'bg-moss' : 'border-2 border-ember'}`} />
          <span className="flex-1">{d}</span><span className="text-dust">{state}</span>
        </li>
      ))}
    </ul>
  </>
)

// A document passing under the scanner. Illustrates the workflow; it is not real output.
const ScanPicture = () => (
  <svg viewBox="0 0 440 170" className="mt-6 w-full rounded-[3px] bg-char" role="img" aria-label="Illustration: a document's photo, text lines and number are located, then checked">
    <rect x="22" y="20" width="210" height="130" rx="6" fill="#cfc6b0" />
    <rect x="36" y="46" width="52" height="66" fill="#958b76" /><circle cx="62" cy="70" r="13" fill="#6d6454" /><path d="M40 112c2-20 42-20 44 0z" fill="#6d6454" />
    {[50, 66, 82].map((y, i) => <rect key={y} x="102" y={y} width={[104, 82, 94][i]} height="7" fill="#7d735f" />)}
    <rect x="102" y="120" width="112" height="11" fill="#4d4536" />
    <g fill="none" strokeWidth="2.500"><rect x="31" y="41" width="62" height="76" stroke="#7f9a6b" /><rect x="97" y="44" width="116" height="50" stroke="#7f9a6b" /><rect x="97" y="114" width="122" height="23" stroke="#c0564a" /></g>
    <line className="scan-line" x1="16" x2="238" y1="24" y2="24" stroke="#d07a68" strokeWidth="3" />
    {[['Photo found', '#7f9a6b'], ['Text read', '#7f9a6b'], ['Number needs review', '#c0564a']].map(([l, c], i) => <g key={l} transform={`translate(262 ${50 + i * 36})`}><circle r="6" fill={c} /><text x="16" y="5" fill="#e0dacc" fontSize="15" fontWeight="600">{l}</text></g>)}
  </svg>
)

export function Project({ p, level = 'h3' }) {
  const Name = level
  return (
    <article>
      <Name className="font-stencil text-4xl font-extrabold leading-none">{p.name}</Name>
      <p className="mt-2 text-lg leading-snug">{p.line}</p>
      <p className="mt-1 text-dust">{p.note}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {p.demo && <Out href={p.demo} className="btn btn-red">Open the demo</Out>}
        {p.github && <Out href={p.github}>View the code</Out>}
        {p.githubNote && <p className="text-dust">{p.githubNote}</p>}
      </div>
      {p.id === 'secureverify' && <ScanPicture />}
      <Details p={p} />
    </article>
  )
}

export function Details({ p }) {
  return (
    <div>
      <H>Problem</H><p>{p.problem}</p>
      <H>Solution</H><p>{p.solution}</p>
      <H>How it works</H>
      <ol className="border-l-2 border-blood">
        {p.architecture.map(([step, what]) => (
          <li key={step} className="py-1.5 pl-4"><strong>{step}</strong><br /><span className="text-dust">{what}</span></li>
        ))}
      </ol>
      {p.status && <Status s={p.status} />}
      <H>Key features</H>
      <ul className="list-disc space-y-1 pl-5 marker:text-ember">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
      {p.results && <><H>Results</H><p>{p.results}</p></>}
      <H>Limits</H><p>{p.limits}</p>
      <H>My contribution</H><p>{p.contribution}</p>
      <H>Built with</H><p>{p.tech.join(', ')}</p>
    </div>
  )
}

const Small = ({ m, level: Name = 'h3' }) => (
  <article>
    <Name className="font-stencil text-3xl font-extrabold leading-none">{m.name}</Name>
    <p className="mt-1.5 text-dust">{m.note}</p>
    <p className="mt-2">{m.detail}</p>
    {m.tech && <p className="mt-1 text-dust">Built with {m.tech.join(', ')}</p>}
    {m.url && <Out href={m.url} className="btn btn-line mt-3">View the code</Out>}
  </article>
)

export function Projects({ sub, onSub }) {
  const small = moreProjects.find((m) => m.id === sub)
  const p = small ? null : projects.find((x) => x.id === sub) || projects[0]
  return (
    <div>
      <div className="mb-6 grid auto-cols-fr grid-flow-col gap-1" role="tablist" aria-label="Projects">
        {projects.map((x) => (
          <button
            key={x.id} role="tab" aria-selected={x === p} onClick={() => onSub(x.id)}
            className={`min-h-11 rounded-[3px] px-1 pt-1 text-[0.95rem] font-semibold leading-tight ${x === p ? 'bg-bone text-night' : 'bg-ash/60 hover:bg-ash'}`}
          >
            {x.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" key={sub || 'first'}>{small ? <Small m={small} /> : <Project p={p} />}</div>
      <section className="mt-10 border-t border-ash pt-6">
        <H>More projects</H>
        <ul>
          {moreProjects.filter((m) => m !== small).map((m) => (
            <li key={m.id}>
              <button onClick={() => onSub(m.id)} className="w-full border-b border-ash py-2.5 text-left hover:text-white"><strong>{m.name}</strong><br /><span className="text-dust">{m.note}</span></button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export function Skills({ focus, onSub }) {
  return (
    <div className="space-y-3">
      {skills.map((s) => {
        const on = focus === s.id
        return (
          <section
            key={s.id} onMouseEnter={onSub && (() => onSub(s.id))}
            className={`rounded-[3px] border-l-4 bg-ash/35 px-4 py-3 ${on ? 'border-blood bg-ash/70' : 'border-ash'}`}
          >
            <h3 className="text-lg font-bold">{s.name}</h3>
            <p className="font-semibold text-ember">{s.survival}</p>
            <p className="mt-1 text-[1.05rem] leading-relaxed">{s.items.join(', ')}</p>
            <p className="mt-1 text-dust">{s.used}</p>
          </section>
        )
      })}
    </div>
  )
}

export function Contact({ onResume }) {
  const row = 'flex min-h-16 w-full items-center justify-between gap-4 border-b border-ash py-3 text-left hover:text-white'
  const Row = ({ title, sub }) => <span><strong className="text-lg">{title}</strong><br /><span className="text-dust">{sub}</span></span>
  return (
    <div>
      <p className="mb-4">{person.openTo} The quickest way to reach me is {person.email ? 'email' : 'a message on LinkedIn'}.</p>
      {person.email && <a className={row} href={`mailto:${person.email}`}><Row title="Email" sub={person.email} /><Mail size={20} aria-hidden /></a>}
      <a className={row} href={person.linkedin} target="_blank" rel="noreferrer"><Row title="LinkedIn" sub="chithaluri-hemanth" /><ArrowUpRight size={20} aria-hidden /></a>
      <a className={row} href={person.github} target="_blank" rel="noreferrer"><Row title="GitHub" sub="chithalurihemanth972-dot" /><ArrowUpRight size={20} aria-hidden /></a>
      {person.resumePdf
        ? <a className={row} href={person.resumePdf} target="_blank" rel="noreferrer"><Row title="Resume" sub="PDF" /><FileText size={20} aria-hidden /></a>
        : <button className={row} onClick={onResume}><Row title="Resume" sub="Read it, print it or save it as a PDF" /><FileText size={20} aria-hidden /></button>}
    </div>
  )
}
