// Big files are stored already squeezed (gzip inside the file), so they are small on any host, whatever it compresses itself.
const got = new Map()
const start = async (url) => {
  const r = await fetch(url); if (!r.ok) throw new Error(`Missing file ${url}`)
  const buf = await r.arrayBuffer(), head = new Uint8Array(buf, 0, 2)
  return head[0] === 0x1f && head[1] === 0x8b ? new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : buf
}
// early() starts a download before the code that needs it has arrived; take() hands it over once.
export const early = (urls) => { for (const u of urls) if (!got.has(u)) { const p = start(u); p.catch(() => {}); got.set(u, p) } }
export const take = (url) => { const p = got.get(url) || start(url); got.delete(url); return p }
