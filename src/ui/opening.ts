import { $ } from './dom';

/** Lets the browser draw and answer before work goes on. Unlike timers and frames, this is not slowed down in a tab in the background. */
export const breath = () => new Promise<void>((go) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    go();
  };
  port2.postMessage(null);
});

/** Waits until the page has been drawn, or not at all where nothing is drawn now. most = never longer than this, ms: the tab may be hidden meanwhile. */
export const drawn = (most = 200) => new Promise<void>((go) => {
  if (document.hidden) return go();
  requestAnimationFrame(() => void breath().then(go));
  setTimeout(go, most);
});

/**
 * The starting screen: a balloon that rises while the world is made. It is plain HTML and CSS in index.html and style.css,
 * so it shows before any script runs, and its movements go on while the page is busy.
 */
export class Opening {
  private readonly el = $('opening');

  /** How much of the world is made, 0 to 1. */
  grown(share: number): void {
    this.el.style.setProperty('--grown', share.toFixed(3));
  }

  /** The game cannot start. */
  fail(text: string): void {
    $('opening-text').textContent = text;
    this.el.classList.add('failed');
  }

  /** Fades and lets the game through at once. */
  leave(): void {
    this.el.classList.add('gone');
    setTimeout(() => this.el.remove(), 1500); // well after the fade in style.css
  }
}
