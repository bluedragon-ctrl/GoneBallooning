/** The line at the bottom: one standing message, and short notices that take its place for a moment. */
export class Messages {
  private standing = '';
  private timer = 0;

  constructor(private readonly el: HTMLElement) {}

  /** Stays until dismissed. */
  keep(text: string): void {
    this.standing = text;
    clearTimeout(this.timer);
    this.show(text);
  }

  dismiss(): void {
    if (this.standing && this.el.textContent === this.standing) this.show('');
    this.standing = '';
  }

  flash(text: string, seconds = 3): void {
    clearTimeout(this.timer);
    this.show(text);
    this.timer = window.setTimeout(() => this.show(this.standing), seconds * 1000);
  }

  private show(text: string): void {
    if (text) this.el.textContent = text; // otherwise it keeps its text while fading out
    this.el.classList.toggle('gone', !text);
  }
}
