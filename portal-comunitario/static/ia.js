(function () {
  "use strict";

  const messagesEl = document.getElementById("ia-messages");
  const welcomeEl = document.getElementById("ia-welcome");
  const formEl = document.getElementById("ia-form");
  const inputEl = document.getElementById("ia-input");
  const sendBtn = document.getElementById("ia-send-btn");
  const stopBtn = document.getElementById("ia-stop-btn");
  const resetBtn = document.getElementById("ia-reset-btn");
  const modelSelect = document.getElementById("ia-model");
  const statusEl = document.getElementById("ia-status");
  const alertEl = document.getElementById("ia-alert");

  if (!formEl || !messagesEl) return;

  // Historial temporal exclusivamente en memoria del navegador (sin persistencia en servidor)
  let history = [];
  let controller = null;
  let isGenerating = false;

  function showAlert(msg, type) {
    alertEl.textContent = msg;
    alertEl.className = "alert show " + (type || "error");
  }

  function clearAlert() {
    alertEl.classList.remove("show");
  }

  function setGenerating(active) {
    isGenerating = active;
    sendBtn.disabled = active;
    inputEl.disabled = active;
    stopBtn.classList.toggle("ia-hidden", !active);
    statusEl.textContent = active ? "Generando respuesta..." : "Listo";
  }

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function appendBubble(role, text) {
    if (welcomeEl) welcomeEl.style.display = "none";

    const row = document.createElement("div");
    row.className = "ia-row ia-row-" + role;

    const bubble = document.createElement("div");
    bubble.className = "ia-bubble ia-bubble-" + role;

    const label = document.createElement("div");
    label.className = "ia-bubble-label";
    label.textContent = role === "user" ? "Tú" : "Asistente IA";

    const body = document.createElement("div");
    body.className = "ia-bubble-text";
    body.textContent = text;

    bubble.appendChild(label);
    bubble.appendChild(body);
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    scrollToBottom();
    return body;
  }

  async function loadModels() {
    const defaultModel = modelSelect.getAttribute("data-default") || "qwen2.5:1.5b";
    try {
      const res = await fetch("/api/ia/models", { cache: "no-store" });
      if (!res.ok) throw new Error("models error");
      const data = await res.json();
      if (data.status !== "ok" || !data.models || !data.models.length) {
        statusEl.textContent = "Sin modelos cargados en Ollama";
        showAlert("No se encontraron modelos descargados en Ollama. Ejecuta ./scripts/pull-ollama-model.sh en el servidor.", "error");
        return;
      }
      modelSelect.innerHTML = "";
      data.models.forEach(function (name) {
        const opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        if (name === data.default_model || name === defaultModel) {
          opt.selected = true;
        }
        modelSelect.appendChild(opt);
      });
      statusEl.textContent = "Conectado al motor local";
    } catch (_) {
      statusEl.textContent = "Motor local no disponible";
      showAlert("No se pudo consultar Ollama. Verifica que el contenedor intranet-ollama esté activo.", "error");
    }
  }

  async function sendMessage(text) {
    const prompt = (text || "").trim();
    if (!prompt || isGenerating) return;

    clearAlert();
    history.push({ role: "user", content: prompt });
    appendBubble("user", prompt);

    const assistantTextEl = appendBubble("assistant", "");
    assistantTextEl.classList.add("ia-streaming");

    inputEl.value = "";
    setGenerating(true);
    controller = new AbortController();

    let fullReply = "";

    try {
      const res = await fetch("/api/ia/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: modelSelect.value,
          messages: history,
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error("Error de respuesta del servidor local (" + res.status + ")");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const result = await reader.read();
        if (result.done) break;
        buffer += decoder.decode(result.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue;
          let obj;
          try {
            obj = JSON.parse(line);
          } catch (_) {
            continue;
          }
          if (obj.error) {
            showAlert(obj.error, "error");
            break;
          }
          if (obj.token) {
            fullReply += obj.token;
            assistantTextEl.textContent = fullReply;
            scrollToBottom();
          }
        }
      }

      if (fullReply.trim()) {
        history.push({ role: "assistant", content: fullReply });
      } else if (!alertEl.classList.contains("show")) {
        assistantTextEl.textContent = "(Sin respuesta generada)";
      }
    } catch (err) {
      if (err && err.name === "AbortError") {
        if (fullReply.trim()) {
          history.push({ role: "assistant", content: fullReply });
        } else {
          assistantTextEl.textContent = "(Generación detenida)";
        }
      } else {
        showAlert("Error al comunicarse con el asistente local. Intenta nuevamente.", "error");
        if (!fullReply) assistantTextEl.textContent = "(Error de conexión)";
      }
    } finally {
      assistantTextEl.classList.remove("ia-streaming");
      controller = null;
      setGenerating(false);
      inputEl.focus();
    }
  }

  formEl.addEventListener("submit", function (e) {
    e.preventDefault();
    sendMessage(inputEl.value);
  });

  // Enviar con Enter (Shift+Enter para salto de línea en teclado físico)
  inputEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputEl.value);
    }
  });

  stopBtn.addEventListener("click", function () {
    if (controller) controller.abort();
  });

  resetBtn.addEventListener("click", function () {
    if (controller) controller.abort();
    history = [];
    clearAlert();
    const rows = messagesEl.querySelectorAll(".ia-row");
    rows.forEach(function (r) { r.remove(); });
    if (welcomeEl) welcomeEl.style.display = "block";
    statusEl.textContent = "Conversación reiniciada";
    inputEl.value = "";
    inputEl.focus();
  });

  document.querySelectorAll(".ia-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      const prompt = chip.getAttribute("data-prompt");
      if (prompt) sendMessage(prompt);
    });
  });

  loadModels();
})();
