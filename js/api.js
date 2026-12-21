/**
 * ============================================
 * TRIVIA API (api.js)
 * ============================================
 * Every network call to the Open Trivia DB lives here, so the rest of the app
 * never deals with URLs, tokens or response codes directly.
 *
 * API: https://opentdb.com/api_config.php
 *
 * Response codes we handle:
 *   0 success
 *   1 no results for this category / difficulty / amount
 *   2 invalid parameter
 *   3 session token not found
 *   4 session token empty (all questions already used) -> reset and retry
 *   5 rate limit (one request per IP every 5 seconds) -> wait and retry
 */

class TriviaApiError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'TriviaApiError';
    this.code = code;
  }
}

class TriviaAPI {
  static BASE_URL = 'https://opentdb.com/api.php';
  static TOKEN_URL = 'https://opentdb.com/api_token.php?command=request';
  static RESET_URL = 'https://opentdb.com/api_token.php?command=reset';

  constructor({ amount = 10, category = '', difficulty = '', type = '' } = {}) {
    this.amount = amount;
    this.category = category;
    this.difficulty = difficulty;
    this.type = type;
    this.token = null;
  }

  /** Build the questions URL from the current settings. */
  buildUrl({ useToken = true } = {}) {
    const params = new URLSearchParams();
    params.set('amount', String(this.amount));

    if (this.category) params.set('category', String(this.category));
    if (this.difficulty) params.set('difficulty', this.difficulty);
    if (this.type) params.set('type', this.type);
    if (useToken && this.token) params.set('token', this.token);

    return `${TriviaAPI.BASE_URL}?${params.toString()}`;
  }

  /**
   * Get a session token so the API never sends the same question twice.
   * If the token call fails the quiz still works, just without that promise.
   */
  async getToken() {
    if (this.token) return this.token;

    try {
      const response = await fetch(TriviaAPI.TOKEN_URL);
      const data = await response.json();
      if (data.response_code === 0 && data.token) this.token = data.token;
    } catch (error) {
      this.token = null;
    }

    return this.token;
  }

  /** Wipe the token's memory of used questions (used when code 4 comes back). */
  async resetToken() {
    if (!this.token) return null;

    try {
      const response = await fetch(`${TriviaAPI.RESET_URL}&token=${this.token}`);
      const data = await response.json();
      this.token = data.response_code === 0 ? data.token : null;
    } catch (error) {
      this.token = null;
    }

    return this.token;
  }

  /** Fetch questions and return the raw results array. */
  async fetchQuestions() {
    await this.getToken();

    let data = await this.request(this.buildUrl());

    // Token empty: reset it once, then ask again.
    if (data.response_code === 4) {
      await this.resetToken();
      data = await this.request(this.buildUrl());
    }

    // Rate limited: wait the required 5 seconds, then ask once more.
    if (data.response_code === 5) {
      await TriviaAPI.sleep(5200);
      data = await this.request(this.buildUrl());
    }

    this.assertSuccess(data.response_code);
    return data.results || [];
  }

  async request(url) {
    const response = await fetch(url);

    if (!response.ok) {
      throw new TriviaApiError(`The API answered with HTTP ${response.status}. Please try again.`, response.status);
    }

    return response.json();
  }

  /** Turn a non-zero response code into a readable error. */
  assertSuccess(code) {
    switch (code) {
      case 0:
        return;
      case 1:
        throw new TriviaApiError(
          'There are no questions that match these settings. Try another category, an easier level, or fewer questions.',
          1
        );
      case 2:
        throw new TriviaApiError('The API rejected one of the settings. Please try again.', 2);
      case 3:
        throw new TriviaApiError('The session token was not found. Please try again.', 3);
      case 4:
        throw new TriviaApiError(
          'The API has run out of new questions for these settings. Try different settings.',
          4
        );
      case 5:
        throw new TriviaApiError('The API is busy (rate limit). Wait a few seconds and try again.', 5);
      default:
        throw new TriviaApiError('Unexpected answer from the API.', code);
    }
  }

  static sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
