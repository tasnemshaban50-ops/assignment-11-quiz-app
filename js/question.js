/**
 * ============================================
 * QUESTION CLASS (question.js) - the view of one question
 * ============================================
 * One instance = one question on screen. It draws the card, starts the
 * countdown, listens for a click or a number key, tells the Quiz to add a
 * point, plays the sound, then hands over to the next Question.
 */


/** Seconds allowed per question (the task asks for about 15). */
const QUESTION_TIME = 15;

/** When the timer badge should start blinking. */
const WARNING_TIME = 10;

class Question {
  /**
   * @param {Quiz}      quiz      the game this question belongs to
   * @param {HTMLElement} container where the card is drawn
   * @param {Function}  onQuizEnd  called when the player wants a new game
   */
  constructor(quiz, container, onQuizEnd) {
    this.quiz = quiz;
    this.container = container;
    this.onQuizEnd = onQuizEnd || (() => {});

    this.questionData = quiz.getCurrentQuestion();
    this.index = quiz.currentQuestionIndex;

    // The API sends HTML entities (&amp;, &quot;, &#039; ...) -> decode them.
    this.question = this.decodeHtml(this.questionData.question);
    this.correctAnswer = this.decodeHtml(this.questionData.correct_answer);
    this.category = this.decodeHtml(this.questionData.category);
    this.wrongAnswers = this.questionData.incorrect_answers.map((answer) => this.decodeHtml(answer));

    this.allAnswers = this.shuffleAnswers();

    this.answered = false;
    this.timeRemaining = QUESTION_TIME;
    this.timerInterval = null; // the setInterval id, kept for clarity
    this.keyHandler = (event) => this.handleKeyPress(event);

    this.timer = new Timer({
      seconds: QUESTION_TIME,
      onTick: (secondsLeft) => this.handleTick(secondsLeft),
      onEnd: () => this.handleTimeUp(),
    });
  }

  /** Decode &amp; / &quot; / &#039; and similar entities. */
  decodeHtml(html) {
    const doc = new DOMParser().parseFromString(String(html ?? ''), 'text/html');
    return doc.documentElement.textContent;
  }

  /** Fisher-Yates shuffle of the wrong answers plus the correct one. */
  shuffleAnswers() {
    const answers = [...this.wrongAnswers, this.correctAnswer];

    for (let i = answers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }

    return answers;
  }

  /** Progress of the progress bar, 0 - 100. */
  getProgress() {
    const total = this.quiz.getTotalQuestions();
    return Math.round(((this.index + 1) / total) * 100);
  }

  /** The Font Awesome icon that matches the difficulty badge. */
  getDifficultyIcon() {
    const icons = { easy: 'fa-face-smile', medium: 'fa-face-meh', hard: 'fa-skull' };
    return icons[this.quiz.difficulty] || 'fa-face-smile';
  }

  /** Draw the question card, then wire it up and start the clock. */
  displayQuestion() {
    const total = this.quiz.getTotalQuestions();

    const answersHtml = this.allAnswers
      .map(
        (answer, i) => `
          <button class="answer-btn" type="button" data-answer="${escapeHtml(answer)}">
            <span class="answer-key">${i + 1}</span>
            <span class="answer-text">${escapeHtml(answer)}</span>
          </button>`
      )
      .join('');

    this.container.innerHTML = `
      <div class="game-card question-card">
        <div class="xp-bar-container">
          <div class="xp-bar-header">
            <span class="xp-label"><i class="fa-solid fa-bolt" aria-hidden="true"></i> Progress</span>
            <span class="xp-value">Question ${this.index + 1}/${total}</span>
          </div>
          <div class="xp-bar">
            <div class="xp-bar-fill" style="width: ${this.getProgress()}%"></div>
          </div>
        </div>

        <div class="stats-row">
          <div class="stat-badge category">
            <i class="fa-solid fa-bookmark" aria-hidden="true"></i>
            <span>${escapeHtml(this.category)}</span>
          </div>
          <div class="stat-badge difficulty ${escapeHtml(this.quiz.difficulty)}">
            <i class="fa-solid ${this.getDifficultyIcon()}" aria-hidden="true"></i>
            <span>${escapeHtml(this.quiz.difficulty)}</span>
          </div>
          <div class="stat-badge timer">
            <i class="fa-solid fa-stopwatch" aria-hidden="true"></i>
            <span class="timer-value">${this.timeRemaining}</span>s
          </div>
          <div class="stat-badge counter">
            <i class="fa-solid fa-gamepad" aria-hidden="true"></i>
            <span>${this.index + 1}/${total}</span>
          </div>
        </div>

        <h2 class="question-text">${escapeHtml(this.question)}</h2>

        <div class="answers-grid">${answersHtml}</div>

        <p class="keyboard-hint">
          <i class="fa-regular fa-keyboard" aria-hidden="true"></i>
          Press 1-${this.allAnswers.length} to select
        </p>

        <div class="score-panel">
          <div class="score-item">
            <div class="score-item-label">Score</div>
            <div class="score-item-value">${this.quiz.score}</div>
          </div>
        </div>
      </div>`;

    this.addEventListeners();
    this.startTimer();
  }

  /** Click on an answer, or a number key, answers the question. */
  addEventListeners() {
    this.answerButtons = [...this.container.querySelectorAll('.answer-btn')];
    this.answerButtons.forEach((button) => {
      button.addEventListener('click', () => this.checkAnswer(button));
    });

    document.addEventListener('keydown', this.keyHandler);
  }

  removeEventListeners() {
    document.removeEventListener('keydown', this.keyHandler);
  }

  /** Number keys 1..4 pick the matching answer. */
  handleKeyPress(event) {
    if (this.answered) return;

    const position = ['1', '2', '3', '4'].indexOf(event.key);
    if (position === -1) return;

    const button = this.answerButtons ? this.answerButtons[position] : null;
    if (!button) return;

    event.preventDefault();
    this.checkAnswer(button);
  }

  startTimer() {
    this.timer.start();
    this.timerInterval = this.timer.intervalId;
  }

  stopTimer() {
    this.timer.stop();
    this.timerInterval = null;
  }

  /** Called once per second by the Timer. */
  handleTick(secondsLeft) {
    this.timeRemaining = secondsLeft;

    const timerBadge = this.container.querySelector('.stat-badge.timer');
    const timerValue = this.container.querySelector('.timer-value');
    if (timerValue) timerValue.textContent = secondsLeft;

    if (timerBadge) timerBadge.classList.toggle('warning', secondsLeft <= WARNING_TIME);
  }

  /** The countdown reached 0: reveal the answer and move on. */
  handleTimeUp() {
    if (this.answered) return;

    this.answered = true;
    this.removeEventListeners();
    this.showTimeUpMessage();
    this.highlightCorrectAnswer();
    this.disableOtherAnswers(null);

    sound.playWrong();
    this.animateQuestion();
  }

  /** Check the clicked answer and react. */
  checkAnswer(choiceElement) {
    if (this.answered) return;

    this.answered = true;
    this.stopTimer();
    this.removeEventListeners();

    const selected = (choiceElement.dataset.answer || '').trim().toLowerCase();
    const correct = this.correctAnswer.trim().toLowerCase();
    const isCorrect = selected === correct;

    if (isCorrect) {
      choiceElement.classList.add('correct');
      this.quiz.incrementScore();
      sound.playCorrect();
    } else {
      choiceElement.classList.add('wrong');
      this.highlightCorrectAnswer();
      sound.playWrong();
    }

    this.disableOtherAnswers(choiceElement);
    this.updateScoreDisplay();
    this.animateQuestion();
  }

  /** Show which answer was the right one. */
  highlightCorrectAnswer() {
    const correct = this.correctAnswer.trim().toLowerCase();

    this.container.querySelectorAll('.answer-btn').forEach((button) => {
      const answer = (button.dataset.answer || '').trim().toLowerCase();
      if (answer === correct && !button.classList.contains('correct')) {
        button.classList.add('correct-reveal');
      }
    });
  }

  /** Fade out every answer the player did not pick. */
  disableOtherAnswers(chosen) {
    this.container.querySelectorAll('.answer-btn').forEach((button) => {
      if (button !== chosen) button.classList.add('disabled');
    });
  }

  updateScoreDisplay() {
    const scoreValue = this.container.querySelector('.score-item-value');
    if (scoreValue) scoreValue.textContent = this.quiz.score;
  }

  /** The orange "TIME'S UP!" strip from the design. */
  showTimeUpMessage() {
    const card = this.container.querySelector('.question-card');
    const answersGrid = this.container.querySelector('.answers-grid');
    if (!card || !answersGrid) return;

    const message = document.createElement('div');
    message.className = 'time-up-message';
    message.innerHTML = '<i class="fa-solid fa-clock" aria-hidden="true"></i> TIME\'S UP!';
    card.insertBefore(message, answersGrid);
  }

  /** Pause on the answer, then move to the next question. */
  animateQuestion(duration = 400) {
    const card = this.container.querySelector('.question-card');

    setTimeout(() => {
      if (card) card.classList.add('exit');
      setTimeout(() => this.getNextQuestion(), duration);
    }, 1500);
  }

  /** Next question, or the results screen when the quiz is over. */
  getNextQuestion() {
    this.removeEventListeners();

    if (this.quiz.nextQuestion()) {
      const nextQuestion = new Question(this.quiz, this.container, this.onQuizEnd);
      nextQuestion.displayQuestion();
      return;
    }

    this.container.innerHTML = this.quiz.endQuiz();

    const playAgain = this.container.querySelector('.btn-restart');
    if (playAgain) playAgain.addEventListener('click', () => this.onQuizEnd());
  }
}
