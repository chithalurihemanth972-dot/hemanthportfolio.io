import { ArrowLeft, Printer } from 'lucide-react'
import { person, education, achievements, roles, projects, moreProjects, skills, hackfusion } from '../data/portfolio.js'
import { useStore } from '../store.js'

const bare = (u) => u.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')
const Part = ({ title, children }) => (
  <section className="mt-5 print:mt-2">
    <h2 className="mb-1.5 border-b border-neutral-400 pb-0.5 text-lg font-bold">{title}</h2>
    {children}
  </section>
)

export default function Resume() {
  const setView = useStore((s) => s.setView)
  return (
    <div className="min-h-screen py-6 print:p-0">
      <div className="no-print mx-auto mb-5 flex max-w-[52rem] flex-wrap justify-between gap-3 px-4">
        <button className="btn btn-line" onClick={() => setView('page')}><ArrowLeft size={16} aria-hidden />Back to the portfolio</button>
        <button className="btn btn-red" onClick={() => window.print()}><Printer size={16} aria-hidden />Print or save as PDF</button>
      </div>
      <main className="mx-auto max-w-[52rem] bg-white px-6 py-8 text-[0.95rem] leading-snug text-neutral-900 md:px-12 print:max-w-none print:p-0 print:text-[8.8pt] print:leading-[1.28]">
        <h1 className="text-3xl font-bold">{person.name}</h1>
        <p className="font-semibold">{person.role}, {person.place}</p>
        <p className="mt-1 break-words">
          {person.email && <>{person.email}<br className="print:hidden" /><span className="hidden print:inline">, </span></>}
          <a href={person.linkedin}>{bare(person.linkedin)}</a><br className="print:hidden" /><span className="hidden print:inline">, </span><a href={person.github}>{bare(person.github)}</a>
        </p>
        <Part title="Projects">
          {projects.map((p) => (
            <div key={p.id} className="mb-3 break-inside-avoid">
              <p><strong>{p.name}</strong>: {p.line} <span className="text-neutral-600">{p.note.replace(/\.$/, '')}.</span></p>
              <p>{p.solution}</p>
              <p>{p.contribution}</p>
              {p.results && <p>{p.results}</p>}
              <p className="text-neutral-600">{p.tech.join(', ')}. {p.github && <a href={p.github}>{bare(p.github)}</a>}</p>
            </div>
          ))}
          <p className="break-inside-avoid"><strong>Also built:</strong> {['line-follower', 'face-security', 'agnirakshak', 'weed-detection'].map((id) => moreProjects.find((m) => m.id === id).name).join(', ')}</p>
        </Part>
        <Part title="Experience">
          {roles.map((r) => (
            <div key={r.title} className="mb-2 print:mb-1 break-inside-avoid"><p><strong>{r.title}</strong>, {r.org} <span className="text-neutral-600">({r.when})</span></p><p>{r.detail}</p></div>
          ))}
          <div className="mb-2 print:mb-1 break-inside-avoid"><p><strong>{hackfusion.role}</strong>, {hackfusion.name}</p><p>{hackfusion.detail}</p></div>
        </Part>
        <Part title="Achievements">
          <ul className="list-disc pl-5">{achievements.map((a) => <li key={a.title}><strong>{a.title}.</strong> {a.detail}</li>)}</ul>
        </Part>
        <Part title="Education">{education.map((e) => <p key={e.title}><strong>{e.title}</strong>, {e.org}</p>)}</Part>
        <Part title="Skills">{skills.map((s) => <p key={s.id}><strong>{s.name}:</strong> {s.items.join(', ')}</p>)}</Part>
      </main>
    </div>
  )
}
