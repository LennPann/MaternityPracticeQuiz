const state = {
  order: [],
  index: 0,
  selected: new Set(),
  filterTopic: "All topics",
  filterChapter: "All",
  mode: "all",
  results: JSON.parse(localStorage.getItem("maternityQuizResults") || "{}"),
};

const el = {
  scoreText: document.getElementById("scoreText"),
  answeredText: document.getElementById("answeredText"),
  topicFilter: document.getElementById("topicFilter"),
  allMode: document.getElementById("allMode"),
  missedMode: document.getElementById("missedMode"),
  chapterGrid: document.getElementById("chapterGrid"),
  resetBtn: document.getElementById("resetBtn"),
  shuffleBtn: document.getElementById("shuffleBtn"),
  topicText: document.getElementById("topicText"),
  questionTitle: document.getElementById("questionTitle"),
  progressBar: document.getElementById("progressBar"),
  positionText: document.getElementById("positionText"),
  promptText: document.getElementById("promptText"),
  choices: document.getElementById("choices"),
  prevBtn: document.getElementById("prevBtn"),
  checkBtn: document.getElementById("checkBtn"),
  nextBtn: document.getElementById("nextBtn"),
  feedback: document.getElementById("feedback"),
  feedbackTitle: document.getElementById("feedbackTitle"),
  correctAnswer: document.getElementById("correctAnswer"),
  rationaleText: document.getElementById("rationaleText"),
};

function normalizeAnswer(list) {
  return [...list].sort().join(",");
}

function isMulti(question) {
  return question.answerLetters.length > 1 || /select all|multiple response/i.test(question.prompt);
}

function getResult(question) {
  return state.results[question.id];
}

function saveResults() {
  localStorage.setItem("maternityQuizResults", JSON.stringify(state.results));
}

function filteredQuestions() {
  return QUESTIONS.filter((q) => {
    const topicOk = state.filterTopic === "All topics" || q.topic === state.filterTopic;
    const chapterOk = state.filterChapter === "All" || String(q.chapter) === state.filterChapter;
    const result = getResult(q);
    const modeOk = state.mode === "all" || (result && !result.correct);
    return topicOk && chapterOk && modeOk;
  });
}

function rebuildOrder(keepCurrent = false) {
  const currentId = state.order[state.index]?.id;
  state.order = filteredQuestions();
  if (keepCurrent && currentId) {
    const nextIndex = state.order.findIndex((q) => q.id === currentId);
    state.index = nextIndex >= 0 ? nextIndex : 0;
  } else {
    state.index = 0;
  }
  state.selected.clear();
  render();
}

function renderFilters() {
  const topics = ["All topics", ...new Set(QUESTIONS.map((q) => q.topic))];
  el.topicFilter.innerHTML = topics.map((topic) => `<option>${escapeHtml(topic)}</option>`).join("");

  const chapters = ["All", ...new Set(QUESTIONS.map((q) => String(q.chapter)))];
  el.chapterGrid.innerHTML = chapters.map((chapter) => (
    `<button type="button" data-chapter="${chapter}" class="${chapter === state.filterChapter ? "active" : ""}">${chapter === "All" ? "All" : `Ch ${chapter}`}</button>`
  )).join("");
}

function renderScore() {
  const answered = QUESTIONS.filter((q) => getResult(q));
  const correct = answered.filter((q) => getResult(q).correct).length;
  el.scoreText.textContent = `${correct} / ${answered.length}`;
  el.answeredText.textContent = `${Math.round((answered.length / QUESTIONS.length) * 100)}%`;
}

function renderEmpty() {
  el.topicText.textContent = "No questions";
  el.questionTitle.textContent = "Nothing matches this filter";
  el.positionText.textContent = "0 of 0";
  el.progressBar.style.width = "0%";
  el.promptText.textContent = "Try switching back to All mode, choosing a different chapter, or resetting your progress.";
  el.choices.innerHTML = "";
  el.feedback.className = "feedback hidden";
  el.checkBtn.disabled = true;
  el.prevBtn.disabled = true;
  el.nextBtn.disabled = true;
}

function render() {
  renderScore();
  document.querySelectorAll("#chapterGrid button").forEach((button) => {
    button.classList.toggle("active", button.dataset.chapter === state.filterChapter);
  });
  el.allMode.classList.toggle("active", state.mode === "all");
  el.missedMode.classList.toggle("active", state.mode === "missed");

  if (!state.order.length) {
    renderEmpty();
    return;
  }

  const q = state.order[state.index];
  const result = getResult(q);
  const multi = isMulti(q);
  const selected = result ? new Set(result.selected) : state.selected;

  el.topicText.textContent = `Chapter ${q.chapter} - ${q.topic}`;
  el.questionTitle.textContent = `Question ${q.number}`;
  el.positionText.textContent = `${state.index + 1} of ${state.order.length}`;
  el.progressBar.style.width = `${((state.index + 1) / state.order.length) * 100}%`;
  el.promptText.textContent = q.prompt;
  el.checkBtn.disabled = !!result || selected.size === 0;
  el.prevBtn.disabled = state.index === 0;
  el.nextBtn.disabled = state.index >= state.order.length - 1;
  el.checkBtn.textContent = result ? "Answered" : "Check answer";

  el.choices.innerHTML = "";
  q.choices.forEach((choice) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.dataset.letter = choice.letter;
    button.innerHTML = `<span class="letter">${choice.letter}</span><span>${escapeHtml(choice.text)}</span>`;
    if (selected.has(choice.letter)) button.classList.add("selected");
    if (result) {
      button.classList.add("disabled");
      const isCorrectChoice = q.answerLetters.includes(choice.letter);
      const wasSelected = result.selected.includes(choice.letter);
      if (isCorrectChoice) button.classList.add("correct");
      if (wasSelected && !isCorrectChoice) button.classList.add("incorrect");
    }
    button.addEventListener("click", () => {
      if (getResult(q)) return;
      if (multi) {
        state.selected.has(choice.letter) ? state.selected.delete(choice.letter) : state.selected.add(choice.letter);
      } else {
        state.selected = new Set([choice.letter]);
      }
      render();
    });
    el.choices.appendChild(button);
  });

  if (result) {
    showFeedback(q, result.correct);
  } else {
    el.feedback.className = "feedback hidden";
  }
}

function showFeedback(q, correct) {
  el.feedback.className = `feedback ${correct ? "correct" : "incorrect"}`;
  el.feedbackTitle.textContent = correct ? "Correct" : "Not quite";
  el.correctAnswer.textContent = `Correct answer: ${q.answer}`;
  el.rationaleText.textContent = q.rationale || "No rationale was extracted for this question.";
}

function checkAnswer() {
  const q = state.order[state.index];
  if (!q || state.selected.size === 0 || getResult(q)) return;
  const selected = [...state.selected].sort();
  const correct = normalizeAnswer(selected) === normalizeAnswer(q.answerLetters);
  state.results[q.id] = { selected, correct };
  saveResults();
  render();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[char]));
}

function shuffleOrder() {
  for (let i = state.order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [state.order[i], state.order[j]] = [state.order[j], state.order[i]];
  }
  state.index = 0;
  state.selected.clear();
  render();
}

el.topicFilter.addEventListener("change", () => {
  state.filterTopic = el.topicFilter.value;
  rebuildOrder();
});

el.chapterGrid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-chapter]");
  if (!button) return;
  state.filterChapter = button.dataset.chapter;
  rebuildOrder();
});

el.allMode.addEventListener("click", () => {
  state.mode = "all";
  rebuildOrder(true);
});

el.missedMode.addEventListener("click", () => {
  state.mode = "missed";
  rebuildOrder();
});

el.resetBtn.addEventListener("click", () => {
  state.results = {};
  saveResults();
  state.selected.clear();
  rebuildOrder(true);
});

el.shuffleBtn.addEventListener("click", shuffleOrder);
el.checkBtn.addEventListener("click", checkAnswer);
el.prevBtn.addEventListener("click", () => {
  state.index = Math.max(0, state.index - 1);
  state.selected.clear();
  render();
});
el.nextBtn.addEventListener("click", () => {
  state.index = Math.min(state.order.length - 1, state.index + 1);
  state.selected.clear();
  render();
});

renderFilters();
rebuildOrder();
