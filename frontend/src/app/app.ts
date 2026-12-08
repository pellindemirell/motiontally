import { DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  ElementRef,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { defaultLang, Lang, STRINGS, Strings } from './i18n';
import { ExerciseId, EXERCISES, jointAngle, pickLimb, Point, RepCounter } from './rep-counter';

type State = 'idle' | 'loading' | 'running' | 'error' | 'summary';
type Source = 'camera' | 'file';

export interface Summary {
  exercise: ExerciseId;
  reps: number;
  seconds: number;
  minAngle: number | null;
  maxAngle: number | null;
  fps: number;
  p95Ms: number;
}

/** Exposed on window when the page is opened with ?eval, for scripts/eval.mjs. */
export interface EvalResult extends Summary {
  angles: (number | null)[];
}

declare global {
  interface Window {
    motiontallyResult?: EvalResult;
  }
}

const MIN_VISIBILITY = 0.5;
/** Video files are sampled at a fixed rate so results do not depend on device speed. */
const FILE_FPS = 30;
const SAMPLE_VIDEO = 'samples/demo.mp4';

export class VideoLoadError extends Error {}

/** p95 of per-frame inference times. */
export function percentile95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
}

export function errorMessage(err: unknown, t: Strings['errors']): string {
  if (err instanceof VideoLoadError) return t.video;
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return t.denied;
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return t.noCamera;
  if (name === 'NotReadableError') return t.busy;
  return `${t.generic} ${err instanceof Error ? err.message : String(err)}`;
}

function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    video.addEventListener('seeked', () => resolve(), { once: true });
    video.currentTime = time;
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Component({
  selector: 'app-root',
  imports: [DecimalPipe],
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnDestroy {
  protected readonly lang = signal<Lang>(defaultLang(navigator.language));
  protected readonly t = computed(() => STRINGS[this.lang()]);
  protected readonly exercise = signal<ExerciseId>('curl');
  protected readonly exerciseIds = Object.keys(EXERCISES) as ExerciseId[];
  protected readonly speak = signal(false);
  protected readonly sampleAvailable = signal(false);

  protected readonly state = signal<State>('idle');
  protected readonly source = signal<Source>('camera');
  protected readonly error = signal('');
  protected readonly reps = signal(0);
  protected readonly angle = signal<number | null>(null);
  protected readonly waiting = signal(false);
  protected readonly summary = signal<Summary | null>(null);

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  private readonly params = new URLSearchParams(location.search);
  private landmarker: PoseLandmarker | null = null;
  private stream: MediaStream | null = null;
  private objectUrl: string | null = null;
  /** Bumped whenever a session starts or ends, so stale loops stop. */
  private session = 0;
  private frameId = 0;
  private lastVideoTime = -1;
  private lastTimestamp = 0;
  private startedAt = 0;
  private inferenceMs: number[] = [];
  private angles: (number | null)[] = [];
  private counter = new RepCounter();

  constructor() {
    effect(() => (document.documentElement.lang = this.lang()));
    // The dev server and the SPA fallback answer 200 with HTML for missing files, so check the type.
    fetch(SAMPLE_VIDEO, { method: 'HEAD' })
      .then((r) =>
        this.sampleAvailable.set(r.ok && !!r.headers.get('content-type')?.startsWith('video/')),
      )
      .catch(() => undefined);
  }

  toggleLang(): void {
    this.lang.update((l) => (l === 'tr' ? 'en' : 'tr'));
  }

  startCamera(): Promise<void> {
    return this.begin('camera', async (video) => {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      video.srcObject = this.stream;
      await video.play();
    });
  }

  onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // lets the same file be chosen again
    if (file) void this.startFile(URL.createObjectURL(file), true);
  }

  startFile(url: string, ownsUrl = false): Promise<void> {
    return this.begin('file', async (video) => {
      this.objectUrl = ownsUrl ? url : null;
      await new Promise<void>((resolve, reject) => {
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(new VideoLoadError());
        video.src = url;
      });
      // Recordings from MediaRecorder often report an infinite duration until the end is sought.
      if (!Number.isFinite(video.duration)) await seek(video, Number.MAX_SAFE_INTEGER);
      if (!Number.isFinite(video.duration)) throw new VideoLoadError();
    });
  }

  startSample(): Promise<void> {
    return this.startFile(SAMPLE_VIDEO);
  }

  finish(): void {
    if (this.state() !== 'running') return;
    const wallSeconds = (performance.now() - this.startedAt) / 1000;
    const seconds = this.source() === 'file' ? this.inferenceMs.length / FILE_FPS : wallSeconds;
    const summary: Summary = {
      exercise: this.exercise(),
      reps: this.counter.reps,
      seconds,
      minAngle: this.counter.minAngle,
      maxAngle: this.counter.maxAngle,
      fps: this.inferenceMs.length / (wallSeconds || 1),
      p95Ms: percentile95(this.inferenceMs),
    };
    this.releaseSource();
    this.summary.set(summary);
    if (this.params.has('eval')) window.motiontallyResult = { ...summary, angles: this.angles };
    this.state.set('summary');
  }

  reset(): void {
    this.state.set('idle');
  }

  ngOnDestroy(): void {
    this.releaseSource();
    this.landmarker?.close();
  }

  private async begin(
    source: Source,
    open: (video: HTMLVideoElement) => Promise<void>,
  ): Promise<void> {
    this.releaseSource();
    this.state.set('loading');
    const session = this.session;
    try {
      this.landmarker ??= await this.createLandmarker();
      await open(this.video().nativeElement);
    } catch (err) {
      this.releaseSource();
      this.error.set(errorMessage(err, this.t().errors));
      this.state.set('error');
      return;
    }
    if (session !== this.session) return;
    this.source.set(source);
    this.counter = new RepCounter(EXERCISES[this.exercise()].thresholds);
    this.reps.set(0);
    this.angle.set(null);
    this.waiting.set(false);
    this.inferenceMs = [];
    this.angles = [];
    this.lastVideoTime = -1;
    this.startedAt = performance.now();
    this.state.set('running');
    if (source === 'camera') this.frameId = requestAnimationFrame(() => this.cameraLoop());
    else void this.fileLoop(session);
  }

  private async createLandmarker(): Promise<PoseLandmarker> {
    // Loaded on demand so the first page load stays small.
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const fileset = await FilesetResolver.forVisionTasks(new URL('wasm', document.baseURI).href);
    const options = (delegate: 'GPU' | 'CPU') => ({
      baseOptions: {
        modelAssetPath: new URL('models/pose_landmarker_lite.task', document.baseURI).href,
        delegate,
      },
      runningMode: 'VIDEO' as const,
      numPoses: 1,
    });
    try {
      return await PoseLandmarker.createFromOptions(fileset, options('GPU'));
    } catch {
      return PoseLandmarker.createFromOptions(fileset, options('CPU'));
    }
  }

  private cameraLoop(): void {
    const video = this.video().nativeElement;
    if (!this.stream) return;
    if (video.readyState >= 2 && video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = video.currentTime;
      this.detect(video, performance.now());
    }
    this.frameId = requestAnimationFrame(() => this.cameraLoop());
  }

  private async fileLoop(session: number): Promise<void> {
    const video = this.video().nativeElement;
    // Timestamps come from video time, so tracking behaves the same at any processing speed.
    const base = this.lastTimestamp + 1000;
    const fast = this.params.has('fast');
    for (let i = 0; i / FILE_FPS < video.duration; i++) {
      await seek(video, i / FILE_FPS);
      if (session !== this.session) return;
      this.detect(video, base + (i * 1000) / FILE_FPS);
      // Play no faster than real time so the demo looks natural; ?fast skips this for evaluation.
      const ahead = this.startedAt + (i * 1000) / FILE_FPS - performance.now();
      if (!fast && ahead > 0) await sleep(ahead);
      if (session !== this.session) return;
    }
    this.finish();
  }

  private detect(video: HTMLVideoElement, timestamp: number): void {
    if (!this.landmarker) return;
    // MediaPipe requires strictly increasing timestamps across the landmarker's lifetime.
    this.lastTimestamp = Math.max(timestamp, this.lastTimestamp + 1);
    const t0 = performance.now();
    const result = this.landmarker.detectForVideo(video, this.lastTimestamp);
    this.inferenceMs.push(performance.now() - t0);
    this.onFrame(video, result.landmarks[0]);
  }

  private onFrame(video: HTMLVideoElement, landmarks: Point[] | undefined): void {
    const w = video.videoWidth,
      h = video.videoHeight;
    const limb = pickLimb(landmarks, EXERCISES[this.exercise()].joints, MIN_VISIBILITY);
    // Angles need pixel space: normalized x and y have different scales on non-square video.
    const px = (pt: Point) => ({ x: pt.x * w, y: pt.y * h });
    const angle = limb
      ? jointAngle(px(limb.points[0]), px(limb.points[1]), px(limb.points[2]))
      : null;

    const before = this.counter.reps;
    this.counter.update(angle);
    this.angles.push(angle);
    if (this.counter.reps > before) this.say(String(this.counter.reps));
    this.reps.set(this.counter.reps);
    this.angle.set(angle);
    this.waiting.set(this.counter.waiting);
    this.draw(w, h, landmarks, limb?.points);
  }

  private draw(
    w: number,
    h: number,
    landmarks: Point[] | undefined,
    limb: Point[] | undefined,
  ): void {
    const canvas = this.canvas().nativeElement;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx || !landmarks) return;
    const line = (points: Point[]) => {
      ctx.beginPath();
      for (const pt of points) ctx.lineTo(pt.x * w, pt.y * h);
      ctx.stroke();
    };
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    // Shoulders, torso, arms and legs.
    for (const chain of [
      [11, 12, 24, 23, 11],
      [11, 13, 15],
      [12, 14, 16],
      [23, 25, 27],
      [24, 26, 28],
    ]) {
      line(chain.map((i) => landmarks[i]));
    }
    if (limb) {
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 8;
      line(limb);
    }
  }

  private say(text: string): void {
    if (!this.speak() || !('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.lang() === 'tr' ? 'tr-TR' : 'en-US';
    speechSynthesis.cancel(); // never queue behind a stale number
    speechSynthesis.speak(utterance);
  }

  private releaseSource(): void {
    this.session++;
    cancelAnimationFrame(this.frameId);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    const video = this.video().nativeElement;
    video.pause();
    video.onloadeddata = video.onerror = null;
    video.srcObject = null;
    if (video.getAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
  }
}
