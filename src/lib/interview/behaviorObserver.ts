import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

export type BehaviorMarker =
  | "FACE_PRESENT"
  | "FACE_MISSING"
  | "FACE_RECOVERED"
  | "MULTIPLE_FACES"
  | "HEAD_LEFT"
  | "HEAD_RIGHT"
  | "HEAD_DOWN"
  | "DETECTION_ERROR"
  | "CAMERA_CONNECTED"
  | "CAMERA_DISCONNECTED"
  | "CAMERA_PAUSED_VR_IMMERSION"
  | "MIC_CONNECTED"
  | "MIC_DISCONNECTED"
  | "VR_IMMERSION_STARTED"
  | "VR_IMMERSION_ENDED"
  | "SCREEN_SHARE_STARTED"
  | "SCREEN_SHARE_STOPPED"
  | "SCREEN_SHARE_INTERRUPTED"
  | "TAB_HIDDEN"
  | "TAB_VISIBLE"
  | "GAZE_LOST";

export type MediaPipeModelStatus = "uninitialized" | "initializing" | "ready" | "failed";

export interface ObserverStatusSnapshot {
  modelStatus: MediaPipeModelStatus;
  delegate: "GPU" | "CPU" | null;
  initError: string | null;
  isObserving: boolean;
  isPausedForVR: boolean;
  visibleFaceCount: number;
  headPose: "centered" | "left" | "right" | "down" | "unknown";
  inferenceSuccessCount: number;
  inferenceErrorCount: number;
  lastFrameAt: number | null;
}

export interface BehaviorLog {
  timestamp: number;
  marker: BehaviorMarker;
  confidence: number;
  durationMs?: number;
  details?: string;
}

const FACE_ABSENCE_THRESHOLD_MS = 2500;
const MULTI_FACE_SUSTAINED_MS = 1000;
const HEAD_POSE_SUSTAINED_MS = 1800;
const MIN_INFERENCE_INTERVAL_MS = 120; // ~8 FPS keeps CPU/battery low on mobile while preserving temporal resolution

export class BehaviorObserver {
  private faceLandmarker: FaceLandmarker | null = null;
  private isRunning = false;
  private isPausedForVR = false;
  private rafId: number | null = null;
  private activeVideoElement: HTMLVideoElement | null = null;
  private onLog?: (log: BehaviorLog) => void;
  private onStatus?: (status: ObserverStatusSnapshot) => void;

  private lastVideoTime = -1;
  private lastInferWallTime = 0;
  private lastLogByMarker: Record<string, number> = {};
  private faceMissingSince: number | null = null;
  private multiFaceSince: number | null = null;
  private headTurnSince: { dir: "left" | "right" | "down"; since: number } | null = null;

  private modelStatus: MediaPipeModelStatus = "uninitialized";
  private delegate: "GPU" | "CPU" | null = null;
  private initError: string | null = null;
  private visibleFaceCount = 0;
  private headPose: "centered" | "left" | "right" | "down" | "unknown" = "unknown";
  private inferenceSuccessCount = 0;
  private inferenceErrorCount = 0;
  private lastFrameAt: number | null = null;
  private initializePromise: Promise<{ initialized: boolean; delegate: "GPU" | "CPU" | null; error?: string }> | null = null;

  constructor(
    onLog?: (log: BehaviorLog) => void,
    onStatus?: (status: ObserverStatusSnapshot) => void
  ) {
    this.onLog = onLog;
    this.onStatus = onStatus;
  }

  public getStatus(): ObserverStatusSnapshot {
    return {
      modelStatus: this.modelStatus,
      delegate: this.delegate,
      initError: this.initError,
      isObserving: this.isRunning && !this.isPausedForVR,
      isPausedForVR: this.isPausedForVR,
      visibleFaceCount: this.visibleFaceCount,
      headPose: this.headPose,
      inferenceSuccessCount: this.inferenceSuccessCount,
      inferenceErrorCount: this.inferenceErrorCount,
      lastFrameAt: this.lastFrameAt
    };
  }

  private emitStatus() {
    this.onStatus?.(this.getStatus());
  }

  async initialize(): Promise<{ initialized: boolean; delegate: "GPU" | "CPU" | null; error?: string }> {
    if (this.modelStatus === "ready" && this.faceLandmarker) {
      return { initialized: true, delegate: this.delegate };
    }
    if (this.initializePromise) {
      return this.initializePromise;
    }

    this.modelStatus = "initializing";
    this.initError = null;
    this.emitStatus();

    this.initializePromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm"
        );
        const modelAssetPath =
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

        for (const candidateDelegate of ["GPU", "CPU"] as const) {
          try {
            this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath,
                delegate: candidateDelegate
              },
              outputFaceBlendshapes: false,
              runningMode: "VIDEO",
              numFaces: 2,
              minFaceDetectionConfidence: 0.45,
              minFacePresenceConfidence: 0.45,
              minTrackingConfidence: 0.45
            });
            this.delegate = candidateDelegate;
            this.modelStatus = "ready";
            this.initError = null;
            this.emitStatus();
            console.info(`[MediaPipe] FaceLandmarker initialized with ${candidateDelegate} delegate.`);
            return { initialized: true, delegate: candidateDelegate };
          } catch (delegateErr: any) {
            console.warn(`[MediaPipe] Delegate ${candidateDelegate} failed:`, delegateErr?.message || delegateErr);
          }
        }

        throw new Error("Both GPU and CPU FaceLandmarker delegates failed to initialize.");
      } catch (err: any) {
        const msg = err?.message || "MediaPipe FaceLandmarker initialization failed.";
        this.faceLandmarker = null;
        this.delegate = null;
        this.modelStatus = "failed";
        this.initError = msg;
        this.emitStatus();
        console.warn("[MediaPipe] FaceLandmarker unavailable:", msg);
        return { initialized: false, delegate: null, error: msg };
      } finally {
        this.initializePromise = null;
      }
    })();

    return this.initializePromise;
  }

  /**
   * Runs a single non-logging inference probe on a live preview video element
   * for the pre-interview system check. Distinguishes detection failure vs face absence.
   */
  public probeFrame(videoElement: HTMLVideoElement): {
    ok: boolean;
    faceCount: number;
    headPose: "centered" | "left" | "right" | "down" | "unknown";
    reason?: string;
  } {
    if (!this.faceLandmarker || this.modelStatus !== "ready") {
      return { ok: false, faceCount: 0, headPose: "unknown", reason: "MediaPipe model is not initialized yet." };
    }
    if (!videoElement || videoElement.readyState < 2 || videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
      return { ok: false, faceCount: 0, headPose: "unknown", reason: "Camera stream has not delivered video frames yet." };
    }

    try {
      const now = performance.now();
      const result = this.faceLandmarker.detectForVideo(videoElement, now);
      const faceCount = result.faceLandmarks ? result.faceLandmarks.length : 0;
      const headPose = faceCount >= 1 ? this.estimateHeadPose(result.faceLandmarks[0]) : "unknown";
      this.visibleFaceCount = faceCount;
      this.headPose = headPose;
      this.inferenceSuccessCount += 1;
      this.lastFrameAt = Date.now();
      this.emitStatus();
      return { ok: true, faceCount, headPose };
    } catch (err: any) {
      this.inferenceErrorCount += 1;
      this.emitStatus();
      return { ok: false, faceCount: 0, headPose: "unknown", reason: err?.message || "Frame inference error" };
    }
  }

  public setPausedForVR(paused: boolean) {
    if (this.isPausedForVR === paused) return;
    this.isPausedForVR = paused;
    this.faceMissingSince = null;
    this.multiFaceSince = null;
    this.headTurnSince = null;
    if (paused) {
      this.logImmediate(
        "CAMERA_PAUSED_VR_IMMERSION",
        1.0,
        undefined,
        "Face tracking paused during immersive VR headset session (expected headset camera occlusion)."
      );
    }
    this.emitStatus();
  }

  startObserving(videoElement: HTMLVideoElement) {
    this.activeVideoElement = videoElement;
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastVideoTime = -1;
    this.lastInferWallTime = 0;
    this.faceMissingSince = null;
    this.multiFaceSince = null;
    this.headTurnSince = null;
    this.emitStatus();
    this.observeLoop(videoElement);
  }

  stopObserving() {
    this.isRunning = false;
    this.activeVideoElement = null;
    this.faceMissingSince = null;
    this.multiFaceSince = null;
    this.headTurnSince = null;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.emitStatus();
  }

  dispose() {
    this.stopObserving();
    if (this.faceLandmarker) {
      try {
        this.faceLandmarker.close();
      } catch {}
      this.faceLandmarker = null;
    }
    this.modelStatus = "uninitialized";
    this.delegate = null;
    this.emitStatus();
  }

  private estimateHeadPose(landmarks: Array<{ x: number; y: number; z?: number }>): "centered" | "left" | "right" | "down" | "unknown" {
    if (!landmarks || landmarks.length < 455) return "unknown";
    const nose = landmarks[1];
    const leftCheek = landmarks[234];
    const rightCheek = landmarks[454];
    const forehead = landmarks[10];
    const chin = landmarks[152];
    if (!nose || !leftCheek || !rightCheek || !forehead || !chin) return "unknown";

    const faceWidth = Math.abs(rightCheek.x - leftCheek.x);
    const faceHeight = Math.abs(chin.y - forehead.y);
    if (faceWidth < 0.04 || faceHeight < 0.04) return "unknown";

    // Horizontal yaw proxy: distance from nose tip to cheeks (symmetric centered ~0.5)
    const distToLeft = Math.abs(nose.x - leftCheek.x);
    const distToRight = Math.abs(rightCheek.x - nose.x);
    const yawRatio = (distToLeft - distToRight) / faceWidth;

    if (yawRatio > 0.34) return "right";
    if (yawRatio < -0.34) return "left";

    // Vertical downward pitch proxy: normalized nose drop near chin
    const pitchRatio = (nose.y - forehead.y) / faceHeight;
    if (pitchRatio > 0.72) return "down";

    return "centered";
  }

  private observeLoop(videoElement: HTMLVideoElement) {
    if (!this.isRunning) return;
    const targetVideo = this.activeVideoElement || videoElement;

    if (!this.isPausedForVR && this.faceLandmarker && targetVideo) {
      const nowWall = Date.now();
      const canProcessVideo =
        targetVideo.readyState >= 2 &&
        targetVideo.videoWidth > 0 &&
        targetVideo.videoHeight > 0 &&
        targetVideo.currentTime !== this.lastVideoTime &&
        nowWall - this.lastInferWallTime >= MIN_INFERENCE_INTERVAL_MS;

      if (canProcessVideo) {
        this.lastVideoTime = targetVideo.currentTime;
        this.lastInferWallTime = nowWall;

        try {
          const result = this.faceLandmarker.detectForVideo(targetVideo, performance.now());
          const faceCount = result.faceLandmarks ? result.faceLandmarks.length : 0;
          this.visibleFaceCount = faceCount;
          this.inferenceSuccessCount += 1;
          this.lastFrameAt = nowWall;

          if (faceCount === 0) {
            this.headPose = "unknown";
            this.multiFaceSince = null;
            this.headTurnSince = null;

            if (this.faceMissingSince === null) {
              this.faceMissingSince = nowWall;
            } else {
              const missingDuration = nowWall - this.faceMissingSince;
              if (missingDuration >= FACE_ABSENCE_THRESHOLD_MS) {
                this.logBehavior(
                  "FACE_MISSING",
                  0.9,
                  4000,
                  missingDuration,
                  `No face detected continuously for ${Math.round(missingDuration / 1000)}s`
                );
              }
            }
          } else {
            if (this.faceMissingSince !== null) {
              const awayMs = nowWall - this.faceMissingSince;
              if (awayMs >= FACE_ABSENCE_THRESHOLD_MS) {
                this.logImmediate(
                  "FACE_RECOVERED",
                  1.0,
                  awayMs,
                  `Candidate face returned to frame after ${Math.round(awayMs / 1000)}s absence`
                );
              }
              this.faceMissingSince = null;
            }

            if (faceCount > 1) {
              if (this.multiFaceSince === null) {
                this.multiFaceSince = nowWall;
              } else if (nowWall - this.multiFaceSince >= MULTI_FACE_SUSTAINED_MS) {
                this.logBehavior(
                  "MULTIPLE_FACES",
                  0.92,
                  5000,
                  nowWall - this.multiFaceSince,
                  `Detected ${faceCount} distinct faces sustained in camera view`
                );
              }
            } else {
              this.multiFaceSince = null;
            }

            this.logBehavior("FACE_PRESENT", 0.98, 5000, undefined, "Single face detected in frame");

            const pose = this.estimateHeadPose(result.faceLandmarks[0]);
            this.headPose = pose;
            if (pose === "left" || pose === "right" || pose === "down") {
              if (!this.headTurnSince || this.headTurnSince.dir !== pose) {
                this.headTurnSince = { dir: pose, since: nowWall };
              } else {
                const sustainedMs = nowWall - this.headTurnSince.since;
                if (sustainedMs >= HEAD_POSE_SUSTAINED_MS) {
                  const marker: BehaviorMarker =
                    pose === "left" ? "HEAD_LEFT" : pose === "right" ? "HEAD_RIGHT" : "HEAD_DOWN";
                  this.logBehavior(
                    marker,
                    0.85,
                    4500,
                    sustainedMs,
                    `Sustained head orientation shift (${pose}) observed for ${Math.round(sustainedMs / 1000)}s`
                  );
                }
              }
            } else {
              this.headTurnSince = null;
            }
          }

          this.emitStatus();
        } catch (err: any) {
          this.inferenceErrorCount += 1;
          this.headPose = "unknown";
          this.logBehavior(
            "DETECTION_ERROR",
            0.0,
            8000,
            undefined,
            `Frame inference error (distinct from face absence): ${err?.message || "unknown error"}`
          );
          this.emitStatus();
        }
      }
    }

    this.rafId = requestAnimationFrame(() => this.observeLoop(targetVideo));
  }

  private logImmediate(marker: BehaviorMarker, confidence: number, durationMs?: number, details?: string) {
    this.onLog?.({
      timestamp: Date.now(),
      marker,
      confidence: Number(confidence.toFixed(2)),
      durationMs,
      details
    });
  }

  private logBehavior(
    marker: BehaviorMarker,
    confidence: number,
    minCooldownMs = 3000,
    durationMs?: number,
    details?: string
  ) {
    const now = Date.now();
    const lastLogged = this.lastLogByMarker[marker] || 0;
    if (now - lastLogged > minCooldownMs) {
      this.lastLogByMarker[marker] = now;
      this.onLog?.({
        timestamp: now,
        marker,
        confidence: Number(confidence.toFixed(2)),
        durationMs,
        details
      });
    }
  }
}
