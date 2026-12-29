import * as THREE from 'three'
import { projects, moreProjects, skills } from '../data/portfolio.js'

// Local frame of each station: +z faces the street, -z goes inside.
export const FRAMES = {
  about: { pos: [-10, 0, -21], ry: Math.PI / 2 },
  projects: { pos: [10, 0, -49], ry: -Math.PI / 2 },
  skills: { pos: [-10, 0, -77], ry: Math.PI / 2 },
  contact: { pos: [0, 0, -116], ry: 0 },
}
export const toWorld = (id, p) => new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(0, 1, 0), FRAMES[id].ry).add(new THREE.Vector3(...FRAMES[id].pos))
const v = (...p) => new THREE.Vector3(...p)
// The real lab is a hall of its own, far outside the city, because it lies deep under it. The ruin on the street is its cover.
export const LAB = [600, 0, 0], BENCH_AT = [-3.35, 0, -7.7]
const lab = (x, y, z) => v(LAB[0] + x, LAB[1] + y, LAB[2] + z), desk = (x, y, z) => lab(BENCH_AT[0] + x, y, BENCH_AT[2] + z)
// What is still burning on the street: x, height, z, size.
export const FIRES = [[-7.3, 0.9, 33, 0.75], [-3.8, 0.95, 15.6, 1.15], [7.1, 0.9, 3.4, 0.7], [4, 2.9, -7.4, 1.7], [-5.2, 0.9, -17.6, 0.75], [4.7, 0.95, -25, 1.2], [-4.8, 0.9, -46.8, 1.1], [4.8, 0.9, -66, 1.1], [4.5, 0.9, -84, 1.15], [-2.9, 0.9, -96.6, 0.75]]

export const LANDING = { pos: v(-0.6, 1.75, 40), look: v(-2.3, 4.9, -20) }
export const VIEWS = { // where the camera settles to read each station
  about: { pos: toWorld('about', [0, 1.75, -1.7]), look: toWorld('about', [0, 1.75, -7.3]) },
  projects: { pos: toWorld('projects', [0, 1.75, 0.5]), look: toWorld('projects', [0, 1.45, -5]) },
  skills: { pos: toWorld('skills', [0, 1.75, -1.4]), look: toWorld('skills', [0, 1.4, -6.3]) },
  contact: { pos: v(0, 1.7, -105.5), look: v(0.4, 6.4, -122) },
}
// Where the camera stands on each page. night: how dark. wait: how far ahead of the camera Hemanth stands, and how far right of
// the middle of the free part of the view. side: where the text sits. room: pages in the same room are walked between, not cut to.
export const SPOTS = {
  home: { pos: v(-0.6, 1.7, 40), look: v(-0.2, 2.7, 0), night: 0.62, wait: [3.5, -0.29], room: 'street' }, // near the middle, between the two halves of the title
  clinexus: { pos: lab(-1.7, 1.75, -1.3), look: lab(-6.4, 1.75, -4.8), night: 0.5, wait: [3.3, 1.28], side: 'left', room: 'lab' },
  shieldcv: { pos: lab(0.4, 1.75, -3.2), look: lab(0, 2.4, -9.5), night: 0.5, wait: [3.5, 1.2], side: 'right', room: 'lab' },
  secureverify: { pos: lab(1.7, 1.75, -1.3), look: lab(6.4, 1.75, -4.8), night: 0.5, wait: [3.3, 1.28], side: 'left', room: 'lab' },
  contact: { pos: v(-0.9, 1.6, -112.4), look: v(-0.1, 2.5, -119), night: 0.4, wait: [3.5, 1.42], side: 'left', room: 'tower' },
}
// The stops on the way in, seen from the street: one place at a time.
const outside = (id, z, up = 1.75) => ({ pos: toWorld(id, [1.2, 1.7, z]), look: toWorld(id, [0, up, 0]), night: 0.62, wait: [3.0, 0.75], side: 'left', room: 'street' })
Object.assign(SPOTS, {
  'home-projects': { pos: v(-1.6, 1.7, 8), look: v(3.4, 2.6, -30), night: 0.62, wait: [3.4, 0.7], side: 'left', room: 'street' }, 'home-about': outside('about', 8), 'home-skills': { ...outside('skills', 8), pos: toWorld('skills', [0.2, 1.7, 0.6]), look: toWorld('skills', [0, 1.75, -6]), wait: [3.3, 1.75] },
  'home-contact': { pos: v(0.3, 1.7, -94), look: v(1.6, 6.2, -126), night: 0.5, wait: [3.6, 0.7], side: 'left', room: 'tower' },
  'home-city': { pos: v(0.8, 1.7, 25), look: v(-1.2, 1.9, 6), night: 0.6, wait: [3.6, 0.9], side: 'left', room: 'street' },
})
export const STAND = { // where the survivor is left, and which way they face
  start: { at: v(1.25, 0, 34.6), yaw: Math.PI },
  about: { at: toWorld('about', [0, 0, -3.4]), yaw: FRAMES.about.ry + Math.PI },
  projects: { at: toWorld('projects', [0, 0, -2.5]), yaw: FRAMES.projects.ry + Math.PI },
  skills: { at: toWorld('skills', [0, 0, -3.2]), yaw: FRAMES.skills.ry + Math.PI },
  contact: { at: v(0, 0, -114.6), yaw: Math.PI },
}
export const SIGNS = {
  about: toWorld('about', [0, 3.6, 0.8]), projects: toWorld('projects', [0, 3.6, 0.8]), skills: toWorld('skills', [0, 3.6, -0.5]), contact: v(0, 4.6, -112),
}

// The four things along the back wall of the hideout: x, height of the middle.
export const FILE_AT = { background: [-0.9, 1.88], experience: [3, 1.2], achievements: [-4.35, 2.48], hackfusion: [5.2, 0.95] }
export const PAPERS = [['background', 'Background'], ['experience', 'Experience'], ['achievements', 'Achievements'], ['hackfusion', 'HackFusion']].map(([id, title]) => ({ id, title, x: FILE_AT[id][0], y: FILE_AT[id][1] }))
export const TERMINALS = projects.map((p, i) => ({ p, x: -2.15 + i * 2.15 }))
export const BENCH = moreProjects.map((m, i) => ({ m, z: -5.3 + i * 0.8 }))
export const CRATES = skills.map((s, i) => ({ s, x: -2.3 + i * 1.53 }))

const NOTES = [
  { id: 'car', at: v(-2.6, 1.15, 17), label: 'Look at the car', text: 'The doors are locked and the keys are inside. Whoever left this car planned to come back.' },
  { id: 'bus', at: v(2.7, 1.6, -8.5), label: 'Look at the bus', text: 'The last evacuation bus. It got as far as the flyover before the road gave out.' },
  { id: 'post', at: v(1.6, 1.3, -101), label: 'Look at the checkpoint', text: 'An army checkpoint, abandoned in a hurry. Past it, one beacon on the tower is still blinking.' },
]
// Everything the survivor can use with E.
export const THINGS = [
  ...PAPERS.map((p) => ({ id: `paper-${p.id}`, at: toWorld('about', [p.x, 1.5, -7.2]), label: `Read ${p.title}`, place: 'about', sub: p.id, reach: 3 })),
  ...TERMINALS.map(({ p, x }) => ({ id: `term-${p.id}`, at: toWorld('projects', [x, 1.3, -4.2]), label: `Open ${p.name}`, place: 'projects', sub: p.id, reach: 2.2 })),
  ...BENCH.map(({ m, z }) => ({ id: `bench-${m.id}`, at: toWorld('projects', [-5.6, 1, z]), label: `Look at ${m.name}`, place: 'projects', sub: m.id, reach: 1.7 })),
  ...CRATES.map(({ s, x }) => ({ id: `crate-${s.id}`, at: toWorld('skills', [x, 1.1, -5.9]), label: `Use ${s.name}`, place: 'skills', sub: s.id, reach: 2.2 })),
  { id: 'radio', at: v(-0.5, 1.2, -116.6), label: 'Use the radio', place: 'contact', reach: 2.4 },
  ...NOTES.map((n) => ({ ...n, note: n.text, reach: 2.8 })),
]

// Points a visitor can click in the 3D view on a page, and what the camera leans towards when a menu entry is pointed at.
export const TARGETS = {
  projects: toWorld('projects', [0, 2.6, 1]), about: toWorld('about', [0, 2.4, 0]), skills: toWorld('skills', [0, 1.8, -1]), contact: v(0, 15, -120), city: v(6, 4, 4),
  ...Object.fromEntries(TERMINALS.map(({ p }) => [p.id, { clinexus: lab(-6.4, 1.9, -4.8), shieldcv: lab(0, 2.6, -9.5), secureverify: lab(6.4, 1.9, -4.8) }[p.id]])), more: desk(-5.6, 1.1, -3.3),
  ...Object.fromEntries(PAPERS.map((p) => [`paper-${p.id}`, toWorld('about', [p.x, p.y, -7])])),
  ...Object.fromEntries(BENCH.map(({ m, z }) => [`bench-${m.id}`, desk(-5.6, 1.6, z)])),
  ...Object.fromEntries(CRATES.map(({ s, x }) => [`crate-${s.id}`, toWorld('skills', [x, 1.95, -6.9])])),
}

// Choosing a project: the camera stands in the middle of the lab and faces the one in view, and Hemanth stands beside it.
const hall = (x, y, z, wait) => ({ pos: lab(0, 1.9, 2.4), look: lab(x, y, z), night: 0.5, wait, side: 'left', room: 'lab', faces: true })
Object.assign(SPOTS, { projects: hall(-4.6, 1.75, -4.8, [4.6, 1.75]), 'projects-shieldcv': hall(0, 1.9, -9.5, [4.6, 1.75]), 'projects-secureverify': hall(4.6, 1.75, -4.8, [4.6, 1.75]), 'projects-more': hall(-5.6, 1.5, -11, [4.6, 1.75]) })

// One page for each paper on the board, thing on the bench and crate: the camera steps up to it.
// The hideout: one place in front of each thing while choosing (about, about-experience...), and a closer one to use it.
const den = (at, to, wait, side, night) => ({ pos: toWorld('about', at), look: toWorld('about', to), night, wait, side, room: 'archive', close: 3.1 })
Object.assign(SPOTS, {
  about: den([-0.9, 1.8, -2.5], [-0.9, 2.05, -7.2], [3.0, 1.6], 'left', 0.8), background: den([-0.8, 1.8, -2.7], [-0.8, 1.85, -7.2], [2.4, 0.86], 'right', 0.82),
  'about-experience': den([2.9, 1.65, -4], [2.9, 1.4, -6.7], [2.1, 1.12], 'left', 0.8), experience: den([2.75, 1.6, -4.3], [2.8, 1.2, -6.7], [1.9, 0.68], 'right', 0.82),
  'about-achievements': den([-4.75, 1.8, -3.7], [-4.75, 1.95, -7.2], [2.6, 1.5], 'left', 0.8), achievements: den([-4.35, 1.8, -4.2], [-4.35, 1.85, -7.2], [2.1, 0.76], 'right', 0.82),
  'about-hackfusion': den([4.6, 1.8, -2.7], [4.6, 1.8, -7.2], [3.3, -0.75], 'left', 0.8), hackfusion: den([4.5, 1.8, -2.4], [4.5, 1.95, -7.2], [2.6, -0.8], 'right', 0.82),
})
// The same on the workbench and in the store. The first thing in a room is where its page opens.
BENCH.forEach(({ m, z }, i) => {
  // aside: in use on a wide screen, the picture moves this much of its width to the left, so Hemanth does not stand in front of the thing.
  const at = (x, y, side) => ({ pos: desk(x, y, z), look: desk(-5.7, 1.16, z), night: 0.5, side, room: 'lab', close: 3.1 })
  SPOTS[i ? `more-${m.id}` : 'more'] = { ...at(-3.5, 1.68, 'left'), wait: [1.75, 0.92] }; SPOTS[m.id] = { ...at(-3.75, 1.6, 'right'), aside: 0.09, wait: [1.75, 0.86] }
})
CRATES.forEach(({ s, x }, i) => {
  const at = (z, y, side) => ({ pos: toWorld('skills', [x, 1.72, z]), look: toWorld('skills', [x, y, -6.4]), night: 0.82, side, room: 'store', close: 3.1 })
  SPOTS[i ? `skills-${s.id}` : 'skills'] = { ...at(-3.5, 1.45, 'left'), wait: [2, i === 3 ? 0.66 : 1.06] }; SPOTS[s.id] = { ...at(-3.95, 1.4, 'right'), aside: i === 3 ? 0 : 0.08, wait: [1.75, i === 3 ? 0.5 : 0.8] }
})
// Each part of the city has its own light: ash in the street, lamplight indoors, a storm at the tower. Multiplies the night sky and fog.
const TONE = { street: [0.31, 0.26, 0.23], archive: [0.36, 0.25, 0.17], store: [0.36, 0.25, 0.17], tower: [0.34, 0.12, 0.09], lab: [0.1, 0.16, 0.2] }
for (const s of Object.values(SPOTS)) s.tone = new THREE.Color(...TONE[s.room])
