/** The line at the bottom: one standing message, and short notices that take its place for a moment. */
export class Messages {
  /** True while a short notice covers the standing message. */
  flashing = false;
  private standing = '';
  private timer = 0;

  constructor(private readonly el: HTMLElement) {}

  /** Stays until dismissed. Waits for a notice that is showing. */
  keep(text: string): void {
    this.standing = text;
    if (!this.flashing) this.show(text);
  }

  dismiss(): void {
    this.keep('');
  }

  flash(text: string, seconds = 3): void {
    clearTimeout(this.timer);
    this.flashing = true;
    this.show(text);
    this.timer = window.setTimeout(() => {
      this.flashing = false;
      this.show(this.standing);
    }, seconds * 1000);
  }

  private show(text: string): void {
    if (text) this.el.textContent = text; // otherwise it keeps its text while fading out
    this.el.classList.toggle('gone', !text);
  }
}
