document.addEventListener("DOMContentLoaded", () => {

  const form = document.getElementById("generator-form");
  const generateBtn = document.getElementById("generate-btn");
  const statusEl = document.getElementById("status");
  const emptyState = document.getElementById("empty-state");
  const deckEl = document.getElementById("deck");
  const apiKeyInput = document.getElementById("api-key");
  const rememberCheckbox = document.getElementById("remember-key");

  const STORAGE_KEY = "deskside_gemini_key";
  const MODEL = "gemini-flash-latest";

  // Restore a remembered key, if there is one
  const savedKey = localStorage.getItem(STORAGE_KEY);
  if (savedKey) {
    apiKeyInput.value = savedKey;
    rememberCheckbox.checked = true;
  }

  function buildPrompt(role, stack, level, count) {
    return `You are an experienced technical interviewer.
Write ${count} interview questions for a ${level} candidate applying for a "${role}" role, focused on these skills: ${stack}.
Vary the categories sensibly (e.g. core language/framework knowledge, problem solving, project design, behavioral).
Return ONLY raw JSON — a single array, no markdown fences, no commentary — where every item has exactly this shape:
{"category": "short label", "question": "the interview question", "answer": "a clear, complete model answer in 3-5 sentences"}`;
  }

  async function generateQuestions(apiKey, promptText) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    const data = await response.json();
    console.log("Raw API response:", data);

    if (!response.ok) {
      const message = data?.error?.message || `Request failed (${response.status})`;
      throw new Error(message);
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Gemini didn't return any content.");
    }

    const cleaned = rawText.replace(/```json|```/g, "").trim();
    return JSON.parse(cleaned);
  }
  function getCategoryColor(category) {
  const palette = ["#2B6E68", "#9C7A2E", "#4C5FD6", "#C0603E", "#7A5AC9", "#4A7FA0"];
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = category.charCodeAt(i) + ((hash << 5) - hash);
  }
  return palette[Math.abs(hash) % palette.length];
}

function getCategoryIcon(category) {
  const c = category.toLowerCase();
  if (c.includes("react")) return "⚛️";
  if (c.includes("javascript") || c.includes("js")) return "🟨";
  if (c.includes("css") || c.includes("design") || c.includes("ui")) return "🎨";
  if (c.includes("system")) return "🏗️";
  if (c.includes("behavioral")) return "💬";
  if (c.includes("problem")) return "🧩";
  if (c.includes("algorithm") || c.includes("data structure")) return "🔢";
  if (c.includes("api") || c.includes("backend") || c.includes("database")) return "🗄️";
  if (c.includes("testing")) return "🧪";
  if (c.includes("performance")) return "⚡";
  return "📌";
}
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
function renderDeck(questions) {
  deckEl.innerHTML = "";

  questions.forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "card";

    const answerId = `answer-${index}`;

    card.innerHTML = `
      <div class="card-tag">${index + 1}</div>
      <span class="card-category" style="color:${getCategoryColor(item.category || "General")}">
  <span class="category-icon">${getCategoryIcon(item.category || "General")}</span>
  ${escapeHtml(item.category || "General")}
</span>
      <h3 class="card-question">${item.question || ""}</h3>
      <button class="reveal-btn" aria-expanded="false" aria-controls="${answerId}">Show model answer</button>
      <div class="card-answer" id="${answerId}">${item.answer || ""}</div>
    `;

    const button = card.querySelector(".reveal-btn");
    const answerBox = card.querySelector(".card-answer");

    button.addEventListener("click", () => {
      const isOpen = answerBox.classList.toggle("open");
      button.setAttribute("aria-expanded", String(isOpen));
      button.textContent = isOpen ? "Hide model answer" : "Show model answer";
    });

    deckEl.appendChild(card);
  });

  deckEl.hidden = false;
  emptyState.hidden = true;
  const dotsEl = document.getElementById("progress-dots");
  dotsEl.innerHTML = "";
  dotsEl.hidden = false;

  const cards = deckEl.querySelectorAll(".card");
  cards.forEach((cardNode, i) => {
    const dot = document.createElement("button");
    dot.className = "progress-dot";
    dot.setAttribute("aria-label", `Jump to card ${i + 1}`);
    dot.addEventListener("click", () => {
      cardNode.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    dotsEl.appendChild(dot);
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const index = Array.from(cards).indexOf(entry.target);
      if (entry.isIntersecting && index !== -1) {
        dotsEl.querySelectorAll(".progress-dot").forEach((d, i) => {
          d.classList.toggle("active", i === index);
        });
      }
    });
  }, { threshold: 0.5 });

  cards.forEach((cardNode) => observer.observe(cardNode));
}
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const role = document.getElementById("role").value.trim();
    const stack = document.getElementById("stack").value.trim();
    const level = document.getElementById("level").value;
    const count = document.getElementById("count").value;
    const apiKey = apiKeyInput.value.trim();

    if (rememberCheckbox.checked) {
      localStorage.setItem(STORAGE_KEY, apiKey);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }

    generateBtn.disabled = true;
    const loadingPhrases = ["Reading the role...", "Drafting questions...", "Writing model answers...", "Almost ready..."];
let phraseIndex = 0;
generateBtn.querySelector(".btn-label").textContent = loadingPhrases[0];
const loadingInterval = setInterval(() => {
  phraseIndex = (phraseIndex + 1) % loadingPhrases.length;
  generateBtn.querySelector(".btn-label").textContent = loadingPhrases[phraseIndex];
}, 1200);
    try {
      const prompt = buildPrompt(role, stack, level, count);
      const questions = await generateQuestions(apiKey, prompt);
      renderDeck(questions);
    } catch (err) {
  console.error("Something went wrong:", err.message);
  statusEl.hidden = false;
  statusEl.className = "status error";
  statusEl.textContent = err.message || "Something went wrong. Please try again.";
}
 finally {
  clearInterval(loadingInterval);
  generateBtn.disabled = false;
  generateBtn.querySelector(".btn-label").textContent = "Generate deck";
}
  });

});