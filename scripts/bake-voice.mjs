// Records the lines in src/data/voice.js with your own ElevenLabs voice.
//   node scripts/bake-voice.mjs          shows what would be recorded and how many characters it costs. Spends nothing.
//   node scripts/bake-voice.mjs --go     records what is new or changed.
//   node scripts/bake-voice.mjs --go clinexus tour-1     records these again.
// The key is read from .env.local (never put it in the code, in a chat, or in a name that starts with VITE_):
//   ELEVENLABS_API_KEY=...
//   ELEVENLABS_VOICE_ID=...   may be left out if you have exactly one voice of your own
import crypto from 'node:crypto'
import fs from 'node:fs'
import { LINES } from '../src/data/voice.js'
import { VOICED } from '../src/data/voiced.js'

const env = { ...process.env }, file = new URL('../.env.local', import.meta.url)
if (fs.existsSync(file)) for (const l of fs.readFileSync(file, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*(ELEVENLABS_\w+)\s*=\s*(.*?)\s*$/); if (m) env[m[1]] ??= m[2].replace(/^["']|["']$/g, '') }
const API = env.ELEVENLABS_URL || 'https://api.elevenlabs.io', MODEL = 'eleven_multilingual_v2', STYLE = { stability: 0.45, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true }
const args = process.argv.slice(2), go = args.includes('--go'), asked = args.filter((a) => !a.startsWith('-')), wrong = asked.filter((n) => !LINES[n])
if (wrong.length) throw new Error(`No such line: ${wrong.join(', ')}. There are: ${Object.keys(LINES).join(', ')}`)
const spoken = (n) => LINES[n].read || LINES[n].text, voice = env.ELEVENLABS_VOICE_ID, out = new URL('../public/voice/', import.meta.url), at = (n) => new URL(`${n}.mp3`, out)
const print = (n, id) => crypto.createHash('sha256').update([id, MODEL, JSON.stringify(STYLE), spoken(n)].join('|')).digest('hex').slice(0, 12)

const call = async (path, body) => {
  const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
  if (!r.ok) throw new Error(`ElevenLabs said ${r.status}: ${(await r.text()).slice(0, 300)}`)
  return r
}
async function mine() {
  if (voice) return voice
  const own = (await (await call('/v1/voices')).json()).voices.filter((v) => v.category === 'cloned' || v.category === 'professional')
  if (own.length === 1) { console.log(`Using your voice "${own[0].name}"`); return own[0].voice_id }
  throw new Error(own.length ? `You have several voices. Put one in .env.local as ELEVENLABS_VOICE_ID:\n${own.map((v) => `  ${v.voice_id}  ${v.name}`).join('\n')}` : 'No voice of your own in this account yet. Clone it on elevenlabs.io first.')
}
const id = env.ELEVENLABS_API_KEY ? await mine() : null
const todo = Object.keys(LINES).filter((n) => (asked.length ? asked.includes(n) : !fs.existsSync(at(n)) || (id && VOICED[n]?.[1] !== print(n, id))))
console.log(`${todo.length} of ${Object.keys(LINES).length} lines to record, ${todo.reduce((s, n) => s + spoken(n).length, 0)} characters: ${todo.join(', ') || 'nothing'}`)
if (!id) { console.log('No key found. Put ELEVENLABS_API_KEY in .env.local.'); process.exitCode = go ? 1 : 0 }
else if (!go) console.log('Add --go to record them.')
else {
  fs.mkdirSync(out, { recursive: true }); const done = Object.fromEntries(Object.entries(VOICED).filter(([n]) => LINES[n]))
  const save = () => fs.writeFileSync(new URL('../src/data/voiced.js', import.meta.url), `// Written by scripts/bake-voice.mjs: the lines that have been recorded, their length in seconds, and what was recorded.\nexport const VOICED = ${JSON.stringify(Object.fromEntries(Object.keys(LINES).filter((n) => done[n]).map((n) => [n, done[n]])), null, 2)}\n`)
  for (const n of todo) {
    const mp3 = Buffer.from(await (await call(`/v1/text-to-speech/${encodeURIComponent(id)}?output_format=mp3_44100_64`, { text: spoken(n), model_id: MODEL, voice_settings: STYLE })).arrayBuffer())
    if (mp3.length < 4000) throw new Error(`${n}: the recording is empty`)
    fs.writeFileSync(at(n), mp3); done[n] = [Math.round((mp3.length * 8) / 640) / 100, print(n, id)]; save(); console.log(n, done[n][0], 's') // 64 kbit a second
  }
}
