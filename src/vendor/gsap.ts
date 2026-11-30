// The browser build installs GSAP on the window.
import './gsap.min.js';

type Position = number | string;

interface AnimationOptions {
  [key: string]: unknown;
  duration?: number;
  ease?: string | ((progress: number) => number);
  onUpdate?: () => void;
  onComplete?: () => void;
}

interface Animation {
  progress(): number;
  progress(value: number, suppressEvents?: boolean): this;
  pause(): this;
  play(): this;
  kill(): this;
}

interface Timeline extends Animation {
  to(target: object, options: AnimationOptions, position?: Position): this;
  fromTo(target: object, from: AnimationOptions, to: AnimationOptions, position?: Position): this;
  set(target: object, options: AnimationOptions, position?: Position): this;
  call(callback: () => void, parameters?: unknown[], position?: Position): this;
}

interface Gsap {
  readonly version: string;
  timeline(options?: AnimationOptions): Timeline;
  to(target: object, options: AnimationOptions): Animation;
}

declare global {
  interface Window { gsap: Gsap }
}

export const gsap = window.gsap;
