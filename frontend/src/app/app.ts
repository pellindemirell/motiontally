import { DecimalPipe } from '@angular/common';
import { Component, ElementRef, OnDestroy, signal, viewChild } from '@angular/core';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { EXERCISES, jointAngle, pickLimb, RepCounter } from './rep-counter';

type State = 'idle' | 'loading' | 'running' | 'error' | 'summary';

interface Summary {
  reps: number;
  seconds: number;
  minAngle: number | null;
  maxAngle: number | null;
  fps: number;
  p95Ms: number;
}

const MIN_VISIBILITY = 0.5;

/** p95 of per-frame inference times; exported for tests. */
export function percentile95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
}

export function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Kamera izni verilmedi. Tarayıcı ayarlarından bu site için kamerayı açıp tekrar deneyin.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Kullanılabilir bir kamera bulunamadı.';
  if (name === 'NotReadableError') return 'Kamera başka bir uygulama tarafından kullanılıyor olabilir.';
  return `Başlatılamadı: ${err instanceof Error ? err.message : String(err)}`;
}

@Component({
  selector: 'app-root',
  imports: [DecimalPipe],
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnDestroy {
  protected readonly state = signal<State>('idle');
  protected readonly error = signal('');
  protected readonly reps = signal(0);
  protected readonly angle = signal<number | null>(null);
  protected readonly waiting = signal(false);
  protected readonly summary = signal<Summary | null>(null);

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  private landmarker: PoseLandmarker | null = null;
  private stream: MediaStream | null = null;
  private frameId = 0;
  private lastVideoTime = -1;
  private startedAt = 0;
  private inferenceMs: number[] = [];
  private readonly counter = new RepCounter(EXERCISES.curl.thresholds);

  async start(): Promise<void> {
    this.state.set('loading');
    try {
      this.landmarker ??= await this.createLandmarker();
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      const video = this.video().nativeElement;
      video.srcObject = this.stream;
      await video.play();
    } catch (err) {
      this.releaseCamera();
      this.error.set(cameraErrorMessage(err));
      this.state.set('error');
      return;
    }
    this.counter.reset();
    this.reps.set(0);
    this.angle.set(null);
    this.inferenceMs = [];
    this.lastVideoTime = -1;
    this.startedAt = performance.now();
    this.state.set('running');
    this.frameId = requestAnimationFrame(() => this.loop());
  }

  finish(): void {
    const seconds = (performance.now() - this.startedAt) / 1000;
    this.releaseCamera();
    this.summary.set({
      reps: this.counter.reps,
      seconds,
      minAngle: this.counter.minAngle,
      maxAngle: this.counter.maxAngle,
      fps: this.inferenceMs.length / (seconds || 1),
      p95Ms: percentile95(this.inferenceMs),
    });
    this.state.set('summary');
  }

  ngOnDestroy(): void {
    this.releaseCamera();
    this.landmarker?.close();
  }

  private async createLandmarker(): Promise<PoseLandmarker> {
    // Loaded on demand so the first page load stays small.
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const fileset = await FilesetResolver.forVisionTasks(new URL('wasm', document.baseURI).href);
    const options = (delegate: 'GPU' | 'CPU') => ({
      baseOptions: { modelAssetPath: new URL('models/pose_landmarker_lite.task', document.baseURI).href, delegate },
      runningMode: 'VIDEO' as const,
      numPoses: 1,
    });
    try {
      return await PoseLandmarker.createFromOptions(fileset, options('GPU'));
    } catch {
      return PoseLandmarker.createFromOptions(fileset, options('CPU'));
    }
  }

  private loop(): void {
    const video = this.video().nativeElement;
    if (!this.landmarker || !this.stream) return;
    if (video.readyState >= 2 && video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = video.currentTime;
      const t0 = performance.now();
      const result = this.landmarker.detectForVideo(video, t0);
      this.inferenceMs.push(performance.now() - t0);
      this.onFrame(video, result.landmarks[0]);
    }
    this.frameId = requestAnimationFrame(() => this.loop());
  }

  private onFrame(video: HTMLVideoElement, landmarks: { x: number; y: number; visibility?: number }[] | undefined): void {
    const w = video.videoWidth, h = video.videoHeight;
    const arm = pickLimb(landmarks, EXERCISES.curl.joints, MIN_VISIBILITY);
    // Angles need pixel space: normalized x and y have different scales on non-square video.
    const px = (pt: { x: number; y: number }) => ({ x: pt.x * w, y: pt.y * h });
    const angle = arm ? jointAngle(px(arm.points[0]), px(arm.points[1]), px(arm.points[2])) : null;

    this.counter.update(angle);
    this.reps.set(this.counter.reps);
    this.angle.set(angle);
    this.waiting.set(this.counter.waiting);

    const canvas = this.canvas().nativeElement;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx || !landmarks) return;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
      ctx.beginPath();
      ctx.moveTo(landmarks[a].x * w, landmarks[a].y * h);
      ctx.lineTo(landmarks[b].x * w, landmarks[b].y * h);
      ctx.stroke();
    }
    if (arm) {
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (const pt of arm.points) ctx.lineTo(pt.x * w, pt.y * h);
      ctx.stroke();
    }
  }

  private releaseCamera(): void {
    cancelAnimationFrame(this.frameId);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    const video = this.video().nativeElement;
    video.pause();
    video.srcObject = null;
  }
}
