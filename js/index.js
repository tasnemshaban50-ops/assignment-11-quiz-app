/**
 * ============================================
 * MAIN ENTRY POINT (index.js) - the controller
 * ============================================
 * This is the file the page loads. It is the only place that connects the
 * form, the loading / error screens and the Quiz + Question classes together.
 *
 * It does not know how questions are fetched (Quiz + TriviaAPI) and it does
 * not draw the question card (Question). It only moves the app between screens.
 */


class QuizApp {
  constructor() {
    // --- Form elements ---
    this.form = document.getElementById('quizOptions');
    this.playerNameInput = document.getElementById('playerName');
    this.categoryInput = document.getElementById('categoryMenu');
    this.difficultyInput = document.getElementById('difficultyOptions');
    this.questionsNumberInput = document.getElementById('questionsNumber');
    this.startQuizBtn = document.getElementById('startQuiz');

    // --- Where the question / results screens are drawn ---
    this.container = document.querySelector('.questions-container');

    // --- Current game ---
    this.currentQuiz = null;
    this.currentQuestion = null;

    // Remember the original state of the custom dropdowns so the form can be
    // reset exactly the way it was delivered.
    this.selects = [...document.querySelectorAll('.custom-select')].map((select) => ({
      element: select,
      value: select.dataset.value || '',
      text: select.querySelector('.custom-select-text').textContent,
      icon: select.querySelector('.custom-select-icon').innerHTML,
      hidden: select.parentElement.querySelector('input[type="hidden"]'),
      hiddenValue: select.parentElement.querySelector('input[type="hidden"]')
        ? select.parentElement.querySelector('input[type="hidden"]').value
        : '',
    }));
  }

  init() {
    this.startQuizBtn.addEventListener('click', () => this.startQuiz());

    // Enter inside the form starts the game instead of reloading the page.
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.startQuiz();
    });

    this.questionsNumberInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.startQuiz();
      }
    });
  }

  /** Loading screen (HTML taken from the design reference). */
  showLoading() {
    this.container.innerHTML = `
      <div class="loading-overlay">
        <div class="loading-spinner"></div>
        <p class="loading-text">Loading Questions...</p>
      </div>`;
  }

  hideLoading() {
    const overlay = this.container.querySelector('.loading-overlay');
    if (overlay) overlay.remove();
  }

  /** Error screen with a retry button. */
  showError(message) {
    this.container.innerHTML = `
      <div class="game-card error-card">
        <div class="error-icon">
          <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
        </div>
        <h3 class="error-title">Oops! Something went wrong</h3>
        <p class="error-message">${escapeHtml(message || 'Failed to load questions. Please try again.')}</p>
        <button class="btn-play retry-btn" type="button">
          <i class="fa-solid fa-rotate-right" aria-hidden="true"></i> Try Again
        </button>
      </div>`;

    const retry = this.container.querySelector('.retry-btn');
    if (retry) retry.addEventListener('click', () => this.resetToStart());
  }

  /** Check the form values before we spend an API request. */
  validateForm() {
    const raw = this.questionsNumberInput.value.trim();

    if (raw === '') {
      return { isValid: false, error: 'Please enter the number of questions.' };
    }

    const numberOfQuestions = Number(raw);

    if (!Number.isInteger(numberOfQuestions) || numberOfQuestions < 1) {
      return { isValid: false, error: 'The number of questions must be at least 1.' };
    }

    if (numberOfQuestions > 50) {
      return { isValid: false, error: 'The number of questions cannot be more than 50.' };
    }

    return { isValid: true, error: null };
  }

  /** Red strip above the start button, removed after a few seconds. */
  showFormError(message) {
    const existing = this.form.querySelector('.form-error');
    if (existing) existing.remove();

    const error = document.createElement('div');
    error.className = 'form-error';
    error.innerHTML = `<i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ${escapeHtml(message)}`;

    this.form.insertBefore(error, this.startQuizBtn);
    setTimeout(() => error.remove(), 3000);
  }

  /** Back to the setup form, exactly as it looked at the beginning. */
  resetToStart() {
    this.container.innerHTML = '';
    this.currentQuiz = null;
    this.currentQuestion = null;

    this.form.classList.remove('hidden');

    this.playerNameInput.value = '';
    this.questionsNumberInput.value = '10';

    this.selects.forEach(({ element, value, text, icon, hidden, hiddenValue }) => {
      element.dataset.value = value;
      element.classList.remove('open');
      element.querySelector('.custom-select-text').textContent = text;
      element.querySelector('.custom-select-icon').innerHTML = icon;

      if (hidden) hidden.value = hiddenValue;

      element.querySelectorAll('.custom-select-option').forEach((option) => {
        option.classList.toggle('selected', (option.dataset.value || '') === value);
      });
    });

    this.startQuizBtn.disabled = false;
  }

  /** Start a game: validate, fetch, then hand over to the Question class. */
  async startQuiz() {
    const { isValid, error } = this.validateForm();

    if (!isValid) {
      this.showFormError(error);
      return;
    }

    const playerName = this.playerNameInput.value.trim() || 'Player';
    const category = this.categoryInput.value || '';
    const difficulty = this.difficultyInput.value || 'easy';
    const numberOfQuestions = Number(this.questionsNumberInput.value);

    this.currentQuiz = new Quiz(category, difficulty, numberOfQuestions, playerName);

    this.form.classList.add('hidden');
    this.showLoading();

    // One request at a time: the API allows one call every 5 seconds per IP.
    this.startQuizBtn.disabled = true;

    try {
      await this.currentQuiz.getQuestions();
      this.hideLoading();

      if (!this.currentQuiz.questions.length) {
        this.showError('No questions came back from the API. Please try again.');
        return;
      }

      this.currentQuestion = new Question(this.currentQuiz, this.container, () => this.resetToStart());
      this.currentQuestion.displayQuestion();
    } catch (error) {
      this.hideLoading();
      this.showError(error.message || 'Failed to load questions. Please try again.');
    } finally {
      this.startQuizBtn.disabled = false;
    }
  }
}

// The page is already parsed when a module script runs.
const app = new QuizApp();
app.init();
