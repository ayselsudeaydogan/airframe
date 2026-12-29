import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { WIDTH, HEIGHT, type Point, type Stroke } from './brushes'

export class SpatialView {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(42, WIDTH / HEIGHT, 0.1, 100)
  private controls: OrbitControls
  private group = new THREE.Group()
  private grid = new THREE.Group()
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  private ray = new THREE.Raycaster()
  private hit = new THREE.Vector3()
  private observer: ResizeObserver
  private sheet: THREE.Mesh | null = null
  private paperColor = '#f8f2e6'
  private depth = 0
  private lastStrokes: Stroke[] = []

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.setClearColor(0xf6f0e4, 1)
    host.appendChild(this.renderer.domElement)
    this.renderer.domElement.setAttribute('aria-label', 'Spatial drawing view')
    this.camera.position.set(4, 2.8, 9.5)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 0, 0)
    this.controls.enableDamping = false
    this.controls.enabled = false
    this.controls.minDistance = 5; this.controls.maxDistance = 30
    this.controls.addEventListener('change', this.render)
    const vertices: number[] = []
    for (let x = -4; x <= 4.01; x += 0.5) vertices.push(x, -2.75, 0, x, 2.75, 0)
    for (let y = -2.75; y <= 2.76; y += 0.5) vertices.push(-4, y, 0, 4, y, 0)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    const grid = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0xb5ab98, transparent: true, opacity: 0.55 }))
    grid.renderOrder = -2
    this.grid.add(grid)
    this.scene.add(this.grid, this.group)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.resize()
  }
  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h
    this.camera.updateProjectionMatrix(); this.render()
  }
  private render = () => { this.renderer.render(this.scene, this.camera) }
  setOrbit(enabled: boolean) { this.controls.enabled = enabled }
  setDepth(z: number) { this.depth = z; this.grid.position.z = z; this.render() }
  pick(clientX: number, clientY: number): Point | null {
    const rect = this.host.getBoundingClientRect()
    const ndc = new THREE.Vector2((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2)
    this.ray.setFromCamera(ndc, this.camera); this.plane.constant = -this.depth
    if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return null
    const x = (this.hit.x / 8 + 0.5) * WIDTH, y = (0.5 - this.hit.y / 5.5) * HEIGHT
    return x >= 0 && x <= WIDTH && y >= 0 && y <= HEIGHT ? { x, y } : null
  }
  setPaperLayer(canvas: HTMLCanvasElement, color: string) {
    if (this.sheet) {
      const m = this.sheet.material as THREE.MeshBasicMaterial
      m.map?.dispose(); m.dispose(); this.sheet.geometry.dispose(); this.scene.remove(this.sheet)
    }
    this.paperColor = color
    this.renderer.setClearColor(new THREE.Color(color), 1)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false })
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(8, 5.5), material)
    this.sheet.renderOrder = -1
    this.scene.add(this.sheet); this.render()
  }
  setStrokes(strokes: Stroke[]) {
    if (strokes === this.lastStrokes) return
    this.lastStrokes = strokes
    for (const child of [...this.group.children]) {
      const mesh = child as THREE.Mesh
      mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); this.group.remove(mesh)
    }
    for (const s of strokes) {
      if (!s.spatial || s.erase || !s.points.length) continue
      const positions: number[] = []
      const r = s.size / WIDTH * 4
      for (let i = 1; i < s.points.length; i++) {
        const a = s.points[i - 1], b = s.points[i]
        const ax = (a.x / WIDTH - 0.5) * 8, ay = (0.5 - a.y / HEIGHT) * 5.5
        const bx = (b.x / WIDTH - 0.5) * 8, by = (0.5 - b.y / HEIGHT) * 5.5
        const len = Math.hypot(bx - ax, by - ay) || 1
        const dx = -(by - ay) / len * r, dy = (bx - ax) / len * r
        positions.push(ax + dx, ay + dy, s.z, ax - dx, ay - dy, s.z, bx + dx, by + dy, s.z,
          bx + dx, by + dy, s.z, ax - dx, ay - dy, s.z, bx - dx, by - dy, s.z)
      }
      if (!positions.length) continue
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      const m = new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: s.opacity, side: THREE.DoubleSide, depthWrite: false })
      this.group.add(new THREE.Mesh(g, m))
    }
    this.render()
  }
  zoom(delta: number) {
    this.camera.position.sub(this.controls.target).multiplyScalar(Math.exp(delta)).add(this.controls.target)
    this.controls.update(); this.render()
  }
  exportCanvas(width: number, transparent: boolean, color: string) {
    const height = Math.round(width * HEIGHT / WIDTH)
    const w = this.host.clientWidth, h = this.host.clientHeight
    const ratio = this.renderer.getPixelRatio()
    const out = document.createElement('canvas')
    out.width = width; out.height = height
    this.grid.visible = false
    this.renderer.setPixelRatio(1); this.renderer.setSize(width, height, false)
    this.renderer.setClearColor(new THREE.Color(color), transparent ? 0 : 1)
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix()
    this.render(); out.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0)
    this.grid.visible = true; this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false)
    this.renderer.setClearColor(new THREE.Color(this.paperColor), 1)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.render()
    return out
  }
  dispose() {
    this.observer.disconnect(); this.controls.removeEventListener('change', this.render); this.controls.dispose()
    this.setStrokes([])
    if (this.sheet) {
      const m = this.sheet.material as THREE.MeshBasicMaterial
      m.map?.dispose(); m.dispose(); this.sheet.geometry.dispose()
    }
    this.grid.traverse(o => { if (o instanceof THREE.LineSegments) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
    this.renderer.dispose(); this.renderer.domElement.remove()
  }
}
