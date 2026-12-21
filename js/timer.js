/**
 * ============================================
 * TIMER (timer.js)
 * ============================================
 * A small countdown built on setInterval.
 *
 * It only counts and reports; it knows nothing about the DOM or the quiz.
 * Question decides what to do with each tick and with the end of the timer.
 */

class Timer {
  /**
   * @param {object} options
   * @param {number}   options.seconds  how long the countdown runs
   * @param {Function} options.onTick   called every second with seconds left
   * @param {Function} options.onEnd    called once when it reaches 0
   */
  constructor({ seconds = 15, onTick = () => {}, onEnd = () => {} } = {}) {
    this.initialSeconds = seconds;
    this.remaining = seconds;
    this.onTick = onTick;
    this.onEnd = onEnd;
    this.intervalId = null;
    this.running = false;
  }

  start() {
    if (this.running) return;

    this.running = true;
    this.onTick(this.remaining);

    this.intervalId = setInterval(() => {
      this.remaining -= 1;
      this.onTick(this.remaining);

      if (this.remaining <= 0) {
        this.stop();
        this.onEnd();
      }
    }, 1000);
  }

  stop() {
    if (this.intervalId !== null) clearInterval(this.intervalId);
    this.intervalId = null;
    this.running = false;
  }

  reset(seconds = this.initialSeconds) {
    this.stop();
    this.remaining = seconds;
    return this.remaining;
  }
}
