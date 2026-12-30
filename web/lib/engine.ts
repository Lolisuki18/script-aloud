import { SAMPLE_RATE, amplify, encodeWav, stretch } from "./audio";
import { loopOf } from "./sounds";
import { AMBIENCE_GLIDE, type Clips, type Music, type Step, waitFor } from "./timeline";

export type Mode = "idle" | "playing" | "waiting";

let output: { context: AudioContext; carrier: HTMLAudioElement } | undefined;
/** One for the whole visit, because phones only let sound that began with a touch go on by itself in the next chapter. */
function openOutput() {
  if (output) return output;
  // iPhones otherwise mute the page together with the ringer.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
  const carrier = new Audio(URL.createObjectURL(encodeWav(new Float32Array(SAMPLE_RATE * 10))));
  carrier.loop = true;
  return (output = { context: new AudioContext(), carrier });
}

type Score = {
  steps: Step[];
  clips: Clips;
  music: Music | null;
  volume: number;
  slowness?: number;
  /** Play every line as soon as it is there. */
  isEager: boolean;
  /** 2 plays twice as fast. Music and ambience keep their speed. */
  rate: number;
};

/** Plays one line after another, so listening can start before every line is recorded. */
export class Engine {
  mode: Mode = "idle";
  onMode: (mode: Mode) => void = () => {};
  onPlace: (step: number, offset: number) => void = () => {};
  /** The last line was read. */
  onEnd: () => void = () => {};
  private key = "";
  private startedAt = 0;
  /** Of the line being read. */
  private rate = 1;
  private score: Score = { steps: [], clips: {}, music: null, volume: 0, isEager: false, rate: 1 };
  private context?: AudioContext;
  /** Browsers give the lock screen and headphone buttons only to a page with an audio element longer than 5 seconds. */
  private carrier?: HTMLAudioElement;
  private source?: AudioBufferSourceNode;
  private music?: { source: AudioBufferSourceNode; gain: GainNode };
  private ambience?: { name: string; source: AudioBufferSourceNode; gain: GainNode };

  /** `offset` is in seconds into the step, counting the silence before the line. */
  constructor(
    public step: number,
    private offset: number,
  ) {}

  update(score: Score) {
    const before = this.score;
    this.score = score;
    if (this.step >= score.steps.length) this.seek(0);
    const key = score.steps[this.step]?.key;
    if (this.mode === "waiting" && score.clips[key]) this.play();
    if (this.mode !== "playing") return;
    if (key !== this.key) this.pause(); // the line being read was changed
    else if (score.steps[this.step].volume !== before.steps[this.step]?.volume || score.rate !== this.rate) this.play(this.step, this.elapsed);
    else if (score.music !== before.music) this.startMusic();
    else if (score.volume !== before.volume) this.duck();
    if (this.mode === "playing") this.setAmbience(score.steps[this.step].ambience);
  }

  /** Seconds of the timeline since the step being read began. */
  private get elapsed(): number {
    return (this.context!.currentTime - this.startedAt) * this.rate;
  }

  /** Where we are, in seconds of the whole timeline. */
  get time(): number {
    const step = this.score.steps[this.step];
    if (!step) return 0;
    const offset = this.mode === "playing" ? this.elapsed : this.offset;
    return step.start - step.gap + Math.min(Math.max(0, offset), step.gap + step.length);
  }

  /** Seconds until the lines can be read without stops. */
  get wait(): number {
    const { steps, clips, slowness, isEager, rate } = this.score;
    return isEager ? 0 : waitFor(steps, clips, slowness, this.step, this.time, rate);
  }

  play(step = this.step, offset = this.offset) {
    // Created on a click, because browsers keep sound off until then.
    if (!this.context) ({ context: this.context, carrier: this.carrier } = openOutput());
    void this.context.resume();
    this.silence();
    const next = this.score.steps[step];
    if (!next) {
      this.step = this.offset = 0;
      this.stopMusic();
      this.stopAmbience();
      void this.context.suspend();
      this.setMode("idle");
      this.onPlace(0, 0);
      return this.onEnd();
    }
    this.step = step;
    this.offset = offset;
    this.onPlace(step, offset);
    const clip = this.score.clips[next.key];
    if (!clip || (this.mode !== "playing" && this.wait > 0)) {
      this.stopMusic();
      this.stopAmbience();
      return this.setMode("waiting");
    }

    const { rate } = this.score;
    const audio = stretch(amplify(clip, next.volume), rate);
    const buffer = this.context.createBuffer(1, audio.length, SAMPLE_RATE);
    buffer.copyToChannel(audio, 0);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);
    source.onended = () => this.source === source && this.play(step + 1, 0);
    source.start(this.context.currentTime + Math.max(0, next.gap - offset) / rate, Math.max(0, offset - next.gap) / rate);
    this.source = source;
    this.key = next.key;
    this.rate = rate;
    this.startedAt = this.context.currentTime - offset / rate;
    this.setMode("playing");
    this.setAmbience(next.ambience);
    if (this.score.music && !this.music) this.startMusic();
    this.duck();
  }

  pause() {
    const { steps } = this.score;
    const step = steps[this.step];
    this.offset = step ? this.time - (step.start - step.gap) : 0;
    this.silence();
    this.stopMusic();
    this.stopAmbience();
    void this.context?.suspend();
    this.setMode("idle");
    this.onPlace(this.step, this.offset);
  }

  seek(time: number) {
    const { steps } = this.score;
    const step = Math.max(0, steps.findIndex((s) => time < s.start + s.length));
    const offset = steps[step] ? Math.max(0, time - (steps[step].start - steps[step].gap)) : 0;
    if (this.mode !== "idle" && steps.length) {
      this.stopMusic();
      return this.play(step, offset);
    }
    this.step = step;
    this.offset = offset;
    this.onPlace(step, offset);
  }

  close() {
    this.silence();
    this.stopMusic();
    this.stopAmbience();
    void this.context?.suspend();
    this.carrier?.pause();
    this.carrier = this.context = undefined;
    this.mode = "idle";
  }

  private setMode(mode: Mode) {
    this.mode = mode;
    if (mode === "idle") this.carrier?.pause();
    else void this.carrier?.play().catch(() => {}); // the reading itself does not need it
    this.onMode(mode);
  }

  private silence() {
    const source = this.source;
    this.source = undefined;
    source?.stop();
  }

  private startMusic() {
    this.stopMusic();
    const { music } = this.score;
    if (!music || !this.context) return;
    const buffer = this.context.createBuffer(1, music.audio.length, SAMPLE_RATE);
    buffer.copyToChannel(Float32Array.from(music.audio), 0);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = this.context.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(this.context.destination);
    source.start(0, this.time % buffer.duration);
    this.music = { source, gain };
    this.duck();
  }

  private stopMusic() {
    this.music?.source.stop();
    this.music = undefined;
  }

  /** Fades from one ambience to the next, like addAmbience() does in the exported file. */
  private setAmbience(name: string | undefined) {
    if (this.ambience?.name === name) return;
    const now = this.context!.currentTime;
    this.ambience?.gain.gain.setTargetAtTime(0, now, AMBIENCE_GLIDE);
    this.ambience?.source.stop(now + AMBIENCE_GLIDE * 6);
    this.ambience = undefined;
    if (!name) return;
    const loop = loopOf(name);
    const buffer = this.context!.createBuffer(1, loop.length, SAMPLE_RATE);
    buffer.copyToChannel(loop, 0);
    const source = this.context!.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = this.context!.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, now, AMBIENCE_GLIDE);
    source.connect(gain).connect(this.context!.destination);
    source.start();
    this.ambience = { name, source, gain };
  }

  private stopAmbience() {
    this.ambience?.source.stop();
    this.ambience = undefined;
  }

  /** The same dip under speech that addMusic() writes into the exported file. */
  private duck() {
    const step = this.score.steps[this.step];
    if (!this.music || !step) return;
    const { gain } = this.music.gain;
    const { volume } = this.score;
    const speech = this.startedAt + step.gap / this.rate;
    gain.cancelScheduledValues(0);
    gain.setTargetAtTime(volume, this.context!.currentTime, 0.15);
    gain.setTargetAtTime(volume * 0.35, Math.max(this.context!.currentTime, speech - 0.2), 0.15);
    gain.setTargetAtTime(volume, Math.max(this.context!.currentTime, speech + step.length / this.rate), 0.15);
  }
}
