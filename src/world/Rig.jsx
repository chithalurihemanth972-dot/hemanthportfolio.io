import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { live } from '../live.js'
import { PARENT, reducedMotion, spotOf, useStore } from '../store.js'
import { SPOTS, TARGETS } from './places.js'
import { mood } from './atmosphere.js'
import Torch from './Torch.jsx'
import { Trek } from './lab/trek.js'

// Which room a page sounds like.
const AIR = { projects: 'lab', about: 'hideout', skills: 'store', contact: 'tower' }, root = (p) => { while (PARENT[p] && PARENT[p] !== 'home') p = PARENT[p]; return p }
const TAU = Math.PI * 2, smooth = (t) => t * t * (3 - 2 * t), clamp = (x) => Math.min(1, Math.max(0, x)), near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a))
const aim = (from, to) => { const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z; return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) } }
// Where Hemanth waits on a page. On a narrow screen he stands further off, in the middle, or beside the thing he is showing.
const NEAR = { street: 0.72, tower: 0.7, lab: 0.84, archive: 0.88 } // he stands close enough on a wide screen for his face to be seen
const spot = (s, wide) => { const k = s.close ? 1 : NEAR[s.room] || 1, [f, r] = wide ? [s.wait[0] * k, s.wait[1] * k] : s.close ? [s.wait[0] + 0.1, 0.58] : [s.wait[0] + 0.7, 0], y = s.view.yaw; return new THREE.Vector3(s.pos.x - Math.sin(y) * f + Math.cos(y) * r, 0, s.pos.z - Math.cos(y) * f - Math.sin(y) * r) }
for (const s of Object.values(SPOTS)) s.view = aim(s.pos, s.look)

// The portfolio's camera. Every page is a place. Going to one nearby is a run down the street; for one further off the
// torch dies, and comes back on there. The pointer aims the torch, and a click flashes it.
export default function Rig({ game, idle }) {
  const { camera, size, gl, invalidate } = useThree(), light = useRef(), still = useMemo(reducedMotion, [])
  const c = useRef({ page: null, trip: null, pos: new THREE.Vector3(), yaw: 0, pitch: 0, fov: 54, night: 0, shift: 0, lift: 0, phase: 0, go: 0, tx: 0.4, ty: 0.05, scare: 0, hit: 0, push: 0 }).current
  const t = useMemo(() => ({ ray: new THREE.Raycaster(), p: new THREE.Vector3(), q: new THREE.Vector2(), beam: new THREE.Vector3(0, 0, -1), hold: new THREE.Vector3(), was: new THREE.Vector3() }), [])

  useEffect(() => {
    camera.rotation.order = 'YXZ'; game.roam(false); game.body.scale.setScalar(1); if (import.meta.env.DEV) { window.__game = game; window.__rig = c; window.__camera = camera; window.__live = live }
    const wake = () => invalidate(), stop = useStore.subscribe(wake)
    addEventListener('pointermove', wake, { passive: true }); addEventListener('pointerdown', wake, { passive: true })
    return () => { stop(); c.trek?.stop(); c.trek = null; game.roam(true); mood.indoor = false; mood.set(0); live.noise = 0; Object.assign(live.turn, { x: 0, y: 0, held: false }); removeEventListener('pointermove', wake); removeEventListener('pointerdown', wake); if (camera.view?.enabled) camera.clearViewOffset() }
  }, [camera, game, invalidate, c])

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.1), s = clock.elapsedTime, { intro, page: open, item, solved, trek } = useStore.getState(), page = spotOf(open, item), wide = size.width >= 768, S = SPOTS[page] || SPOTS[open], guide = game.guide, first = c.page === null
    // Looking round: a drag turns the head on top of wherever the page has the camera. Going somewhere else faces it forward again.
    const look360 = live.turn, ahead = () => { look360.x = Math.round(look360.x / TAU) * TAU; look360.y = 0 }
    const e = (r) => (first ? 1 : 1 - Math.exp(-dt * r)), mid = intro !== 'done'
    t.was.copy(c.pos)

    // The run to the lab takes over the camera until it is done or skipped.
    if (trek && !c.trek && !mid && !first) { c.trek = new Trek(game, c.pos); c.trip = null; c.hit = 0; live.noise = 0 }
    if (c.trek && !trek) { const ended = c.trek.done; c.inside = c.trek.indoor; c.trek.stop(); c.trek = null; if (ended) { c.page = page; c.lit = null } }
    const K = c.trek
    // Setting off for another page
    if (!K && c.page !== page) {
      const from = SPOTS[c.page]; c.page = page; live.noise = 0; c.hit = 0; ahead()
      if (first || still) { c.pos.copy(S.pos); c.yaw = S.view.yaw; c.pitch = S.view.pitch; guide.place(spot(S, wide)) }
      else { const d = c.pos.distanceTo(S.pos), walk = from.room === S.room && d < 34; c.trip = { t: 0, walk, for: walk ? Math.min(1.7, Math.max(0.8, d / 13)) : 1.25, pos: c.pos.clone(), yaw: c.yaw, pitch: c.pitch, run: aim(c.pos, S.pos).yaw }; if (walk && d > 6) guide.place(t.p.lerpVectors(c.pos, spot(S, wide), 0.55)) }
    }
    let power = 1, dark = 0, shake = 0
    const T = c.trip
    if (T) {
      T.t += dt; const k = clamp(T.t / T.for)
      if (T.walk) { // looks where it is going, but steps back without turning round
        const m = Math.sin(k * Math.PI) * 0.8, j = smooth(k); c.pos.lerpVectors(T.pos, S.pos, j)
        c.yaw = T.yaw + (near(T.yaw, S.view.yaw) - T.yaw) * j; if (T.pos.distanceTo(S.pos) > 6 && Math.abs(near(S.view.yaw, T.run) - S.view.yaw) < 1.9) c.yaw += (near(c.yaw, T.run) - c.yaw) * m; c.pitch = T.pitch + (S.view.pitch - T.pitch) * j
      } else {
        const here = T.t > 0.45
        if (!here) { c.pos.x -= Math.sin(c.yaw) * dt * 5; c.pos.z -= Math.cos(c.yaw) * dt * 5; dark = smooth(clamp(T.t / 0.3)); power = 1 - dark }
        else {
          if (!T.there) { T.there = true; c.yaw = S.view.yaw; c.pitch = S.view.pitch; c.night = S.night; guide.place(spot(S, wide)) }
          const u = (T.t - 0.45) / 0.8; c.pos.copy(S.pos); c.pos.x += Math.sin(c.yaw) * (1 - smooth(clamp(u))) * 1.1; c.pos.z += Math.cos(c.yaw) * (1 - smooth(clamp(u))) * 1.1
          if (u > 0.2 && !T.lit) { T.lit = true; live.audio.torch() }
          power = smooth(clamp((u - 0.2) / 0.3)); dark = 1 - smooth(clamp((u - 0.25) / 0.75))
        }
      }
      if (k >= 1) c.trip = null
    }

    // Leaning in towards whatever is pointed at: a door down the street, a terminal. In the hideout, the store and at the workbench each thing has a place of its own to stand.
    const peek = !T && !K && !mid && !S.close && !S.faces && live.peek && TARGETS[live.peek], P = peek ? aim(S.pos, peek) : S.view, far = peek ? Math.min(S.pos.distanceTo(peek), S.room === 'lab' ? 11 : 999) : 0, base = wide ? 54 : 66
    c.push += ((peek && far < 12 ? 1 : 0) - c.push) * e(5)
    if (!T && !K) {
      const amt = far > 12 ? 1 : 0.72; c.yaw += (near(c.yaw, S.view.yaw + (near(S.view.yaw, P.yaw) - S.view.yaw) * (peek ? amt : 1)) - c.yaw) * e(5); c.pitch += (S.view.pitch + (P.pitch - S.view.pitch) * (peek ? amt : 1) - c.pitch) * e(5)
      t.p.copy(S.pos); if (peek && far < 12) t.p.lerp(t.hold.set(peek.x, S.pos.y, peek.z), 0.3); c.pos.lerp(t.p, e(5))
    }
    const fov = K ? K.fov : far > 12 ? base * (far > 90 ? 0.62 : 0.42) : base; c.fov += (fov - c.fov) * e(5)

    // The opening, and the fright after too many wrong answers: dark, the torch catches, something is right there, the light drives it off.
    live.cover = intro === 'gate' || (!!T && !T.walk && T.there && T.t < 0.6)
    if (mid) { dark = 1; power = 0; c.pitch = -0.17 }
    if (live.ambush) { live.ambush = false; if (!still && !T && !mid) { c.hit = 0.001; live.audio.torch() } }
    if (intro === 'scare' || c.hit) {
      const was = c.hit; c.hit += dt; const h = c.hit, on = (m) => was < m && h >= m, open = intro === 'scare'
      if (on(0.3) || (h > 0.3 && !game.walkers.actor && h < 0.5)) game.walkers.scare(camera, c.yaw)
      if (open && on(0.35)) live.audio.torch(); if (on(0.72)) { live.audio.torch(); live.audio.sting() }
      power = h < 0.35 ? 0 : h < 0.42 ? 0.5 : h < 0.72 ? 0 : 1; dark = Math.max(open ? 0 : h < 0.72 ? smooth(clamp(h / 0.2)) : 0, 1 - smooth(clamp((h - 2.3) / 1.6))); shake = Math.max(0, 1 - Math.abs(h - 0.95) / 0.75)
      const down = 1 - smooth(clamp((h - 2.2) / 1.6)); c.pitch = S.view.pitch + (-0.17 - S.view.pitch) * (open ? down : down * clamp(h / 0.3))
      if (h > 3.9) { c.hit = 0; live.noise = 0; if (open) { useStore.setState({ intro: 'done' }); guide.greet(); c.slow = true; c.settle = s + 3 } }
    }
    if (K) { K.update(dt, c); power = K.power; dark = K.dark; shake = K.shake; if (K.done) useStore.getState().arrive() }
    const scared = !!game.walkers.actor && (c.hit > 0 || mid)

    // A solved project's light stays on.
    const lit = solved[page] ? 0.42 : 1; if (solved[page] && c.lit !== page) { c.glare = 1 } c.lit = solved[page] ? page : null; c.glare = Math.max(0, (c.glare || 0) - dt * 0.9)
    c.night += ((K ? (K.indoor ? 0.5 : 0.8) : S.night * lit) - c.night) * e(2.5); c.inside = K ? K.indoor : T && !T.walk && !T.there ? c.inside : S.room === 'lab'
    c.tone = c.tone || S.tone.clone(); if (first || (T && !T.walk && T.there)) c.tone.copy(S.tone); else if (!K) c.tone.lerp(S.tone, e(1.6)); mood.indoor = !!c.inside; mood.set(Math.max(c.night - c.glare * 0.5, dark), dark, c.tone)

    const speed = first || (T && !T.walk) || (K && K.phase !== 'run') ? 0 : t.was.distanceTo(c.pos) / Math.max(dt, 0.001)
    c.go += ((still ? 0 : Math.min(1, speed / 3)) - c.go) * (1 - Math.exp(-dt * 6)); c.phase += Math.min(speed, 6) * dt * 1.9
    const foot = Math.floor(c.phase / Math.PI); if (foot !== c.foot) { c.foot = foot; if (c.go > 0.25) live.audio.step(speed > 5, 0.8) }
    if (mid || c.hit || (K && !look360.held && performance.now() - look360.at > 700)) ahead()
    const swing = first || still || (T && !T.walk && T.there && T.t < 0.6) ? 1 : 1 - Math.exp(-dt * (look360.held ? 20 : 7)); c.lx = (c.lx || 0) + (look360.x - (c.lx || 0)) * swing; c.ly = (c.ly || 0) + (look360.y - (c.ly || 0)) * swing
    if (Math.abs(look360.x) >= TAU && Math.abs(look360.x - c.lx) < 0.01) { const k = Math.trunc(look360.x / TAU) * TAU; look360.x -= k; c.lx -= k }
    live.away = Math.abs(near(0, look360.x)) + Math.abs(look360.y)
    const mx = live.aim.x / innerWidth - 0.5, my = live.aim.y / innerHeight - 0.5, look = still || mid || live.peek ? 0 : 1, ease = 1 - Math.exp(-dt * 3.5), jolt = still ? 0 : shake * shake * 0.022
    // The pointer turns the torch, not the head: the view barely moves, so nothing slides away from under a click. Where things in the room can be clicked it does not move at all.
    c.mx = (c.mx || 0) + (mx * look - (c.mx || 0)) * ease; c.my = (c.my || 0) + (my * look - (c.my || 0)) * ease
    camera.position.set(c.pos.x, c.pos.y + Math.sin(c.phase * 2) * 0.04 * c.go + (still || live.peek ? 0 : Math.sin(s * 1.1) * 0.008), c.pos.z)
    camera.rotation.set(Math.max(-1.35, Math.min(1.35, c.pitch + c.ly - c.my * 0.022 + Math.sin(s * 47) * jolt)), c.yaw + c.lx - c.mx * 0.035 + Math.sin(s * 61) * jolt, Math.sin(c.phase) * 0.008 * c.go)

    // Slide the view out from behind the text.
    const away = Math.abs(near(0, c.lx)), to = (1 - smooth(clamp((away - 0.12) / 0.6))) * (wide && !mid && !K && S.side ? ((S.side === 'right' ? 0.2 : -0.2) + (S.aside || 0)) * size.width : 0)
    c.shift += (to - c.shift) * (T && !T.walk && T.there && T.t < 0.6 ? 1 : s < (c.settle || 0) ? 1 - Math.exp(-dt * 1.6) : e(5)); camera.fov = c.fov
    // On a phone the words are at the bottom, so the picture moves up and Hemanth stands above them.
    const up = (1 - smooth(clamp((away - 0.12) / 0.6))) * (!wide && !mid && !K ? size.height * 0.19 : 0); c.lift += (up - c.lift) * (first ? 1 : e(5))
    camera.setViewOffset(size.width, size.height, c.shift, c.lift, size.width, size.height); camera.updateMatrixWorld()

    // Torch. Without a mouse it sweeps the street by itself.
    const auto = !live.aim.t || (matchMedia('(pointer: coarse)').matches && performance.now() - live.aim.t > 2500)
    const ax = mid ? 0 : auto ? 0.36 * -Math.sign(c.shift || -1) * (wide ? 1 : 0.2) + Math.sin(s * 0.5) * 0.3 : mx * 2, ay = mid ? 0.02 : auto ? 0.02 + Math.sin(s * 0.8) * 0.05 : -my * 2
    const f = 1 - Math.exp(-dt * 13); c.tx += (ax - c.tx) * f; c.ty += (ay - c.ty) * f
    t.ray.setFromCamera(t.q.set(c.tx, c.ty), camera); t.beam.copy(t.ray.ray.direction)
    const L = light.current; live.flash = Math.max(0, live.flash - dt * 1.6); c.burst = (c.burst || 0) + (live.flash - (c.burst || 0)) * (1 - Math.exp(-dt * 12))
    if (L) {
      L.position.copy(t.p.set(0.32, -0.28, 0).applyMatrix4(camera.matrixWorld)); t.hold.copy(camera.position).addScaledVector(t.beam, 14)
      if (scared && game.walkers.face && game.walkers.actor.t < 2.6) L.target.position.lerp(game.walkers.face, c.hit < 0.7 ? 1 : 1 - Math.exp(-dt * 9)); else L.target.position.lerp(t.hold, first || (T && !T.walk) ? 1 : f * 1.6 > 1 ? 1 : f * 1.6)
      L.target.updateMatrixWorld()
      // Dim for whoever is close in the beam, so no face is bleached white.
      const gx = guide.pos.x - camera.position.x, gz = guide.pos.z - camera.position.z, gd = Math.hypot(gx, gz), hit = (gx * t.beam.x + gz * t.beam.z) / Math.max(0.1, gd) > 0.95 ? gd : 99, room = S.room !== 'street' && S.room !== 'tower' ? (S.close || 5) : 99
      c.near = (c.near || 1) + (clamp((scared ? 1.1 : Math.min(game.walkers.closest, hit, room) - 0.6) / 11.5 + (scared ? 0.025 : 0.03)) - (c.near || 1)) * (1 - Math.exp(-dt * (scared ? 30 : 6)))
      L.intensity = (26 + 66 * Math.max(c.night, dark)) * c.near * power * (1 + c.burst * 0.8)
    }

    // Hemanth goes first and is waiting on arrival.
    const post = spot(S, wide)
    if (mid) guide.place(t.p.set(post.x + 0.2, 0, post.z - 9))
    if (c.slow && (guide.pos.distanceTo(post) < 0.4 || page !== 'home')) c.slow = false
    if (c.slow) guide.hello = Math.max(guide.hello || 0, 3)
    if (K) K.guide(dt, s, camera); else guide.update(dt, s, camera, post, { id: T ? null : open, side: S.side || 'right', night: Math.max(c.night, 0.3), slow: c.slow, still })

    game.stroll(dt, camera, t.beam, (size.height * gl.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360)), idle ? 1 : power)
    live.audio.page(dt, c.night, mid ? 0 : Math.min(1, game.walkers.threat + live.noise * 0.12), K ? (K.phase === 'lift' ? 'lift' : 'street') : AIR[root(open)] || 'street')

    const danger = document.getElementById('danger'); if (danger) danger.style.opacity = mid ? 0.01 : Math.min(1, Math.max(0.01, game.walkers.threat - 0.25) * 0.8 + live.noise * 0.25).toFixed(2)

    // Buttons that sit on things in the world
    // They appear once the view has come to rest, so they never move under the pointer.
    const step = Math.abs(c.yaw + c.lx - (c.yaw0 ?? 9)) + Math.abs(c.pitch + c.ly - (c.pitch0 ?? 9)) + t.was.distanceTo(c.pos) * 0.3 + Math.abs(fov - c.fov) * 0.01 + Math.abs(to - c.shift) * 0.001; c.yaw0 = c.yaw + c.lx; c.pitch0 = c.pitch + c.ly
    const pace = step / Math.max(dt, 0.001); if (T || pace > 0.12) c.rest = 0; else if (c.rest || pace < 0.014) c.rest = (c.rest || 0) + dt
    for (const [id, el] of live.spots) {
      const at = TARGETS[id]; if (!at || !el) continue
      t.p.copy(at).project(camera); const px = (t.p.x + 1) / 2, fits = (S.side !== 'right' || px < 0.46) && (S.side !== 'left' || px > 0.54) && t.p.z < 1 && Math.abs(t.p.x) < 0.98 && Math.abs(t.p.y) < 0.95
      if (!c.rest || mid) el.dataset.on = ''; else if (!el.dataset.on) el.dataset.on = fits ? 'yes' : 'no'; const on = el.dataset.on === 'yes'
      el.style.transform = `translate(${((t.p.x + 1) / 2) * size.width}px, ${((1 - t.p.y) / 2) * size.height}px)`; el.dataset.edge = S.side === 'right' && px > 0.36; el.style.opacity = on ? 1 : 0; el.style.visibility = on ? '' : 'hidden'
    }
    if (idle && (T || c.rest < 0.2 || speed > 0.02 || guide.speed > 0.05 || c.hit || Math.abs(fov - c.fov) > 0.3 || Math.abs(to - c.shift) > 1 || Math.abs(up - c.lift) > 1 || live.flash > 0 || Math.abs(look360.x - c.lx) + Math.abs(look360.y - c.ly) > 0.002)) invalidate()
  }, -1)
  return idle ? null : <Torch light={light} />
}
