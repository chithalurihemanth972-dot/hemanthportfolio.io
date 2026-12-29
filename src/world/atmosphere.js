import * as THREE from 'three'

// A burning dusk: low sun behind the tower, smoke and ash overhead. Fog and sky share these values so the horizon has no edge.
export const SUN = new THREE.Vector3(0.46, 0.3, -1).normalize()
export const HAZE = [0.6, 0.47, 0.39]
export const SUN_HAZE = [1.0, 0.5, 0.2]
export const FOG_DENSITY = 0.0068
// Nightfall, 0 to 1. The page sets it from the scroll position; walking the city keeps it at sunset.
const DAY = new THREE.Color(1, 1, 1), NIGHT = new THREE.Color(0.31, 0.26, 0.23)
// dark, 0 to 1, takes away what is left: only the torch shows anything. Used by the opening.
export const mood = { indoor: false, night: 0, dark: 0, tint: new THREE.Color(1, 1, 1), set(n, dark = 0, tone = NIGHT) { this.night = n; this.dark = dark; this.tint.lerpColors(DAY, tone, n).multiplyScalar(1 - dark * 0.94) } }
const v = (a) => `vec3(${a.map((n) => n.toFixed(4)).join(',')})`
const S = SUN.toArray()

// Distance fog that warms toward the sun and thins with height. Replaces the built-in chunks for every material.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogOff;\n#endif'
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogOff = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif'
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor;\n uniform float fogDensity;\n varying vec3 vFogOff;\n#endif'
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  float fogD = length(vFogOff);
  float fogF = 1.0 - exp(-fogDensity * fogDensity * fogD * fogD);
  fogF *= mix(1.0, 0.72, smoothstep(4.0, 45.0, cameraPosition.y + vFogOff.y));
  float fogS = pow(max(dot(vFogOff / max(fogD, 0.001), ${v(S)}), 0.0), 7.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(${v(HAZE)}, ${v(SUN_HAZE)}, fogS * 0.85) * fogColor, fogF);
#endif`

export function makeSky(tint = DAY) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { uTint: { value: tint } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vD; uniform vec3 uTint;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a*n(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vD);
        float up = max(d.y, 0.0), s = max(dot(d, ${v(S)}), 0.0);
        vec3 haze = mix(${v(HAZE)}, ${v(SUN_HAZE)}, pow(s, 7.0) * 0.85);
        vec3 top = mix(vec3(0.42, 0.34, 0.31), vec3(0.13, 0.14, 0.16), smoothstep(0.05, 0.75, up));
        vec2 q = d.xz / (up + 0.16);
        float c = fbm(q * 0.8 + fbm(q * 1.7) * 0.9);
        vec3 cloud = mix(top, mix(vec3(0.95, 0.46, 0.2), vec3(0.3, 0.27, 0.26), smoothstep(0.1, 0.8, up)), smoothstep(0.46, 0.8, c) * 0.85);
        cloud += ${v(SUN_HAZE)} * pow(s, 5.0) * smoothstep(0.35, 0.8, c) * 0.4;
        vec3 col = mix(haze, cloud, smoothstep(0.02, 0.4, up));
        col += vec3(1.0, 0.5, 0.3) * pow(s, 60.0) * 0.3;
        col = mix(col, vec3(1.0, 0.93, 0.74), smoothstep(0.9986, 0.9991, s));
        gl_FragColor = vec4(col * uTint + (h(gl_FragCoord.xy) - 0.5) / 200.0, 1.0);
      }`,
  })
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), mat)
  m.renderOrder = -1; m.frustumCulled = false
  return m
}

// The same sky drawn once into a cube texture, so software rendering does not recompute the clouds for every pixel.
export function paintedSky(gl) {
  const rt = new THREE.WebGLCubeRenderTarget(384), s = new THREE.Scene()
  s.add(makeSky()); new THREE.CubeCamera(1, 500, rt).update(gl, s)
  const m = new THREE.Mesh(new THREE.BoxGeometry(400, 400, 400), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { sky: { value: rt.texture }, uTint: { value: mood.tint } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: 'varying vec3 vD; uniform samplerCube sky; uniform vec3 uTint; void main(){ gl_FragColor = vec4(textureCube(sky, vD).rgb * uTint, 1.0); }',
  }))
  m.renderOrder = 5; m.frustumCulled = false // last, so hidden sky costs nothing
  return m
}
