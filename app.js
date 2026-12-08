(() => {
  "use strict";

  // Compatibilité : les tâches de l'ancienne version catraine.tasks.v1 sont récupérées.
  const STORAGE_KEY = "yeeyiam.v1.data";
  const LEGACY_KEY = "catraine.tasks.v1";
  const MAX_TASKS = 10;
  const CIRCUMFERENCE = 2 * Math.PI * 99;

  const $ = (selector) => document.querySelector(selector);
  const form = $("#add-form");
  const input = $("#task-input");
  const list = $("#task-list");
  const emptyState = $("#empty-state");
  const pendingCountEl = $("#pending-count");
  const formHint = $("#form-hint");
  const winsCountEl = $("#wins-count");
  const winsSummary = $("#wins-summary");
  const focusTaskEl = $("#focus-task");
  const timerDisplay = $("#timer-display");
  const timerStatus = $("#timer-status");
  const timerProgress = $("#timer-progress");
  const timerStart = $("#timer-start");
  const timerReset = $("#timer-reset");
  const completeButton = $("#complete-task");
  const timerMessage = $("#timer-message");
  const toast = $("#toast");
  const resetDialog = $("#reset-dialog");

  let data = loadData();
  let selectedTaskId = null;
  let selectedMinutes = 7;
  let remainingSeconds = selectedMinutes * 60;
  let timerInterval = null;
  let endTimestamp = null;
  let toastTimeout = null;

  function safeRead(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.warn("YEEYIAM : impossible de lire les données locales.", error);
      return null;
    }
  }

  function loadData() {
    const current = safeRead(STORAGE_KEY);
    if (current && Array.isArray(current.tasks) && Array.isArray(current.wins)) {
      return current;
    }

    const legacy = safeRead(LEGACY_KEY);
    const migratedTasks = Array.isArray(legacy)
      ? legacy.filter((item) => item && typeof item.text === "string").map((item) => ({
          id: makeId(),
          text: item.text.slice(0, 120),
          createdAt: Number(item.createdAt) || Date.now(),
          done: Boolean(item.done)
        }))
      : [];

    const wins = migratedTasks.filter((task) => task.done).map((task) => ({
      id: makeId(),
      text: task.text,
      completedAt: Date.now()
    }));
    const tasks = migratedTasks.filter((task) => !task.done).slice(0, MAX_TASKS);

    const migrated = { tasks, wins };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch (error) {
      console.warn("YEEYIAM : migration locale impossible.", error);
    }
    return migrated;
  }

  function makeId() {
    return (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      showToast("La sauvegarde locale a échoué. Vérifiez l'espace disponible dans votre navigateur.");
      console.error(error);
      return false;
    }
  }

  function escapeText(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    }[char]));
  }

  function formatAge(timestamp) {
    const days = Math.max(0, Math.floor((Date.now() - timestamp) / 86400000));
    if (days === 0) return "Ajouté aujourd'hui";
    if (days === 1) return "Depuis hier";
    return `Depuis ${days} jours`;
  }

  function renderTasks() {
    list.innerHTML = "";
    data.tasks.forEach((task) => {
      const item = document.createElement("li");
      item.className = "task-item";
      item.innerHTML = `
        <button class="task-check" type="button" aria-label="Marquer ${escapeText(task.text)} comme accompli" title="Marquer comme accompli">✓</button>
        <div class="task-content">
          <span class="task-name">${escapeText(task.text)}</span>
          <span class="task-age">${formatAge(task.createdAt)}</span>
        </div>
        <div class="task-actions">
          <button class="task-start" type="button">Je commence</button>
          <button class="task-delete" type="button" aria-label="Supprimer cette tâche" title="Supprimer">×</button>
        </div>`;
      item.querySelector(".task-check").addEventListener("click", () => completeTask(task.id));
      item.querySelector(".task-start").addEventListener("click", () => selectTask(task.id));
      item.querySelector(".task-delete").addEventListener("click", () => deleteTask(task.id));
      list.appendChild(item);
    });

    const pending = data.tasks.length;
    pendingCountEl.textContent = String(pending);
    emptyState.classList.toggle("is-hidden", pending > 0);
    const isFull = pending >= MAX_TASKS;
    input.disabled = isFull;
    form.querySelector("button").disabled = isFull;
    input.placeholder = isFull ? "Votre liste est pleine : faites un premier pas." : "Ex. : prendre ce rendez-vous…";
    formHint.textContent = isFull
      ? "Dix choses en attente, c'est déjà beaucoup. Libérez une place en accomplissant une tâche."
      : `${MAX_TASKS - pending} place${MAX_TASKS - pending > 1 ? "s" : ""} disponible${MAX_TASKS - pending > 1 ? "s" : ""} dans votre liste.`;
  }

  function renderWins() {
    winsCountEl.textContent = String(data.wins.length);
    if (data.wins.length === 0) {
      winsSummary.textContent = "Vos actions accomplies apparaîtront ici. Chaque petit pas compte.";
    } else {
      const latest = data.wins[0];
      winsSummary.textContent = `Dernière victoire : « ${latest.text} ». Continuez à votre rythme.`;
    }
  }

  function render() {
    renderTasks();
    renderWins();
  }

  function addTask(text) {
    const clean = text.trim();
    if (!clean) return;
    if (data.tasks.length >= MAX_TASKS) {
      showToast("Votre liste contient déjà 10 tâches. Commencez par l'une d'elles.");
      return;
    }
    data.tasks.unshift({ id: makeId(), text: clean, createdAt: Date.now() });
    saveData();
    render();
    showToast("C'est noté. Vous venez de faire un premier pas.");
  }

  function selectTask(id) {
    const task = data.tasks.find((item) => item.id === id);
    if (!task) return;
    selectedTaskId = id;
    focusTaskEl.textContent = task.text;
    completeButton.disabled = false;
    timerMessage.textContent = "Choisissez votre durée. Sept minutes suffisent pour démarrer.";
    document.querySelector(".focus-panel").scrollIntoView({ behavior: "smooth", block: "nearest" });
    showToast("Votre tâche est prête. À vous de jouer.");
  }

  function completeTask(id) {
    const index = data.tasks.findIndex((task) => task.id === id);
    if (index === -1) return;
    const [task] = data.tasks.splice(index, 1);
    data.wins.unshift({ id: makeId(), text: task.text, completedAt: Date.now() });
    if (selectedTaskId === id) clearSelectedTask();
    saveData();
    render();
    showToast("Une petite victoire de plus. Bravo !");
  }

  function deleteTask(id) {
    data.tasks = data.tasks.filter((task) => task.id !== id);
    if (selectedTaskId === id) clearSelectedTask();
    saveData();
    render();
  }

  function clearSelectedTask() {
    selectedTaskId = null;
    focusTaskEl.textContent = "Choisissez une tâche dans votre liste.";
    completeButton.disabled = true;
    stopTimer();
    selectedMinutes = 7;
    remainingSeconds = 7 * 60;
    updateTimerDisplay();
    timerMessage.textContent = "Pas de pression. Le plus important, c'est d'avoir commencé.";
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => toast.classList.remove("is-visible"), 2800);
  }

  function updateTimerDisplay() {
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;
    timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    const progress = 1 - remainingSeconds / (selectedMinutes * 60);
    timerProgress.style.strokeDasharray = String(CIRCUMFERENCE);
    timerProgress.style.strokeDashoffset = String(CIRCUMFERENCE * progress);
  }

  function setTimerStatus(status) {
    timerStatus.textContent = status;
  }

  function chooseDuration(minutes) {
    if (timerInterval) return;
    selectedMinutes = minutes;
    remainingSeconds = minutes * 60;
    document.querySelectorAll(".duration-option").forEach((button) => {
      const active = Number(button.dataset.minutes) === minutes;
      button.classList.toggle("is-selected", active);
      button.setAttribute("aria-pressed", String(active));
    });
    setTimerStatus("PRÊT QUAND VOUS L'ÊTES");
    timerStart.textContent = "Commencer";
    updateTimerDisplay();
  }

  function tick() {
    remainingSeconds = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
    updateTimerDisplay();
    if (remainingSeconds <= 0) {
      stopTimer();
      setTimerStatus("SESSION TERMINÉE");
      timerStart.textContent = "Recommencer";
      timerMessage.textContent = "Bravo pour ce temps accordé à votre tâche. Souhaitez-vous valider votre avancée ?";
      showToast("Votre session est terminée. Beau travail !");
    }
  }

  function startTimer() {
    if (!selectedTaskId) {
      showToast("Choisissez d'abord une tâche dans votre liste.");
      return;
    }
    if (timerInterval) {
      stopTimer();
      timerStart.textContent = "Reprendre";
      setTimerStatus("PAUSE");
      timerMessage.textContent = "Vous pouvez reprendre quand vous êtes prêt.";
      return;
    }
    if (remainingSeconds <= 0) remainingSeconds = selectedMinutes * 60;
    endTimestamp = Date.now() + remainingSeconds * 1000;
    timerInterval = window.setInterval(tick, 250);
    timerStart.textContent = "Mettre en pause";
    setTimerStatus("VOUS ÊTES EN TRAIN D'AVANCER");
    timerMessage.textContent = "Une chose à la fois. Restez avec votre tâche.";
  }

  function stopTimer() {
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = null;
  }

  function resetTimer() {
    stopTimer();
    remainingSeconds = selectedMinutes * 60;
    timerStart.textContent = "Commencer";
    setTimerStatus("PRÊT QUAND VOUS L'ÊTES");
    updateTimerDisplay();
    timerMessage.textContent = selectedTaskId
      ? "Votre session est prête. Commencez quand vous le souhaitez."
      : "Pas de pression. Le plus important, c'est d'avoir commencé.";
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    addTask(input.value);
    input.value = "";
    input.focus();
  });

  document.querySelectorAll(".duration-option").forEach((button) => {
    button.addEventListener("click", () => chooseDuration(Number(button.dataset.minutes)));
  });
  timerStart.addEventListener("click", startTimer);
  timerReset.addEventListener("click", resetTimer);
  completeButton.addEventListener("click", () => {
    if (selectedTaskId) completeTask(selectedTaskId);
  });

  $("#reset-all").addEventListener("click", () => {
    if (typeof resetDialog.showModal === "function") resetDialog.showModal();
    else if (window.confirm("Effacer toutes les tâches et victoires enregistrées sur cet appareil ?")) {
      data = { tasks: [], wins: [] };
      clearSelectedTask();
      saveData();
      render();
    }
  });

  $("#confirm-reset").addEventListener("click", (event) => {
    event.preventDefault();
    data = { tasks: [], wins: [] };
    clearSelectedTask();
    saveData();
    render();
    resetDialog.close();
    showToast("Votre espace a été réinitialisé.");
  });

  resetDialog.addEventListener("click", (event) => {
    if (event.target === resetDialog) resetDialog.close();
  });

  // Synchronise l'affichage si l'utilisateur revient dans l'onglet après une pause.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && timerInterval) tick();
  });

  render();
  updateTimerDisplay();
})();
