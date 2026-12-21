/**
 * ============================================
 * SOUND MANAGER (sound.js)
 * ============================================
 * Owns the two sound effects: one for a correct answer and one for a wrong
 * answer (or for time running out).
 *
 * The two files live in ./sounds/ and are loaded once, then reused.
 * A single shared instance is exported at the bottom so any class can import
 * it without creating a new player every time.
 */

class SoundManager {
  /**
   * @param {object} options
   * @param {string} options.correct  path of the correct-answer sound
   * @param {string} options.wrong    path of the wrong-answer sound
   * @param {number} options.volume   0 -> 1
   */
  constructor({ correct = './sounds/correct.mp3', wrong = './sounds/wrong.mp3', volume = 0.45 } = {}) {
    this.files = { correct, wrong };
    this.volume = volume;
    this.muted = false;
    this.players = {};

    this.preload();
  }

  /** Create one Audio object per sound and let the browser fetch it early. */
  preload() {
    Object.entries(this.files).forEach(([name, src]) => {
      const audio = new Audio(src);
      audio.preload = 'auto';
      audio.volume = this.volume;
      this.players[name] = audio;
    });
  }

  /**
   * Play one of the sounds.
   * We clone the element so a fast second click never cuts the first sound.
   */
  play(name) {
    if (this.muted) return;

    const base = this.players[name];
    if (!base) return;

    const player = base.cloneNode();
    player.volume = this.volume;

    // play() returns a promise; some browsers reject it before the first
    // user interaction, and that must never break the quiz.
    const started = player.play();
    if (started && typeof started.catch === 'function') started.catch(() => {});
  }

  playCorrect() {
    this.play('correct');
  }

  playWrong() {
    this.play('wrong');
  }

  /** Mute / unmute and return the new state. */
  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}

/** The one instance the rest of the app shares. */
const sound = new SoundManager();
