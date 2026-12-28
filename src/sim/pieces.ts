/** Work that can stop at every yield and go on in a later frame. What it makes comes at its end. */
export type Pieces<T> = Generator<undefined, T>;

/** Does all of it at once. */
export function finish<T>(work: Pieces<T>): T {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
