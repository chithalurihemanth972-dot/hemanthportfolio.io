import * as THREE from 'three'

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3()
// Soft contact shadows, so nobody floats when the sun is down.
export class Blobs {
  constructor(n) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.8)'); g.addColorStop(0.45, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64)
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2
    for (let i = 0; i < n; i++) this.set(i, 0, 0, 0)
  }
  set(i, x, z, size) { this.mesh.setMatrixAt(i, M.compose(P.set(x, 0.035, z), Q, S.setScalar(size))); this.mesh.instanceMatrix.needsUpdate = true }
}
