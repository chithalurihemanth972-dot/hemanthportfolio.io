import * as THREE from 'three'
import { SUN } from '../atmosphere.js'
import { FRAMES } from '../places.js'

// Stains, streaks and moss are sampled in world space, so tiling textures never look repeated.
export function weather(mat, grime, { road = false, amount = 1, low = road } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGrime = { value: grime }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wpw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpw = instanceMatrix * wpw;
        #endif
        vWp = (modelMatrix * wpw).xyz;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nuniform sampler2D uGrime;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gStreak = texture2D(uGrime, vec2((vWp.x + vWp.z) * 0.13, vWp.y * 0.022)).r;
        float gBlot = texture2D(uGrime, vWp.xz * 0.037 + vWp.y * 0.05).g;
        float gDirt = smoothstep(0.2, 0.72, gStreak * 0.6 + gBlot * 0.4);
        diffuseColor.rgb *= mix(1.0, mix(0.62, 1.1, gDirt), ${amount.toFixed(2)});
        diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.0, 1.4, vWp.y + ${low ? '2.0' : '0.0'}));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.86, 0.5), smoothstep(0.6, 0.85, gBlot) * ${(0.4 * amount).toFixed(2)});
        ${road ? 'float wet = smoothstep(0.64, 0.74, texture2D(uGrime, vWp.xz * 0.045).r); diffuseColor.rgb *= 1.0 - wet * 0.5;' : ''}`)
    if (road) {
      s.fragmentShader = s.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.07, wet);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, wet * 0.95));')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 1.0 - wet * 0.62; reflectedLight.directSpecular *= 1.0 - wet * 0.75;')
    }
  }
  mat.customProgramCacheKey = () => `weather-${road}-${amount}-${low}-${mat.type}`
  return mat
}

export function makeMaterials(tex, grime, lite) {
  const std = ({ roughness = 1, metalness = 0, envMapIntensity = 1, ...o }, w) => lite ? new THREE.MeshBasicMaterial({ vertexColors: true, ...o }) : weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, envMapIntensity, ...o }), grime, w)
  return {
    concrete: std({ ...tex.concrete }),
    plaster: std({ ...tex.plaster }),
    brick: std({ ...tex.brick }),
    asphalt: std({ ...tex.asphalt }, { road: true, amount: 0.6 }),
    dirt: std({ ...tex.dirt }, { amount: 0.6 }),
    sand: std({ ...tex.dirt, map: null }, { amount: 0.25, low: true }),
    metal: std({ ...tex.metal, metalness: 0.35 }, { amount: 0.7 }),
    wood: std({ ...tex.wood }, { amount: 0.7 }),
    rubber: std({ color: '#ffffff', roughness: 0.95 }, { amount: 0.5 }),
    fabric: std({ ...tex.dirt, map: null, roughness: 1 }, { amount: 0.8 }),
    dark: std({ roughness: 1 }, { amount: 0.4 }),
    glass: std({ roughness: 0.16, metalness: 0.1, envMapIntensity: 0.9 }, { amount: 0.8 }),
  }
}

// Without a GPU, lighting every pixel is the main cost. The city never moves, so its light is
// worked out once per vertex and stored in the vertex colours.
export function bakeLight(group) {
  const rooms = ['about', 'projects', 'skills'].map((id) => FRAMES[id].pos), S = SUN
  group.traverse((m) => {
    if (!m.isMesh) return
    const { position: p, normal: n, color } = m.geometry.attributes, out = new Float32Array(p.count * 3), k = color.itemSize
    for (let i = 0; i < p.count; i++) {
      const up = n.getY(i) * 0.5 + 0.5, sun = Math.max(0, n.getX(i) * S.x + n.getY(i) * S.y + n.getZ(i) * S.z)
      const room = rooms.some(([x, , z]) => Math.abs(p.getZ(i) - z) < 7.2 && Math.sign(p.getX(i)) === Math.sign(x) && Math.abs(p.getX(i)) > 10 && Math.abs(p.getX(i)) < 17.9 && p.getY(i) < 4.2)
      const s = room ? 0.12 : 1, lamp = room ? 0.75 : 0
      const l = [0.38 + 0.36 * up + 1.1 * sun * s + lamp, 0.35 + 0.38 * up + 0.86 * sun * s + lamp * 0.88, 0.31 + 0.4 * up + 0.64 * sun * s + lamp * 0.7]
      for (let c = 0; c < 3; c++) out[i * 3 + c] = color.array[i * k + c] * (color.normalized ? 1 / 255 : 1) * l[c]
    }
    m.geometry.setAttribute('color', new THREE.BufferAttribute(out, 3))
  })
}
