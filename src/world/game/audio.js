import { VOICES } from './voices.js'
import { FX, LOOPS, SHUT_HIT } from './fx.js'

// Every sound is a CC0 recording cut by scripts/bake-sound.py and bake-fx.py; only the tyre skid is filtered noise.
// Files are fetched only when sound is wanted. Starts on the first key or click, as browsers require.
const FILES = ['fx', 'loops', 'voices', 'wind', 'dread'], LEVEL = 0.85
// How each place sounds: what hums there, how much wind gets in, how much it echoes.
const ROOMS = {
  street: { wind: 1, dread: 1, fire: 0.05, echo: 0.16, far: ['crow', 'sheet', 'groan', 'groan'] },
  lab: { wind: 0, dread: 0.35, hum: 0.26, air: 0.4, echo: 0.34, far: ['latch', 'bang'] },
  hideout: { wind: 0.28, dread: 0.3, fire: 0.34, echo: 0.12, far: ['groan', 'sheet'] },
  store: { wind: 0.4, dread: 0.7, hum: 0.12, echo: 0.24, far: ['groan', 'sheet', 'bump'] },
  tower: { wind: 1.5, dread: 0.5, hum: 0.1, echo: 0.14, far: ['thunder', 'thunder', 'sheet'] },
  lift: { wind: 0, dread: 0.5, echo: 0.38, far: [] },
}
export class Audio {
  constructor(muted) { this.muted = muted; this.clips = {}; this.last = {}; this.beds = {}; this.loops = {}; this.late = []; this.next = 9; this.room = ROOMS.street }
  // Fetched while the opening is being read, so the first sound is there on the first click.
  prime() { if (!this.muted) for (const n of FILES.slice(0, 2)) fetch(`/sound/${n}.mp3`).then((r) => r.arrayBuffer()).catch(() => {}) }
  // Opening the sound card takes a tenth of a second: done early and left asleep, so the first click does not pay for it.
  ahead() { if (!this.ctx && !this.muted && window.AudioContext) this.spare ||= new AudioContext() }
  wake() {
    if (this.ctx || !window.AudioContext) { this.ctx?.state === 'suspended' && this.ctx.resume(); return }
    const c = (this.ctx = this.spare || new AudioContext()); if (c.state === 'suspended') c.resume(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : LEVEL; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; this.out.connect(comp).connect(c.destination)
    this.talk = c.createGain(); this.talk.gain.value = this.muted ? 0 : 1; this.ear = c.createAnalyser(); this.ear.fftSize = 512; this.ears = new Float32Array(512); this.talk.connect(this.ear); this.talk.connect(comp)
    this.echo = c.createGain(); this.echo.gain.value = this.room.echo; this.skid = c.createGain(); this.skid.gain.value = 0; this.skid.connect(this.out)
    // The rest a piece at a time, so the first click is not held up. Whatever is played meanwhile waits in line.
    const soon = (...jobs) => jobs.length && setTimeout(() => { jobs[0](); soon(...jobs.slice(1)) }, 30)
    let ir
    soon(() => { // The echo of the place: a dark tail that dies away in a second and a half.
      const n = Math.floor(c.sampleRate * 1.5); ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { const u = i / n; low += (Math.random() * 2 - 1 - low) * (0.55 - 0.45 * u); d[i] = i < c.sampleRate * 0.012 ? 0 : low * (1 - u) ** 3.2 } }
    }, () => { const hall = c.createConvolver(); hall.buffer = ir; this.echo.connect(hall).connect(this.out) }, () => {
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 3; s.connect(f).connect(this.skid); s.start()
    })
    if (!this.muted) this.load()
  }
  load() {
    if (this.loading || !this.ctx) return
    this.loading = Promise.all(FILES.map((n) => fetch(`/sound/${n}.mp3`).then((r) => r.arrayBuffer()).then((a) => this.ctx.decodeAudioData(a)).then((buf) => {
      this.clips[n] = buf
      if (n === 'fx') { const now = performance.now(); for (const [t, args] of this.late) if (now - t < 1500) this.play(...args); this.late = [] }
      else if (n === 'loops') for (const k of ['hum', 'air', 'fire', 'static', 'engine', 'surf']) this.loops[k] = this.ring(k)
      else if (n !== 'voices') this.bed(n)
    }).catch(() => {})))
  }
  // A recording that repeats with a long cross-fade, so there is no seam.
  bed(n) {
    const c = this.ctx, g = (this.beds[n] = c.createGain()), buf = this.clips[n], fade = 3; g.gain.value = 0
    // The wind was recorded with a whistle in it that wears on the ear: turned down here.
    if (n === 'wind') { const f = c.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = 1300; f.Q.value = 0.8; f.gain.value = -14; g.connect(f).connect(this.out) } else g.connect(this.out)
    const play = (at) => { const s = c.createBufferSource(), e = c.createGain(); s.buffer = buf; e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(1, at + fade); e.gain.setValueAtTime(1, at + buf.duration - fade); e.gain.linearRampToValueAtTime(0, at + buf.duration); s.connect(e).connect(g); s.start(at); const next = at + buf.duration - fade; s.onended = () => s.disconnect(); setTimeout(() => play(Math.max(next, c.currentTime + 0.05)), Math.max(0, (next - c.currentTime - 1) * 1000)) }
    play(c.currentTime + 0.05)
  }
  // One that was cut to join up with itself. Silent until it is turned up.
  ring(k) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), [at, len] = LOOPS[k]; s.buffer = this.clips.loops; s.loop = true; s.loopStart = at; s.loopEnd = at + len; g.gain.value = 0; s.connect(g).connect(this.out); s.start(0, at + Math.random() * len); g.src = s; return g }
  mute(on) { this.muted = on; if (this.ctx) { this.level(0.05); this.talk.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.05) } if (!on) this.load() }
  // --- Hemanth's own voice. Everything else steps back while he speaks.
  get awake() { return this.ctx?.state === 'running' }
  async speak(url, done) {
    const mine = (this.word = { url, done, from: 0 }), c = this.ctx; if (!c) return done()
    try { mine.buf = await ((this.said ||= {})[url] ||= fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() }).then((a) => c.decodeAudioData(a))) } catch { delete this.said[url]; if (this.word === mine) this.shush(); return done() }
    if (this.word === mine && !this.resting) this.begin(mine)
  }
  begin(w) { const c = this.ctx, s = (w.src = c.createBufferSource()); s.buffer = w.buf; s.connect(this.talk); w.at = c.currentTime - w.from; s.onended = () => { if (w.src !== s) return; this.shush(); w.done() }; s.start(0, w.from); this.level(0.2) }
  halt(w) { const s = w?.src; if (!s) return; w.src = null; w.from = Math.max(0, this.ctx.currentTime - w.at); s.stop(); s.disconnect() }
  shush() { const w = this.word; this.word = null; if (w) { this.halt(w); this.level(0.8) } }
  // Holds the sentence, and goes on from the same place.
  rest(on) { this.resting = on; const w = this.word; if (!w?.buf) return; if (on) this.halt(w); else if (!w.src) this.begin(w) }
  level(t) { if (this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : LEVEL * (this.word?.src ? 0.42 : 1), this.ctx.currentTime, t) }
  // How far his mouth is open right now, 0 to 1. null: not speaking.
  get mouth() { if (!this.word?.src) return null; this.ear.getFloatTimeDomainData(this.ears); let e = 0; for (const v of this.ears) e += v * v; return Math.min(1, Math.sqrt(e / 512) * 6) }
  get off() { return !this.ctx || this.muted }
  to(g, v, t) { g && g.gain.setTargetAtTime(v, this.ctx.currentTime, t) }
  // One of the takes of a sound, never the same one twice running, a little different each time. far: 0 is beside you, 1 is streets away.
  play(name, { gain = 1, rate = 1, side = 0, far = 0, wait = 0, wet = 1, len } = {}) {
    if (this.off) return
    if (!this.clips.fx) { this.late.push([performance.now(), [name, { gain, rate, side, far, wait, wet, len }]]); return }
    const list = FX[name]; let i = Math.floor(Math.random() * list.length); if (i === this.last[name]) i = (i + 1) % list.length; this.last[name] = i
    this.slice(this.clips.fx, list[i], { gain, rate: rate * (0.95 + Math.random() * 0.1), side, wait, len, wet: wet * (1 + far * 3), cut: 18000 * (1 - far) ** 2 + 500 })
  }
  slice(buf, [at, dur], { gain, rate, side = 0, wait = 0, wet = 1, cut = 18000, len }) {
    const c = this.ctx, t = c.currentTime + wait, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(), e = c.createGain(), d = Math.min(dur, len || dur)
    s.buffer = buf; s.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = gain; p.pan.value = Math.max(-0.85, Math.min(0.85, side)); e.gain.value = wet
    if (len && len < dur) { g.gain.setValueAtTime(gain, t + (d / rate) * 0.7); g.gain.linearRampToValueAtTime(0, t + d / rate) }
    s.connect(f).connect(g).connect(p); p.connect(this.out); p.connect(e).connect(this.echo); s.start(t, at, d); s.onended = () => { p.disconnect(); e.disconnect() }
  }
  // A motor that starts, runs and stops: loudness and pitch follow [seconds, gain, rate].
  run(k, points) {
    if (this.off || !this.clips.loops) return
    const g = this.ring(k), n = this.ctx.currentTime, r = g.src.playbackRate; g.connect(this.echo); g.gain.setValueAtTime(0, n); r.setValueAtTime(points[0][2], n)
    for (const [t, v, q] of points) { g.gain.linearRampToValueAtTime(v, n + t); r.linearRampToValueAtTime(q, n + t) } g.src.stop(n + points.at(-1)[0] + 0.05); g.src.onended = () => g.disconnect()
  }
  // One of the recorded voices, placed left or right and muffled with distance.
  voice(kind, gain, side = 0, d = 0, rate = 1) {
    if (this.off || !this.clips.voices) return
    const list = VOICES[kind]; let i = Math.floor(Math.random() * list.length); if (i === this.last[kind]) i = (i + 1) % list.length; this.last[kind] = i
    this.slice(this.clips.voices, list[i], { gain: (gain * 0.75) / (1 + d * 0.16), rate: rate * (0.88 + Math.random() * 0.16), side, wet: 0.6 + d * 0.16, cut: 900 + 9000 / (1 + d * 0.35) })
  }
  groan(d, side) { const n = performance.now(); if (n - (this.gAt || 0) < 1800) return; this.gAt = n; this.voice('groan', 0.75, side, d) }
  hiss(d, side) { const n = performance.now(); if (n - (this.hAt || 0) < 700) return; this.hAt = n; this.voice('hiss', 0.6, side, d) }

  // --- Hands
  click() { this.play('click', { gain: 2.2, wet: 0.3 }) }
  torch() { this.play('torch', { gain: 1.3, wet: 0.5 }) }
  flash() { this.torch() }
  // Something fits. The further along, the brighter the click.
  good(n = 0) { this.play('latch', { gain: 0.95, rate: 0.92 + Math.min(n, 5) * 0.05 }) }
  ratchet(k = 0) { this.play('ratchet', { gain: 0.6, rate: 0.9 + k * 0.3 }) }
  paper() { this.play('paper', { gain: 0.95, wet: 0.3 }) }
  medal() { this.play('medal', { gain: 0.75 }) }
  // Something is knocked over in the dark, and something hears it.
  wrong() { this.play('sheet', { gain: 0.6, rate: 0.8 }); this.voice('groan', 0.9, Math.random() - 0.5, 4) }
  // The breaker is thrown and the generator picks up.
  power() { this.play('breaker', { gain: 1.3, rate: 0.85 }); this.play('bang', { gain: 0.55, rate: 0.7 }); this.run('generator', [[0.12, 0, 0.45], [0.9, 0.55, 0.85], [1.5, 0.5, 1], [3.4, 0, 1]]) }
  cut() { this.play('spark', { gain: 1.2 }); this.play('breaker', { gain: 0.9, rate: 0.7, wait: 0.1 }); this.run('generator', [[0.03, 0.4, 1], [1.5, 0, 0.35]]) }
  // The transmitter: one key for a letter, a run of them for a message.
  morse(text) { let t = 0; for (const c of text.slice(0, 22)) { this.play('key', { gain: 0.55, wait: t, len: 0.25, wet: 0.5 }); t += c === ' ' ? 0.17 : 0.065 + Math.random() * 0.05 } }

  // --- Weight
  thud(k = 1) { if (k < 0.5) return this.play('bump', { gain: 0.6 + k, rate: 0.95 }); this.play('bang', { gain: 0.75 * k, rate: 0.72 }); this.play('boom', { gain: 0.9 * k, rate: 0.75 }) }
  crash(k) { this.play('scrap', { gain: Math.min(0.8, 0.2 + k * 0.1), rate: 0.85, wait: 0.03 }); if (k > 3) this.play('boom', { gain: 0.7, rate: 0.6 }) }
  hurt() { this.play('bump', { gain: 1, rate: 0.8 }); this.voice('hiss', 0.7, 0, 1) }
  step(run, k = 1, side = 0) { const g = (run ? 0.75 : 0.5) * k; this.play('stone', { gain: g, rate: run ? 1 : 0.92, side }); if (this.room === ROOMS.street) this.play('grit', { gain: g * 0.55, side, wait: 0.02 }) }
  // Walking on to another place.
  whoosh() { for (let i = 0; i < 3; i++) this.play('stone', { gain: 0.55 - i * 0.12, wait: i * 0.3, side: i % 2 ? 0.15 : -0.15 }) }
  beat(k) { this.play('beat', { gain: 0.9 * k, wet: 0 }) }
  // The torch comes on and something is right there.
  sting() { this.play('bang', { gain: 1.1, rate: 0.55 }); this.play('boom', { gain: 1.3, rate: 0.5 }); this.play('sheet', { gain: 0.6, rate: 0.6 }); this.voice('hiss', 1.7, 0.1, 0, 0.8); this.voice('groan', 1.3, -0.1, 0, 1.15); this.beat(1); this.play('beat', { gain: 0.8, wet: 0, wait: 0.75 }) }

  // A roller shutter coming down: the motor, and the slats running off the drum.
  shutter(t) { this.run('motor', [[0.15, 0.45, 0.8], [t - 1.6, 0.5, 0.95], [t - 1.3, 0.55, 0.55], [t, 0, 0.4]]); for (let i = 0; i < (t - 1.5) / 0.09; i++) this.play('ratchet', { gain: 0.3 + Math.random() * 0.15, wait: 0.1 + i * 0.09, rate: 0.75 + Math.random() * 0.15 }) }

  // --- The lift. shut: seconds until the doors meet.
  doors(shut) { if (shut) this.play('shut', { gain: 0.8, rate: SHUT_HIT / shut }); else { this.play('lock', { gain: 0.8, rate: 0.8 }); this.play('slide', { gain: 1, rate: 1.15 }) } }
  ride(t) { this.run('motor', [[0.7, 0.5, 0.75], [1.3, 0.6, 1], [t - 0.9, 0.6, 1], [t, 0, 0.55]]); this.run('hum', [[1, 0.8, 0.8], [t - 0.8, 0.8, 1], [t, 0, 0.6]]) }
  floor() { this.play('sheet', { gain: 0.24, rate: 0.7, far: 0.45 }) }

  // --- Radio: the button, a breath of static, then static under the words.
  key(open) { this.play('latch', { gain: 0.9, rate: 1.15, wet: 0.2 }); this.run('static', open ? [[0.03, 1.1, 1], [0.2, 0.9, 1], [0.3, 0, 1]] : [[0.03, 0.8, 1], [0.12, 0, 1]]) }
  radio(level) { this.air = level; if (this.ctx) this.to(this.loops.static, level * 0.26, 0.12) }
  mumble() { const g = this.loops.static; if (!g || this.off) return; const n = this.ctx.currentTime, base = (this.air || 0) * 0.26; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(base * (1.5 + Math.random()), n, 0.012); g.gain.setTargetAtTime(base, n + 0.06, 0.05) }

  // The page: each place has its own air; the drone follows the darkness, the heart follows how close they are.
  page(dt, night, threat, place = 'street') {
    if (this.off) return
    const R = (this.room = ROOMS[place]), { hum, air, fire, engine, surf } = this.loops, slow = place === 'lift' ? 0.3 : 1, w = this.ctx.currentTime, gust = 1 + 0.3 * Math.sin(w * 0.37) + 0.2 * Math.sin(w * 0.83 + 1)
    this.to(this.beds.wind, (0.14 + night * 0.12) * R.wind * gust, slow); this.to(this.beds.dread, (Math.max(0, night - 0.35) * 0.13 + 0.02) * R.dread + threat * 0.1, 1.5)
    this.to(hum, R.hum || 0, slow); this.to(air, R.air || 0, slow); this.to(fire, R.fire || 0, slow); this.to(this.echo, R.echo, 0.3); this.to(engine, 0, 0.3); this.to(surf, 0, 0.5)
    if (threat > 0.3 && (this.pulse = (this.pulse || 0) - dt) <= 0) { this.pulse = 1.15 - threat * 0.45; this.beat((threat - 0.25) * 0.9) }
    // Now and then, something a few streets away.
    if (R.far.length && (this.next -= dt) <= 0) { this.next = 11 + Math.random() * 14; const k = R.far[Math.floor(Math.random() * R.far.length)], side = Math.random() * 1.6 - 0.8; if (k === 'groan') this.voice('groan', 0.5, side, 14); else this.play(k, { gain: k === 'thunder' ? 0.55 : 0.32, far: k === 'thunder' ? 0.3 : 0.72, side, rate: 0.85 }) }
  }
  frame(car, seaX) {
    if (!this.ctx) return
    this.room = ROOMS.street; const s = car ? Math.abs(car.speed) : 0, gear = Math.min(4, Math.floor(s / 6.5)), rev = car ? 0.25 + ((s - gear * 6.5) / 6.5) * 0.6 + Math.abs(car.input.gas) * 0.15 : 0, e = this.loops.engine
    if (e) { e.src.playbackRate.setTargetAtTime(0.6 + rev * 0.95 + gear * 0.07, this.ctx.currentTime, 0.08); this.to(e, car ? 0.45 + rev * 0.35 : 0, 0.12) }
    this.to(this.skid, car && s > 3 ? Math.min(0.22, Math.max(0, car.slip - 2) * 0.06 + (car.input.hand ? 0.08 : 0)) : 0, 0.05)
    this.to(this.loops.surf, Math.max(0, 1 - Math.abs(86 - seaX) / 60) * 0.5, 0.4); this.to(this.beds.wind, 0.24, 1); this.to(this.beds.dread, 0.05, 1); this.to(this.loops.fire, 0.05, 1); for (const k of ['hum', 'air']) this.to(this.loops[k], 0, 0.5); this.to(this.echo, ROOMS.street.echo, 0.3)
  }
  quiet() { if (this.ctx) for (const g of [this.loops.engine, this.skid]) this.to(g, 0, 0.05) }
}
