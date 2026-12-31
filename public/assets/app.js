"use strict";

const pageIds = ["accueil", "services", "boutique", "labels", "contact"];
const navLinks = [...document.querySelectorAll(".tabs a")];
const pages = pageIds.map((id) => document.getElementById(id));

function routeToPage() {
  const requested = window.location.hash.slice(1);
  const pageId = pageIds.includes(requested) ? requested : "accueil";
  pages.forEach((page) => { page.hidden = page.id !== pageId; });
  navLinks.forEach((link) => {
    if (link.hash === `#${pageId}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  window.scrollTo({ top: 0, behavior: "auto" });
}

window.addEventListener("hashchange", routeToPage);
routeToPage();

const mobileMenuToggle = document.getElementById("mobile-menu-toggle");
const primaryTabs = document.getElementById("primary-tabs");
mobileMenuToggle?.addEventListener("click", () => {
  const opening = mobileMenuToggle.getAttribute("aria-expanded") !== "true";
  mobileMenuToggle.setAttribute("aria-expanded", String(opening));
  mobileMenuToggle.textContent = opening ? "FERMER" : "MENU";
  primaryTabs?.classList.toggle("is-open", opening);
});
primaryTabs?.addEventListener("click", (event) => {
  if (event.target instanceof Element && event.target.closest("a")) {
    mobileMenuToggle?.setAttribute("aria-expanded", "false");
    mobileMenuToggle && (mobileMenuToggle.textContent = "MENU");
    primaryTabs.classList.remove("is-open");
  }
});

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revealObserver = !prefersReducedMotion && "IntersectionObserver" in window
  ? new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.remove("motion-pending");
      entry.target.classList.add("motion-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" })
  : null;

function prepareReveal(element) {
  if (!revealObserver) return;
  element.classList.add("motion-pending");
  revealObserver.observe(element);
}

document.querySelectorAll(".service-item").forEach(prepareReveal);

const loginDialog = document.getElementById("login-dialog");
const openLogin = document.getElementById("open-login");
const closeLogin = document.getElementById("close-login");
const loginForm = document.getElementById("login-form");
const loginStatus = document.getElementById("login-status");

openLogin?.addEventListener("click", () => {
  if (typeof loginDialog?.showModal === "function") loginDialog.showModal();
});
closeLogin?.addEventListener("click", () => loginDialog?.close());
loginDialog?.addEventListener("click", (event) => {
  if (event.target === loginDialog) loginDialog.close();
});

const canvas = document.getElementById("tag-canvas");
const context = canvas.getContext("2d");
const strokes = [];
let currentStroke = null;
let cssWidth = 0;
let cssHeight = 0;
let keyboardFocused = false;
const keyboardCursor = { x: 0, y: 0 };
const inkColors = ["#282a2b", "#fffaf2", "#66696a"];
const MAX_STROKES = 100;
const MAX_POINTS_PER_STROKE = 4000;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height || (rect.width === cssWidth && rect.height === cssHeight)) return;
  cssWidth = rect.width;
  cssHeight = rect.height;
  keyboardCursor.x = Math.min(keyboardCursor.x, cssWidth);
  keyboardCursor.y = Math.min(keyboardCursor.y, cssHeight);
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssWidth * ratio);
  canvas.height = Math.round(cssHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  redrawStrokes();
}

function drawStroke(stroke) {
  if (stroke.points.length < 1) return;
  context.strokeStyle = stroke.color;
  context.fillStyle = stroke.color;
  context.lineWidth = stroke.width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(stroke.points[0].x, stroke.points[0].y);
  for (const point of stroke.points.slice(1)) context.lineTo(point.x, point.y);
  if (stroke.points.length === 1) {
    context.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
    context.fill();
  } else {
    context.stroke();
  }
}

function drawStrokeSegment(stroke, start, end) {
  context.strokeStyle = stroke.color;
  context.lineWidth = stroke.width;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(start.x, start.y);
  context.lineTo(end.x, end.y);
  context.stroke();
}

function redrawStrokes() {
  context.clearRect(0, 0, cssWidth, cssHeight);
  strokes.forEach(drawStroke);
  if (keyboardFocused) drawKeyboardCursor();
}

function drawKeyboardCursor() {
  const { x, y } = keyboardCursor;
  context.save();
  context.strokeStyle = "#faf9f5";
  context.lineWidth = 2;
  context.setLineDash([3, 3]);
  context.beginPath();
  context.moveTo(x - 9, y);
  context.lineTo(x + 9, y);
  context.moveTo(x, y - 9);
  context.lineTo(x, y + 9);
  context.stroke();
  context.restore();
}

function pointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 && event.pointerType === "mouse") return;
  if (strokes.length >= MAX_STROKES) strokes.shift();
  currentStroke = {
    color: inkColors[strokes.length % inkColors.length],
    width: event.pointerType === "touch" ? 5 : 4,
    points: [pointFromEvent(event)]
  };
  strokes.push(currentStroke);
  canvas.setPointerCapture(event.pointerId);
  redrawStrokes();
});

canvas.addEventListener("pointermove", (event) => {
  if (!currentStroke || !canvas.hasPointerCapture(event.pointerId)) return;
  if (currentStroke.points.length >= MAX_POINTS_PER_STROKE) return;
  const next = pointFromEvent(event);
  const previous = currentStroke.points[currentStroke.points.length - 1];
  currentStroke.points.push(next);
  drawStrokeSegment(currentStroke, previous, next);
});

function finishStroke(event) {
  if (currentStroke && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  currentStroke = null;
}
canvas.addEventListener("pointerup", finishStroke);
canvas.addEventListener("pointercancel", finishStroke);
new ResizeObserver(resizeCanvas).observe(canvas);
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
keyboardCursor.x = cssWidth / 2;
keyboardCursor.y = cssHeight / 2;
canvas.addEventListener("focus", () => {
  keyboardFocused = true;
  redrawStrokes();
});
canvas.addEventListener("blur", () => {
  keyboardFocused = false;
  redrawStrokes();
});

canvas.addEventListener("keydown", (event) => {
  const movement = 18;
  const directions = {
    ArrowUp: [0, -movement],
    ArrowDown: [0, movement],
    ArrowLeft: [-movement, 0],
    ArrowRight: [movement, 0]
  };
  if (directions[event.key]) {
    event.preventDefault();
    keyboardCursor.x = Math.min(cssWidth, Math.max(0, keyboardCursor.x + directions[event.key][0]));
    keyboardCursor.y = Math.min(cssHeight, Math.max(0, keyboardCursor.y + directions[event.key][1]));
    redrawStrokes();
    return;
  }
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    currentStroke = {
      color: inkColors[strokes.length % inkColors.length],
      width: 5,
      points: [{ ...keyboardCursor }]
    };
    strokes.push(currentStroke);
    currentStroke = null;
    redrawStrokes();
  }
});

document.getElementById("clear-wall").addEventListener("click", () => {
  strokes.length = 0;
  currentStroke = null;
  redrawStrokes();
});

const galleryItems = [
  { title: "Affiche en mouvement", category: "Affiche", word: "BOUGE", height: 390, colors: ["#393c3e", "#f06b2d", "#f0efea"] },
  { title: "Lettrage libre", category: "Typographie", word: "TAPÉ", height: 270, colors: ["#f0efea", "#d94f17", "#393c3e"] },
  { title: "Formes en ville", category: "Exploration", word: "ABJ", height: 320, colors: ["#66696a", "#f06b2d", "#faf9f5"] },
  { title: "Vibrations", category: "Motion", word: "PLAY", height: 250, colors: ["#d94f17", "#232526", "#f0efea"] },
  { title: "Tracé spontané", category: "Typographie", word: "IDÉE", height: 340, colors: ["#c9c9c5", "#232526", "#f06b2d"] },
  { title: "Composition brute", category: "Exploration", word: "CRÉER", height: 260, colors: ["#232526", "#f06b2d", "#deded9"] },
  { title: "Hors cadre", category: "Affiche", word: "LIBRE", height: 310, colors: ["#f06b2d", "#deded9", "#393c3e"] },
  { title: "Trait continu", category: "Motion", word: "ENCORE", height: 245, colors: ["#deded9", "#66696a", "#d94f17"] }
];
const galleryGrid = document.getElementById("gallery-grid");
const searchInput = document.getElementById("gallery-search");
const emptyState = document.getElementById("empty-state");
const categories = ["Tout", ...new Set(galleryItems.map((item) => item.category))];
let activeCategory = "Tout";

function createArtwork(item, index) {
  const canvasElement = document.createElement("canvas");
  canvasElement.className = "artwork";
  canvasElement.width = 540;
  canvasElement.height = item.height;
  canvasElement.setAttribute("aria-hidden", "true");
  const art = canvasElement.getContext("2d");
  const [base, accent, light] = item.colors;
  art.fillStyle = base;
  art.fillRect(0, 0, canvasElement.width, canvasElement.height);

  for (let shape = 0; shape < 8; shape += 1) {
    const x = (shape * 97 + index * 31) % canvasElement.width;
    const y = (shape * 67 + index * 43) % canvasElement.height;
    art.strokeStyle = shape % 2 ? accent : light;
    art.lineWidth = 4 + (shape % 3) * 5;
    art.beginPath();
    if (shape % 3 === 0) {
      art.arc(x, y, 18 + shape * 5, 0, Math.PI * 1.7);
    } else {
      art.moveTo(x, y);
      art.bezierCurveTo(canvasElement.width - x, y + 34, x + 36, canvasElement.height - y, canvasElement.width - x, canvasElement.height - y);
    }
    art.stroke();
  }

  art.save();
  art.translate(canvasElement.width / 2, canvasElement.height / 2);
  art.rotate(index % 2 ? -0.07 : 0.06);
  art.textAlign = "center";
  art.textBaseline = "middle";
  art.font = `900 ${Math.min(96, canvasElement.width / (item.word.length * 0.72))}px Arial Black, Arial, sans-serif`;
  art.lineWidth = 9;
  art.strokeStyle = base;
  art.strokeText(item.word, 0, 0, canvasElement.width - 30);
  art.fillStyle = light;
  art.fillText(item.word, 0, 0, canvasElement.width - 30);
  art.restore();
  return canvasElement;
}

function renderGallery() {
  const query = searchInput.value.trim().toLocaleLowerCase("fr");
  let visibleCount = 0;
  [...galleryGrid.children].forEach((card) => {
    const matchesText = card.dataset.search.includes(query);
    const matchesCategory = activeCategory === "Tout" || card.dataset.category === activeCategory;
    card.hidden = !(matchesText && matchesCategory);
    if (!card.hidden) visibleCount += 1;
  });
  emptyState.hidden = visibleCount > 0;
}

function setCategory(category, button) {
  activeCategory = category;
  document.querySelectorAll(".filter-button").forEach((filterButton) => {
    filterButton.setAttribute("aria-pressed", String(filterButton === button));
  });
  renderGallery();
}

galleryItems.forEach((item, index) => {
  const figure = document.createElement("figure");
  figure.className = "gallery-card";
  figure.dataset.category = item.category;
  figure.dataset.search = `${item.title} ${item.category} ${item.word}`.toLocaleLowerCase("fr");
  figure.append(createArtwork(item, index));
  const caption = document.createElement("figcaption");
  const title = document.createElement("span");
  title.textContent = item.title;
  const category = document.createElement("span");
  category.textContent = item.category;
  caption.append(title, category);
  figure.append(caption);
  galleryGrid.append(figure);
  prepareReveal(figure);
});

categories.forEach((category, index) => {
  const button = document.createElement("button");
  button.className = "filter-button";
  button.type = "button";
  button.textContent = category;
  button.setAttribute("aria-pressed", String(index === 0));
  button.addEventListener("click", () => setCategory(category, button));
  document.getElementById("gallery-filters").append(button);
});
searchInput.addEventListener("input", renderGallery);

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    searchInput.focus();
  }
});

const projectForm = document.getElementById("project-form");
const formStatus = document.getElementById("form-status");
projectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!projectForm.reportValidity()) return;

  const endpoint = document.documentElement.dataset.contactEndpoint.trim();
  if (!endpoint) {
    formStatus.textContent = "Le formulaire n’est pas encore relié à l’hébergeur PHP.";
    return;
  }

  const data = new FormData(projectForm);
  const payload = {
    name: data.get("name"),
    email: data.get("email"),
    phone: data.get("phone"),
    profile: data.get("profile"),
    subject: data.get("subject"),
    service: data.get("profile"),
    message: data.get("message"),
    company_website: data.get("company_website")
  };
  const submitButton = projectForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  formStatus.textContent = "Envoi en cours…";
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "L’envoi a échoué. Réessaie plus tard.");
    formStatus.textContent = result.message;
    projectForm.reset();
  } catch (error) {
    formStatus.textContent = error instanceof TypeError
      ? "Le serveur de contact est inaccessible. Vérifie ta connexion et réessaie."
      : error.message;
  } finally {
    submitButton.disabled = false;
  }
});
