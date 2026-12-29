import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { live } from '../live.js'
import { useStore, reducedMotion } from '../store.js'
import { G } from './game/sim.js'
import { airPose, guidePose, shovePose, stride, walk } from './figure.js'
import { mood } from './atmosphere.js'
import Torch from './Torch.jsx'
import { LANDING, STAND, THINGS, VIEWS } from './places.js'

// Runs o.t from 0 to 1, slow at both ends. A long pause (another tab) does not make it jump.
function glide(o, { duration, onUpdate, onComplete }) {
  let on = true, k = 0, was = performance.now()
  const step = (now) => { if (!on) return; k = Math.min(1, k + Math.min(0.05, Math.max(0, now - was) / 1000) / duration); was = now; o.t = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; onUpdate(); if (k < 1) requestAnimationFrame(step); else onComplete() }
  requestAnimationFrame(step)
  return { kill() { on = false } }
}

const HEAD = 1.52, WALK = 2.3, SPRINT = 6
const aim = (from, to) => { const d = to.clone().sub(from); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) } }
const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) // shortest way round
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const DRIVE = { id: 'drive', label: 'Drive this car', car: true }
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump' }

// Moves the survivor, and owns the camera. The camera follows behind them, except on the
// landing view and at an open panel, where it flies to a fixed viewpoint.
export default function Explorer({ game, idle }) {
  const { camera, gl, size, invalidate } = useThree()
  const trip = useStore((s) => s.trip), panel = useStore((s) => s.panel), entered = useStore((s) => s.entered)
  const still = useMemo(reducedMotion, [])
  const body = game.body, light = useRef()
  const m = useRef(null)
  if (!m.current) m.current = { pos: game.player.feet, heading: Math.PI, speed: 0, phase: 0, yaw: 0, pitch: -0.04, dist: 3.4, zoom: 3.4, keys: {}, view: { pos: new THREE.Vector3(), yaw: 0, pitch: 0 }, hold: 0, holdFor: 1, fly: null, flyT: 1, shift: 0, lift: 0, trip: 0, mx: 0, my: 0, drag: null, moved: 0, busy: 0, free: 9, air: 0, lastStep: 0, carDist: 0 }
  if (import.meta.env.DEV) { window.__cam = m.current; window.__camera = camera; window.__game = game; window.__live = live }

  const stand = (s) => { const c = m.current; if (game.car) game.leave(); if (game.down > 0) game.revive(); game.player.warp(s.at.x, s.at.z); c.heading = s.yaw; c.yaw = s.yaw + Math.PI; c.pitch = -0.04 }
  const fixed = (v) => { const c = m.current; c.view.pos.copy(v.pos); Object.assign(c.view, aim(v.pos, v.look)); c.hold = 1 }

  useEffect(() => { game.roam(true); mood.set(0.62); return () => mood.set(0) }, [game]) // dusk, dark enough for the torch to matter

  useEffect(() => { // first frame, including deep links
    camera.rotation.order = 'YXZ'
    const s = useStore.getState()
    m.current.trip = s.trip
    stand(STAND[s.panel] || STAND.start)
    if (!s.entered) fixed(LANDING); else if (s.panel) fixed(VIEWS[s.panel]); else m.current.hold = 0
  }, [])

  const settled = useRef(false)
  useEffect(() => {
    if (!settled.current) { settled.current = true; return }
    const c = m.current, s = useStore.getState(), jumped = c.trip !== s.trip
    c.trip = s.trip; c.fly?.kill(); c.fly = null; c.flyT = 1; c.busy = 1
    const here = () => { c.view.pos.copy(camera.position); c.view.yaw = camera.rotation.y; c.view.pitch = camera.rotation.x }

    if (s.entered && !s.panel) { // hand the camera back to the survivor
      here(); c.hold = still ? 0 : 1; c.holdFor = 1
      if (jumped && s.place === 'city') { const far = c.pos.distanceTo(STAND.start.at) > 12; if (far || c.fresh) stand(STAND.start); c.holdFor = far ? 0.01 : 1.6 }
      c.fresh = false
      return
    }
    document.exitPointerLock?.()
    const to = s.entered ? VIEWS[s.panel] : LANDING, spot = s.entered ? STAND[s.panel] : STAND.start
    if (!s.entered) c.fresh = true
    const away = c.pos.distanceTo(spot.at) > 9 || !s.entered
    const from = camera.position.clone(), end = aim(to.pos, to.look), dist = from.distanceTo(to.pos)
    if (still || dist < 0.05) { fixed(to); if (away) stand(spot); return }
    here(); c.hold = 1; c.flyT = 0
    // On long trips, step out to the middle of the street, follow it, then turn in.
    const pts = [from]
    if (dist > 12) for (const p of [from, to.pos]) if (Math.abs(p.x) > 5) pts.push(new THREE.Vector3(Math.sign(p.x) * 1.2, 2.1, p.z + (p === from ? 6 : -6) * Math.sign(to.pos.z - from.z)))
    if (pts.length === 3 && (pts[2].z - pts[1].z) * (to.pos.z - from.z) < 0) pts.splice(1, 2, new THREE.Vector3(0, 2.1, (from.z + to.pos.z) / 2))
    pts.push(to.pos.clone())
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), start = { yaw: c.view.yaw, pitch: c.view.pitch }, o = { t: 0 }, ahead = new THREE.Vector3()
    c.fly = glide(o, {
      duration: Math.min(5, 1 + dist * 0.045),
      onUpdate() {
        c.flyT = o.t
        curve.getPointAt(o.t, c.view.pos); curve.getPointAt(Math.min(1, o.t + 0.1), ahead)
        const run = dist > 12 && ahead.distanceTo(c.view.pos) > 0.3 ? aim(c.view.pos, ahead) : end
        const lead = smooth(0, 0.3, o.t), settle = smooth(dist > 12 ? 0.62 : 0, 1, o.t)
        const a = start.yaw + (near(start.yaw, run.yaw) - start.yaw) * lead
        c.view.yaw = a + (near(a, end.yaw) - a) * settle
        const p = start.pitch + (run.pitch * 0.4 - start.pitch) * lead
        c.view.pitch = p + (end.pitch - p) * settle
        if (away && o.t > 0.45 && !c.moved2) { c.moved2 = true; stand(spot) }
        invalidate()
      },
      onComplete() { c.fly = null; c.flyT = 1 },
    })
    c.moved2 = false
    return () => c.fly?.kill()
  }, [trip, panel, entered])

  useEffect(() => {
    const c = m.current, el = gl.domElement, fine = matchMedia('(pointer: fine)').matches
    const free = () => { const s = useStore.getState(); return s.entered && !s.panel && !s.map }
    const locked = () => document.pointerLockElement === el
    const key = (down) => (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return
      const s = useStore.getState(), k = KEYS[e.code]
      if (down) live.audio?.wake()
      if (down && !e.repeat && free()) {
        if (e.code === 'KeyE') return s.act()
        if (e.code === 'KeyF') return game.toggleCar()
        if (e.code === 'KeyQ') return game.push()
      }
      if (k === 'jump' && /BUTTON|^A$/.test(e.target.tagName) && s.panel) return
      if (!k || !s.entered || (s.panel && (e.code.startsWith('Arrow') || k === 'jump'))) return
      c.keys[k] = down && !s.map
      if (down && k === 'jump' && !e.repeat && free() && !game.car) game.player.jump()
      if (down && k !== 'run' && s.panel) s.close()
      if (e.code.startsWith('Arrow') || k === 'jump') e.preventDefault()
      invalidate()
    }
    const turn = (dx, dy) => { c.yaw -= dx * 0.0028; c.pitch = THREE.MathUtils.clamp(c.pitch - dy * 0.0022, -0.75, 0.85); c.busy = 0.3; c.free = 0; invalidate() }
    const down = (e) => { live.audio?.wake(); if (locked()) return; c.drag = [e.clientX, e.clientY]; c.moved = 0 }
    const move = (e) => {
      c.mx = e.clientX / innerWidth - 0.5; c.my = e.clientY / innerHeight - 0.5
      if (!free()) return
      if (locked()) return turn(e.movementX, e.movementY)
      if (!c.drag) return
      const dx = e.clientX - c.drag[0], dy = e.clientY - c.drag[1]
      c.moved += Math.abs(dx) + Math.abs(dy); c.drag = [e.clientX, e.clientY]
      if (c.moved > 4) turn(dx * 1.3, dy * 1.3)
    }
    const up = () => { c.drag = null }
    // A plain click on the scenery gives the mouse to the camera; Escape gives it back.
    const click = () => { if (fine && free() && c.moved < 5 && !locked() && document.body.style.cursor !== 'pointer') Promise.resolve(el.requestPointerLock?.()).catch(() => {}) }
    const wheel = (e) => { if (free()) { c.zoom = THREE.MathUtils.clamp(c.zoom + e.deltaY * 0.003, 2, 5.5); invalidate() } }
    const kd = key(true), ku = key(false), clear = () => { c.keys = {} }
    const on = [[window, 'keydown', kd], [window, 'keyup', ku], [window, 'blur', clear], [el, 'pointerdown', down], [window, 'pointermove', move], [window, 'pointerup', up], [window, 'pointercancel', up], [el, 'click', click], [el, 'wheel', wheel]]
    on.forEach(([t, n, f]) => t.addEventListener(n, f, { passive: n === 'wheel' ? true : undefined }))
    return () => on.forEach(([t, n, f]) => t.removeEventListener(n, f))
  }, [gl, invalidate])

  const tmp = useMemo(() => ({ aimAt: new THREE.Vector3(), dir: new THREE.Vector3(), p: new THREE.Vector3(), cam: new THREE.Vector3(), head: new THREE.Vector3(), side: new THREE.Vector3() }), [])

  useFrame(({ clock }, raw) => {
    const c = m.current, dt = Math.min(raw, 0.12), s = useStore.getState(), k = c.keys, st = live.stick
    const mine = s.entered && !s.panel && !s.map

    // --- Input
    let f = mine ? (k.f ? 1 : 0) - (k.b ? 1 : 0) + st.f : 0, r = mine ? (k.r ? 1 : 0) - (k.l ? 1 : 0) + st.r : 0
    const raw2 = Math.hypot(f, r), n = Math.min(1, raw2), pl = game.player, car = game.car, p = c.pos
    if (raw2 > 1) { f /= raw2; r /= raw2 }
    const top = k.run || Math.hypot(st.f, st.r) > 0.92 ? SPRINT : WALK
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), wx = (-sy * f + cy * r) * top, wz = (-cy * f - sy * r) * top
    if (car) { car.input.gas = f; car.input.steer = -r; car.input.hand = mine && (!!k.jump || !!live.hand); pl.want.set(0, 0, 0) } else pl.want.set(wx, 0, wz)

    game.update(dt, camera, c.yaw)

    // --- Survivor's body
    const vel = pl.vel, sp = car ? 0 : Math.hypot(vel.x, vel.z)
    c.speed += (sp - c.speed) * (1 - Math.exp(-dt * 14))
    if (n > 0.05 && !car) c.heading += (near(c.heading, Math.atan2(wx, wz)) - c.heading) * (1 - Math.exp(-dt * 10))
    if (game.turnTo != null) { c.heading = near(c.heading, game.turnTo); game.turnTo = null }
    const run = car ? 0 : smooth(WALK + 0.4, SPRINT - 0.6, c.speed), bones = body.userData.bones
    if (game.down <= 0) {
      const back = Math.sin(c.heading) * vel.x + Math.cos(c.heading) * vel.z < -0.3 ? -1 : 1 // legs run backwards when backing off
      if (pl.grounded) c.phase += (c.speed * dt * back) / stride(run)
      walk(bones, { phase: c.phase, move: smooth(0.05, 1.3, c.speed), run, t: still ? 0 : clock.elapsedTime })
      c.air += ((pl.air > 0.12 || pl.jumped ? 1 : 0) - c.air) * (1 - Math.exp(-dt * 14)); if (pl.grounded && pl.air === 0) pl.jumped = false
      pl.land = Math.max(0, pl.land - dt * 3.4)
      guidePose(bones, { lamp: 1 - Math.max(run * 0.45, c.air), t: still ? 0 : clock.elapsedTime })
      airPose(bones, c.air, THREE.MathUtils.clamp(vel.y / 6, -1, 1), Math.sin(pl.land * Math.PI) * 0.8)
      if (game.shove > 0) shovePose(bones, Math.sin((game.shove / 0.45) * Math.PI))
      const gy = pl.grounded ? 1 - Math.exp(-dt * 16) : 1 // glide over kerbs instead of popping up them
      if (Math.abs(p.y - body.position.y) > 1.5) body.position.y = p.y
      body.position.set(p.x, body.position.y + (p.y - body.position.y) * gy, p.z)
      body.rotation.set(0, c.heading, 0)
      const foot = Math.floor(c.phase * 2); if (foot !== c.lastStep) { c.lastStep = foot; if (pl.grounded && c.speed > 0.6) live.audio?.step(run > 0.5) }
    }
    live.yaw = car ? Math.atan2(car.vel.x, car.vel.z) : c.heading
    if (car) { tmp.p.set(0, 0, 1).applyQuaternion(car.track.q); live.yaw = Math.atan2(tmp.p.x, tmp.p.z) }
    live.look = c.yaw + Math.PI

    // --- What is within reach
    let best = null, bd = 99
    if (mine && !car && game.down <= 0) for (const t of THINGS) { const d = Math.hypot(t.at.x - p.x, t.at.z - p.z); if (d < t.reach && d < bd) { bd = d; best = t } }
    if (mine && !car && !best && game.down <= 0 && game.cars.near(p)) best = DRIVE
    if (best !== s.near) useStore.setState({ near: best })
    if (mine && s.note && c.speed > 1.5) { c.noteT = (c.noteT || 0) + dt; if (c.noteT > 2.5) { s.setNote(null); c.noteT = 0 } } else c.noteT = 0

    // --- Camera behind the shoulder, pulled in when something is in the way
    const { aimAt, dir, cam } = tmp
    c.free += dt
    c.carK = (c.carK || 0) + ((car ? 1 : 0) - (c.carK || 0)) * (1 - Math.exp(-dt * 5)) // blends between walking and driving views
    if (car) { // drift back behind the car when the mouse is idle
      const s2 = car.speed, k2 = smooth(0.7, 2, c.free) * Math.min(1, Math.abs(s2) / 7)
      if (s2 > 1) c.yaw += (near(c.yaw, live.yaw + Math.PI) - c.yaw) * (1 - Math.exp(-dt * 3.2 * k2))
      c.pitch += (-0.13 - c.pitch) * (1 - Math.exp(-dt * 1.6 * k2))
    }
    if (game.down > 0) tmp.p.copy(game.rag.centre).setY(game.rag.centre.y + 0.3); else tmp.p.set(p.x, body.position.y + HEAD, p.z)
    const side = 0.42, ck = c.carK
    if (car) tmp.p.set(p.x, p.y + 1.25, p.z)
    aimAt.set(tmp.p.x + Math.cos(c.yaw) * side * (1 - ck), tmp.p.y, tmp.p.z - Math.sin(c.yaw) * side * (1 - ck))
    dir.set(Math.sin(c.yaw) * Math.cos(c.pitch), -Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch))
    const far = c.zoom * (1 - ck) + (5.2 + c.zoom * 0.35 + Math.min(1.6, live.speed * 0.06)) * ck
    tmp.head.set(tmp.p.x, tmp.p.y, tmp.p.z)
    // The shoulder point itself must not be inside a wall.
    tmp.side.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); const shoulder = game.sim.sweep(tmp.head, tmp.side, 0.16, side, G.STATIC); if (shoulder < side && ck < 0.5) aimAt.copy(tmp.head).addScaledVector(tmp.side, Math.max(0, shoulder - 0.02))
    let room = game.sim.sweep(aimAt, dir, 0.18, far, G.STATIC)
    room = Math.max(0.35, room - 0.04)
    c.dist += (room - c.dist) * (1 - Math.exp(-dt * (room < c.dist ? 30 : 4)))
    cam.copy(aimAt).addScaledVector(dir, c.dist)

    if (mine && c.hold > 0) c.hold = Math.max(0, c.hold - dt / c.holdFor)
    const w = mine ? c.hold * c.hold * (3 - 2 * c.hold) : 1
    camera.position.lerpVectors(cam, c.view.pos, w)
    const drift = !s.entered && !still && !c.fly
    camera.rotation.set(c.pitch + (c.view.pitch - c.pitch) * w - (drift ? c.my * 0.025 : 0), c.yaw + (near(c.yaw, c.view.yaw) - c.yaw) * w - (drift ? c.mx * 0.06 : 0), 0)
    if (game.shake > 0.004 && !still) { const a = game.shake * game.shake * 0.05 + game.shake * 0.012, t = clock.elapsedTime * 47; camera.rotation.x += Math.sin(t) * a; camera.rotation.y += Math.sin(t * 1.31 + 2) * a; camera.rotation.z = Math.sin(t * 0.83) * a * 0.7 }
    body.visible = !car && !(s.panel && c.flyT > 0.2) && (w > 0.6 || c.dist > 0.8 || game.down > 0)

    // Slide the picture out from under an open panel.
    const wide = size.width >= 768
    const tx = s.panel && wide ? Math.min(size.width * 0.46, 640) / 2 : 0, ty = s.panel && !wide ? size.height * 0.36 : 0
    const q = still ? 1 : 1 - Math.exp(-dt * 5)
    c.shift += (tx - c.shift) * q; c.lift += (ty - c.lift) * q
    const fov = (wide ? 56 : 70) + run * 5 + (car ? Math.min(16, live.speed * 0.62) : 0); camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 5))
    if (c.shift > 0.5 || c.lift > 0.5) camera.setViewOffset(size.width, size.height, c.shift, c.lift, size.width, size.height)
    else if (camera.view?.enabled) camera.clearViewOffset()
    camera.updateProjectionMatrix()

    // Torch from the shoulder, along the view. The lantern lights the ground around the survivor.
    body.updateMatrixWorld(true); game.lamp.update(still ? 0 : clock.elapsedTime, body.visible ? 0.9 : 0)
    const L = light.current
    if (L) { camera.getWorldDirection(tmp.dir); L.position.set(p.x, p.y + 1.4, p.z).addScaledVector(tmp.dir, 0.3); L.target.position.copy(L.position).addScaledVector(tmp.dir, 14); L.target.updateMatrixWorld(); L.intensity = car || game.down > 0 || !s.entered ? 0 : 60 }

    // In software rendering, draw only while something is changing.
    c.busy = Math.max(0, c.busy - dt)
    if (idle && !s.map && (game.busy || n > 0.05 || c.speed > 0.05 || c.fly || c.busy || (mine && c.hold > 0) || Math.abs(tx - c.shift) > 1 || Math.abs(ty - c.lift) > 1)) invalidate()
  }, -1)

  return idle ? null : <Torch light={light} />
}
