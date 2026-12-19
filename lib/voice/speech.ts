// Thin wrapper around the browser Web Speech API (no dependencies). Only one recognition runs at a time.

// Minimal typings: SpeechRecognition is not in TypeScript's DOM lib.
interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  readonly length: number;
  readonly isFinal: boolean;
  [index: number]: RecognitionAlternative;
}
interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: RecognitionResult };
}
interface RecognitionErrorEvent {
  readonly error: string;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getCtor() !== null;
}

/** Normalised error kinds the UI shows messages for. */
export type ListenError = "not-allowed" | "no-speech" | "network" | "audio-capture" | "unsupported" | "other";

export interface ListenOptions {
  lang: string;
  interimResults?: boolean;
  maxAlternatives?: number;
  onInterim?: (text: string) => void;
}

export interface ListenOutcome {
  /** Every alternative of every final result, most confident first (falls back to last interim). */
  alternatives: string[];
  error: ListenError | null;
  aborted: boolean;
}

let active: { recognition: Recognition; finish: (outcome: ListenOutcome) => void } | null = null;
let voicesWarmed = false;
let speakSeq = 0;

function warmVoices() {
  if (voicesWarmed || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  voicesWarmed = true;
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", () => {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // Ignore browser quirks.
      }
    });
  } catch {
    // Ignore browser quirks.
  }
}

/** Stops listening gracefully so already-spoken interim text is delivered. */
export function finishListening() {
  if (!active) return;
  try {
    active.recognition.stop();
  } catch {
    stopListening();
  }
}

/** Aborts whatever is listening right now (sheet closed, route change, unmount). */
export function stopListening() {
  if (!active) return;
  const current = active;
  active = null;
  try {
    current.recognition.abort();
  } catch {
    // Already stopped.
  }
  current.finish({ alternatives: [], error: null, aborted: true });
}

/** Listens for one utterance. Starting a new one aborts the previous one. */
export function listenOnce({ lang, interimResults = true, maxAlternatives = 5, onInterim }: ListenOptions): Promise<ListenOutcome> {
  stopListening();
  stopSpeaking();
  const Ctor = getCtor();
  if (!Ctor) return Promise.resolve({ alternatives: [], error: "unsupported", aborted: false });

  return new Promise<ListenOutcome>((resolve) => {
    let settled = false;
    const finals: string[] = [];
    let lastInterim = "";
    let error: ListenError | null = null;
    const finish = (outcome: ListenOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    let recognition: Recognition;
    try {
      recognition = new Ctor();
    } catch {
      finish({ alternatives: [], error: "unsupported", aborted: false });
      return;
    }
    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = interimResults;
    recognition.maxAlternatives = maxAlternatives;

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          for (let a = 0; a < result.length; a++) {
            const t = result[a]?.transcript?.trim();
            if (t) finals.push(t);
          }
        } else {
          interim += result[0]?.transcript ?? "";
        }
      }
      const trimmedInterim = interim.trim();
      if (trimmedInterim) lastInterim = trimmedInterim;
      onInterim?.(trimmedInterim || finals[0] || "");
    };
    recognition.onerror = (event) => {
      const map: Record<string, ListenError> = {
        "not-allowed": "not-allowed",
        "service-not-allowed": "not-allowed",
        "no-speech": "no-speech",
        network: "network",
        "audio-capture": "audio-capture",
      };
      if (event.error !== "aborted") error = map[event.error] ?? "other";
    };
    recognition.onend = () => {
      if (active?.recognition === recognition) active = null;
      const alternatives = finals.length ? finals : lastInterim ? [lastInterim] : [];
      finish({ alternatives, error: alternatives.length ? null : error, aborted: false });
    };

    active = { recognition, finish };
    try {
      recognition.start();
    } catch {
      active = null;
      finish({ alternatives: [], error: "other", aborted: false });
    }
  });
}

export interface SpeakOptions {
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

/** Cancels any active speech synthesis output immediately. */
export function stopSpeaking() {
  speakSeq += 1;
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore browser quirks.
  }
}

/**
 * Speaks text aloud in the requested BCP-47 locale.
 * Always speaks even if getVoices() hasn't populated yet (Chrome loads voices asynchronously),
 * and guards against Chrome's cancel()+speak() same-tick race condition.
 */
export function speak(text: string, lang: string, options: SpeakOptions = {}) {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      options.onEnd?.();
      return;
    }
    const clean = text.replace(/[*_`#]+/g, "").replace(/\s+/g, " ").trim();
    if (!clean) {
      options.onEnd?.();
      return;
    }
    warmVoices();

    const seq = ++speakSeq;
    const synth = window.speechSynthesis;
    const prefix = lang.slice(0, 2).toLowerCase();
    const voices = synth.getVoices();
    const exactVoice = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
    const prefixVoice = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    const voice = exactVoice ?? prefixVoice;

    const utterance = new SpeechSynthesisUtterance(clean);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      // Fall back to requested BCP-47 tag instead of silently skipping playback.
      utterance.lang = lang;
    }
    utterance.rate = options.rate ?? 1;
    utterance.pitch = 1;

    let ended = false;
    const done = () => {
      if (ended) return;
      ended = true;
      options.onEnd?.();
    };
    utterance.onstart = () => {
      if (seq === speakSeq) options.onStart?.();
    };
    utterance.onend = done;
    utterance.onerror = done;

    const startNow = () => {
      if (seq !== speakSeq) return;
      try {
        if (synth.paused) synth.resume();
        options.onStart?.();
        synth.speak(utterance);
        // Safety fallback in case a browser fails to fire onend.
        const safetyMs = Math.min(18_000, Math.max(4_000, clean.length * 110));
        window.setTimeout(done, safetyMs);
      } catch {
        done();
      }
    };

    // Chrome bug workaround: cancel() immediately followed by speak() in the same tick
    // can silently drop the new utterance. Delay slightly only when actively speaking/pending.
    const needsDelay = synth.speaking || synth.pending;
    synth.cancel();
    if (needsDelay) {
      window.setTimeout(startNow, 40);
    } else {
      startNow();
    }
  } catch {
    options.onEnd?.();
  }
}

// ---------- MediaRecorder fallback (for Brave/Firefox/proxies where Web Speech API returns "network") ----------

export function isAudioRecordingSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined"
  );
}

export interface AudioRecordingResult {
  blob: Blob;
  mimeType: string;
}

export interface ActiveRecorder {
  stop: () => Promise<AudioRecordingResult | null>;
  cancel: () => void;
}

function pickAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return "";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

/**
 * Starts capturing microphone audio via MediaRecorder with live volume metering
 * and automatic silence detection so users don't have to guess when to tap Stop.
 * Falls back cleanly if Web Audio AnalyserNode isn't available.
 */
export async function startAudioRecording(
  maxDurationMs = 12_000,
  onAutoStop?: (res: AudioRecordingResult | null) => void,
  onLevel?: (level: number) => void,
): Promise<{ recorder?: ActiveRecorder; error?: ListenError }> {
  stopListening();
  stopSpeaking();
  if (!isAudioRecordingSupported()) return { error: "unsupported" };

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") return { error: "not-allowed" };
    if (name === "NotFoundError" || name === "DevicesNotFoundError") return { error: "audio-capture" };
    return { error: "other" };
  }

  const mimeType = pickAudioMimeType();
  let mediaRecorder: MediaRecorder;
  try {
    mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    return { error: "unsupported" };
  }

  const chunks: BlobPart[] = [];
  let finished = false;
  let canceled = false;
  let autoTimer: number | null = null;
  let vadTimer: number | null = null;
  let audioCtx: AudioContext | null = null;
  let resolveStop: ((res: AudioRecordingResult | null) => void) | null = null;

  const cleanupTracks = () => {
    if (autoTimer !== null) {
      window.clearTimeout(autoTimer);
      autoTimer = null;
    }
    if (vadTimer !== null) {
      window.clearInterval(vadTimer);
      vadTimer = null;
    }
    if (audioCtx) {
      try {
        void audioCtx.close();
      } catch {
        // Ignore close error.
      }
      audioCtx = null;
    }
    onLevel?.(0);
    stream.getTracks().forEach((t) => t.stop());
  };

  mediaRecorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  mediaRecorder.onstop = () => {
    cleanupTracks();
    const out: AudioRecordingResult | null =
      canceled || chunks.length === 0
        ? null
        : {
            blob: new Blob(chunks, { type: mediaRecorder.mimeType || mimeType || "audio/webm" }),
            mimeType: mediaRecorder.mimeType || mimeType || "audio/webm",
          };
    if (resolveStop) {
      const cb = resolveStop;
      resolveStop = null;
      cb(out);
    } else if (!finished) {
      finished = true;
      onAutoStop?.(out);
    }
  };

  // Start with 250ms timeslice so short utterances always flush chunks cleanly.
  mediaRecorder.start(250);

  // Live volume meter + auto-stop after ~1.4s of silence once speech was detected.
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      // Chrome/Edge often start AudioContext suspended — resume immediately so analyser reads real audio!
      if (audioCtx.state === "suspended") {
        void audioCtx.resume().catch(() => {});
      }
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const startedAt = Date.now();
      let loudFrames = 0;
      let heardSpeech = false;
      let lastLoudAt = Date.now();

      vadTimer = window.setInterval(() => {
        if (mediaRecorder.state !== "recording") return;
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / data.length);
        // High sensitivity so normal laptop microphones visibly animate the bars.
        const level = Math.min(1, rms * 14);
        onLevel?.(level);

        const now = Date.now();
        // Ignore the first 400ms so the mouse-click sound never triggers auto-stop!
        if (now - startedAt < 400) return;

        if (rms > 0.02) {
          loudFrames += 1;
          lastLoudAt = now;
          if (loudFrames >= 3) heardSpeech = true;
        } else if (heardSpeech && now - startedAt > 2000 && now - lastLoudAt > 1800) {
          try {
            mediaRecorder.stop();
          } catch {
            cleanupTracks();
          }
        }
      }, 80);
    }
  } catch {
    // Graceful fallback: user can still tap Stop manually or wait for maxDurationMs.
  }

  autoTimer = window.setTimeout(() => {
    if (mediaRecorder.state === "recording") {
      try {
        mediaRecorder.stop();
      } catch {
        cleanupTracks();
      }
    }
  }, maxDurationMs);

  const recorder: ActiveRecorder = {
    stop: () =>
      new Promise<AudioRecordingResult | null>((resolve) => {
        if (mediaRecorder.state === "inactive") {
          cleanupTracks();
          resolve(null);
          return;
        }
        resolveStop = resolve;
        finished = true;
        try {
          mediaRecorder.stop();
        } catch {
          cleanupTracks();
          resolve(null);
        }
      }),
    cancel: () => {
      canceled = true;
      finished = true;
      if (mediaRecorder.state !== "inactive") {
        try {
          mediaRecorder.stop();
        } catch {
          cleanupTracks();
        }
      } else {
        cleanupTracks();
      }
    },
  };

  return { recorder };
}
