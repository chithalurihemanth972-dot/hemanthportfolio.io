import * as THREE from 'three'
import { Assembly } from '../lab/parts.js'
import { weather } from './materials.js'

// Whole buildings from the Downtown City MegaKit by Quaternius (CC0), dirtied to match the street: power cut, windows dark,
// here and there a fire still burning behind the glass.
const GRIMY = { MI_RedBrick: '#c9aa9a', MI_RedBrick_Pale: '#d3bca8', MI_Trim: '#cabda8', MI_Trim_Dark: '#8a857c', MI_Trim_Green: '#8d957f', MI_Trim_MetalConcrete: '#b8b0a2', MI_Concrete: '#b8ad9c', MI_Asphalt: '#5a554e' }
const KINDS = [['Building_Medium_2_001', 0.88, -0.55], ['Building_Small_1', 1, 0]]
export function downtown(kit, list, grime) {
  const mats = {}
  for (const [name, m] of Object.entries(kit.mats)) {
    if (name.startsWith('MI_Interior')) continue // never seen: the windows have painted rooms behind them
    if (name === 'MI_Glass') mats[name] = new THREE.MeshStandardMaterial({ color: '#0d0f10', roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.62, envMapIntensity: 0.7, depthWrite: false })
    else if (name.startsWith('MI_FakeInterior')) mats[name] = new THREE.MeshBasicMaterial({ map: m.map, color: name.endsWith('_2') ? '#b45a1e' : '#1a1715' })
    else mats[name] = weather(new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, color: GRIMY[name] || '#6f685e', roughness: 1, envMapIntensity: 0.8 }), grime, { amount: 1.2 })
  }
  // All of them as one shape per material, left and right side of the street apart, so a whole skyline is a handful of things to draw.
  const group = new THREE.Group(), side = {}, spot = new THREE.Vector3(), local = new THREE.Matrix4()
  for (const { m, kind } of list) {
    const [name, s, z] = KINDS[kind], a = (side[Math.sign(spot.setFromMatrixPosition(m).x)] ||= new Assembly(kit.parts))
    local.makeTranslation(name.includes('Small') ? 1 : 0, 0, z).scale(spot.setScalar(s)).premultiply(m); const flip = local.determinant() < 0
    for (const part of kit.parts[name]) (a.bins[part.mat] ||= []).push([part, local.clone(), flip])
  }
  for (const a of Object.values(side)) { const g = a.build(mats); for (const o of g.children) o.receiveShadow = !/Glass|Fake/.test(o.name); group.add(g) }
  // One plain box throws the shadow of each building.
  const block = new THREE.InstancedMesh(new THREE.BoxGeometry(12.6, 17, 9.4).translate(0, 8.5, -5.2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), list.length); block.castShadow = true
  list.forEach(({ m }, i) => block.setMatrixAt(i, m)); group.add(block); group.updateMatrixWorld(true)
  return group
}
