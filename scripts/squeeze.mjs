// Shared by the bake scripts: pictures as AVIF, big files with gzip inside. src/world/files.js opens them.
import zlib from 'node:zlib'
import sharp from 'sharp'
export const gz = (buf) => zlib.gzipSync(buf, { level: 9 })
export const avif = (input, w, quality) => sharp(input).resize(w, null, { withoutEnlargement: true }).avif({ quality, effort: 5, chromaSubsampling: '4:4:4' }).toBuffer()
