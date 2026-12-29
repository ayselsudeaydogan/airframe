import { PinchTracker, type Landmark, type TrackingSample } from './gestures'
type Detector = import('@mediapipe/tasks-vision').HandLandmarker
export type CameraState = 'off' | 'starting' | 'on' | 'error'
export function cameraError(error: unknown): string {
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return 'Camera permission was denied. Enable it in your browser settings or draw with a pointer.'
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'No camera was found. Pointer drawing is available.'
  if (name === 'NotReadableError') return 'The camera is in use or unavailable.'
  return 'Camera could not start. Check browser support and try again.'
}
export class Camera {
  private video = document.createElement('video')
  private stream: MediaStream | null = null
  private detector: Detector | null = null
  private frame = 0
  private last = 0
  private generation = 0
  private tracker = new PinchTracker()
  sensitivity = 0.45
  offset = { x: 0, y: 0 }
  latest: { x: number; y: number } | null = null
  constructor(
    private status: (state: CameraState, message: string) => void,
    private sample: (sample: TrackingSample | null, landmarks: Landmark[][]) => void
  ) {
    this.video.playsInline = true; this.video.muted = true
    document.addEventListener('visibilitychange', this.visibility)
  }
  get streamValue() { return this.stream }
  private visibility = () => {
    cancelAnimationFrame(this.frame); this.frame = 0
    this.tracker.reset(); this.latest = null; this.sample(null, [])
    if (!document.hidden && this.detector) this.frame = requestAnimationFrame(this.tick)
  }
  async start() {
    this.stop()
    const generation = ++this.generation
    this.status('starting', 'Starting local tracking')
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera unavailable')
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false })
      if (generation !== this.generation) { stream.getTracks().forEach(t => t.stop()); return }
      this.stream = stream; this.video.srcObject = stream
      await this.video.play()
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
      const base = import.meta.env.BASE_URL
      const files = await FilesetResolver.forVisionTasks(base + 'wasm')
      const detector = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: base + 'models/hand_landmarker.task', delegate: 'CPU' },
        runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55, minTrackingConfidence: 0.55
      })
      if (generation !== this.generation) { detector.close(); return }
      this.detector = detector; this.last = 0; this.status('on', 'Camera on')
      if (!document.hidden) this.frame = requestAnimationFrame(this.tick)
    } catch (error) {
      if (generation !== this.generation) return
      this.stop(); this.status('error', cameraError(error))
    }
  }
  private tick = (now: number) => {
    this.frame = 0
    if (!this.detector || document.hidden) return
    if (now - this.last >= 50 && this.video.readyState >= 2) {
      this.last = now
      try {
        const result = this.detector.detectForVideo(this.video, now)
        const hands = result.landmarks.map((p, i) => ({
          p, label: result.handedness[i]?.[0]?.categoryName ?? String(i),
          confidence: result.handedness[i]?.[0]?.score ?? 0
        })).sort((a, b) => b.label.localeCompare(a.label))
        const primary = hands[0]
        this.latest = primary && primary.confidence >= 0.55 ? { x: 1 - primary.p[8].x, y: primary.p[8].y } : null
        const sample = this.tracker.update(primary?.p ?? null, primary?.confidence ?? 0, this.sensitivity, primary?.label ?? '', this.offset)
        if (sample && hands[1]?.confidence >= 0.55) {
          const p = hands[1].p
          sample.size = Math.max(4, Math.min(100, Math.hypot(p[4].x - p[8].x, p[4].y - p[8].y) * 350))
        }
        this.sample(sample, hands.map(h => h.p))
      } catch {
        this.stop(); this.status('error', 'Tracking stopped. Try enabling the camera again.'); return
      }
    }
    this.frame = requestAnimationFrame(this.tick)
  }
  calibrate() {
    if (!this.latest) return false
    this.offset = { x: Math.max(-0.2, Math.min(0.2, 0.5 - this.latest.x)), y: Math.max(-0.2, Math.min(0.2, 0.5 - this.latest.y)) }
    this.tracker.reset()
    return true
  }
  stop() {
    ++this.generation
    cancelAnimationFrame(this.frame); this.frame = 0
    this.detector?.close(); this.detector = null
    this.stream?.getTracks().forEach(t => t.stop()); this.stream = null
    this.video.pause(); this.video.srcObject = null
    this.tracker.reset(); this.latest = null; this.sample(null, []); this.status('off', 'Camera off')
  }
  dispose() { this.stop(); document.removeEventListener('visibilitychange', this.visibility) }
}
