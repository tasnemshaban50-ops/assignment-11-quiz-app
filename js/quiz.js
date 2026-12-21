/**
 * ============================================
 * QUIZ CLASS (quiz.js) - the model
 * ============================================
 * Holds the state of one game: the settings the player chose, the questions,
 * the score and which question we are on. It also knows how to fetch the
 * questions and how to save / read the high scores.
 *
 * It never touches the page. Question draws, index.js controls.
 */


class Quiz {
  /** localStorage key used for the leaderboard. */
  static STORAGE_KEY = 'quizHighScores';

  /**
   * @param {string} category          category id, '' means random
   * @param {string} difficulty        easy | medium | hard
   * @param {number} numberOfQuestions how many questions the player asked for
   * @param {string} playerName        shown on the leaderboard
   */
  constructor(category, difficulty, numberOfQuestions, playerName) {
    this.category = category;
    this.difficulty = difficulty;
    this.numberOfQuestions = Number(numberOfQuestions) || 10;
    this.playerName = playerName || 'Player';

    this.score = 0;
    this.questions = [];
    this.currentQuestionIndex = 0;

    // The API class is the only thing that talks to the network.
    this.api = new TriviaAPI({
      amount: this.numberOfQuestions,
      category: this.category,
      difficulty: this.difficulty,
    });
  }

  /** Ask the API for questions and store them. */
  async getQuestions() {
    this.questions = await this.api.fetchQuestions();
    return this.questions;
  }

  /** The URL the API class will call (kept here so it is easy to inspect). */
  buildApiUrl() {
    return this.api.buildUrl();
  }

  incrementScore() {
    this.score += 1;
    return this.score;
  }

  getCurrentQuestion() {
    if (this.currentQuestionIndex < 0 || this.currentQuestionIndex >= this.questions.length) {
      return null;
    }
    return this.questions[this.currentQuestionIndex];
  }

  /** Move to the next question. Returns false when the quiz is finished. */
  nextQuestion() {
    this.currentQuestionIndex += 1;
    return !this.isComplete();
  }

  isComplete() {
    return this.currentQuestionIndex >= this.questions.length;
  }

  /** How many questions we actually play (the API may return fewer). */
  getTotalQuestions() {
    return this.questions.length || this.numberOfQuestions;
  }

  getScorePercentage() {
    const total = this.getTotalQuestions();
    return total ? Math.round((this.score / total) * 100) : 0;
  }

  /** Read the leaderboard from localStorage (safe if it is empty or broken). */
  getHighScores() {
    try {
      const saved = JSON.parse(localStorage.getItem(Quiz.STORAGE_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      return [];
    }
  }

  /** Add this game to the leaderboard, keep the best 10. */
  saveHighScore() {
    const scores = this.getHighScores();

    scores.push({
      name: this.playerName,
      score: this.score,
      total: this.getTotalQuestions(),
      percentage: this.getScorePercentage(),
      difficulty: this.difficulty,
      date: new Date().toISOString(),
    });

    scores.sort((a, b) => b.percentage - a.percentage);
    localStorage.setItem(Quiz.STORAGE_KEY, JSON.stringify(scores.slice(0, 10)));
  }

  /** Does this score belong on the board? */
  isHighScore() {
    const scores = this.getHighScores();
    if (scores.length < 10) return true;
    return this.getScorePercentage() > Math.min(...scores.map((entry) => entry.percentage));
  }

  /**
   * Build the results screen.
   * The score is saved first, then the board is read back, so the player sees
   * their own result in the list.
   */
  endQuiz() {
    const percentage = this.getScorePercentage();
    const isRecord = this.isHighScore();

    if (isRecord) this.saveHighScore();

    const scores = this.getHighScores();
    const medals = ['gold', 'silver', 'bronze'];

    const rows = scores
      .map(
        (entry, i) => `
          <li class="leaderboard-item ${medals[i] || ''}">
            <span class="leaderboard-rank">#${i + 1}</span>
            <span class="leaderboard-name">${escapeHtml(entry.name)}</span>
            <span class="leaderboard-score">${entry.percentage}%</span>
          </li>`
      )
      .join('');

    return `
      <div class="game-card results-card">
        <div class="results-trophy">
          <i class="fa-solid fa-trophy" style="color: var(--neon-yellow);" aria-hidden="true"></i>
        </div>
        <h2 class="results-title">Quiz Complete!</h2>
        <p class="results-score-display">${this.score}/${this.getTotalQuestions()}</p>
        <p class="results-percentage">${percentage}% Accuracy</p>

        ${
          isRecord
            ? `<div class="new-record-badge"><i class="fa-solid fa-star" aria-hidden="true"></i> New High Score!</div>`
            : ''
        }

        <div class="leaderboard">
          <h4 class="leaderboard-title">
            <i class="fa-solid fa-trophy" aria-hidden="true"></i> Leaderboard
          </h4>
          <ul class="leaderboard-list">
            ${rows || '<li class="leaderboard-item">No scores saved yet</li>'}
          </ul>
        </div>

        <div class="action-buttons">
          <button class="btn-restart" type="button">
            <i class="fa-solid fa-rotate-right" aria-hidden="true"></i> Play Again
          </button>
        </div>
      </div>`;
  }
}
