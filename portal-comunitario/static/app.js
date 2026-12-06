(function () {
  "use strict";

  const ALIAS_KEY = "sumapaz_alias";

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getSavedAlias() {
    try {
      return localStorage.getItem(ALIAS_KEY) || "";
    } catch (_) {
      return "";
    }
  }

  function saveAlias(alias) {
    try {
      if (alias) localStorage.setItem(ALIAS_KEY, alias);
    } catch (_) {
      // Ignorar si el navegador del portal cautivo bloquea localStorage
    }
  }

  // Indicador de estado de red local en el portal principal
  function initHealthIndicator() {
    const dot = document.getElementById("net-status-dot");
    const text = document.getElementById("net-status-text");
    if (!dot || !text) return;

    async function check() {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (!res.ok) throw new Error("status");
        const data = await res.json();
        dot.classList.remove("offline");
        text.textContent = "Red local activa · 100 % sin Internet (" + (data.hora_local || "en línea") + ")";
      } catch (_) {
        dot.classList.add("offline");
        text.textContent = "Sin respuesta del servidor local · Verifica tu conexión Wi-Fi";
      }
    }

    check();
    setInterval(check, 15000);
  }

  // Lógica de /comunidad (Anuncios + Chat Local)
  function initComunidad() {
    const tabs = document.querySelectorAll(".tab-btn");
    if (!tabs.length) return;

    const panels = {
      anuncios: document.getElementById("panel-anuncios"),
      chat: document.getElementById("panel-chat"),
    };

    const aliasAnuncioInput = document.getElementById("anuncio-alias");
    const aliasChatInput = document.getElementById("chat-alias");
    const saved = getSavedAlias();
    if (saved) {
      if (aliasAnuncioInput) aliasAnuncioInput.value = saved;
      if (aliasChatInput) aliasChatInput.value = saved;
    }

    let currentTab = "anuncios";
    let currentCategory = "Todas";
    let lastChatId = 0;
    let chatTimer = null;
    let pendingDelete = null;

    // Cambio de pestañas
    tabs.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = btn.getAttribute("data-tab");
        currentTab = target;
        tabs.forEach(function (b) {
          b.classList.toggle("active", b === btn);
          b.setAttribute("aria-selected", b === btn ? "true" : "false");
        });
        Object.keys(panels).forEach(function (key) {
          if (panels[key]) panels[key].classList.toggle("active", key === target);
        });
        if (target === "chat") {
          loadChat(false);
          startChatPolling();
        } else {
          stopChatPolling();
          loadAnuncios();
        }
      });
    });

    // Filtros de categoría
    const filterButtons = document.querySelectorAll(".filter-pill");
    filterButtons.forEach(function (pill) {
      pill.addEventListener("click", function () {
        currentCategory = pill.getAttribute("data-cat") || "Todas";
        filterButtons.forEach(function (p) {
          p.classList.toggle("active", p === pill);
        });
        loadAnuncios();
      });
    });

    // Utilidad de alertas
    function showAlert(id, msg, type) {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = msg;
      el.className = "alert show " + (type || "ok");
      setTimeout(function () {
        el.classList.remove("show");
      }, 4500);
    }

    // Cargar anuncios
    async function loadAnuncios() {
      const container = document.getElementById("anuncios-list");
      if (!container) return;
      try {
        const qs = currentCategory && currentCategory !== "Todas"
          ? "?categoria=" + encodeURIComponent(currentCategory)
          : "";
        const res = await fetch("/api/anuncios" + qs, { cache: "no-store" });
        if (!res.ok) throw new Error("Error cargando anuncios");
        const items = await res.json();

        if (!items.length) {
          container.innerHTML = '<div class="empty-state">No hay anuncios en esta categoría todavía.</div>';
          return;
        }

        container.innerHTML = items.map(function (item) {
          const catClass = "cat-" + item.categoria.replace(/\s+/g, "");
          return (
            '<article class="anuncio-card ' + escapeHtml(catClass) + '">' +
              '<div class="anuncio-meta">' +
                '<div>' +
                  '<span class="anuncio-author">' + escapeHtml(item.alias) + '</span> ' +
                  '<span class="anuncio-date">· ' + escapeHtml(item.creado_en) + '</span>' +
                '</div>' +
                '<span class="badge ' + escapeHtml(catClass) + '">' + escapeHtml(item.categoria) + '</span>' +
              '</div>' +
              '<p class="anuncio-body">' + escapeHtml(item.mensaje) + '</p>' +
              '<div class="anuncio-actions">' +
                '<button type="button" class="btn-ghost-danger" data-delete-type="anuncio" data-delete-id="' + item.id + '">' +
                  'Eliminar (PIN)' +
                '</button>' +
              '</div>' +
            '</article>'
          );
        }).join("");
      } catch (_) {
        container.innerHTML = '<div class="empty-state">No se pudieron cargar los anuncios. Intenta de nuevo.</div>';
      }
    }

    // Publicar anuncio
    const anuncioForm = document.getElementById("anuncio-form");
    if (anuncioForm) {
      anuncioForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        const alias = (aliasAnuncioInput.value || "").trim();
        const categoria = document.getElementById("anuncio-categoria").value;
        const mensajeInput = document.getElementById("anuncio-mensaje");
        const mensaje = (mensajeInput.value || "").trim();

        if (alias.length < 2 || mensaje.length < 3) {
          showAlert("anuncio-alert", "Completa tu nombre/alias y el mensaje.", "error");
          return;
        }

        saveAlias(alias);
        if (aliasChatInput) aliasChatInput.value = alias;

        try {
          const res = await fetch("/api/anuncios", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ alias: alias, categoria: categoria, mensaje: mensaje }),
          });
          if (!res.ok) {
            const err = await res.json().catch(function () { return {}; });
            showAlert("anuncio-alert", err.detail || "No se pudo publicar el anuncio.", "error");
            return;
          }
          mensajeInput.value = "";
          showAlert("anuncio-alert", "Anuncio publicado en el muro comunitario.", "ok");
          loadAnuncios();
        } catch (_) {
          showAlert("anuncio-alert", "Error de conexión con el servidor local.", "error");
        }
      });
    }

    // Chat local (polling cada 3 segundos)
    const chatBox = document.getElementById("chat-box");
    const chatStatus = document.getElementById("chat-status");

    function renderChatMessages(messages, append) {
      if (!chatBox) return;
      if (!append) {
        if (!messages.length) {
          chatBox.innerHTML = '<div class="empty-state">Aún no hay mensajes en el chat veredal. ¡Saluda a tus vecinos!</div>';
          return;
        }
        chatBox.innerHTML = "";
      } else if (messages.length && chatBox.querySelector(".empty-state")) {
        chatBox.innerHTML = "";
      }

      const wasAtBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 60;

      messages.forEach(function (m) {
        if (m.id > lastChatId) lastChatId = m.id;
        const div = document.createElement("div");
        div.className = "chat-msg";
        div.setAttribute("data-msg-id", String(m.id));
        div.innerHTML =
          '<div class="chat-msg-head">' +
            '<div><span class="chat-alias">' + escapeHtml(m.alias) + '</span> <span class="chat-time">' + escapeHtml(m.creado_en) + '</span></div>' +
            '<button type="button" class="btn-ghost-danger" data-delete-type="chat" data-delete-id="' + m.id + '" title="Eliminar mensaje">×</button>' +
          '</div>' +
          '<p class="chat-text">' + escapeHtml(m.mensaje) + '</p>';
        chatBox.appendChild(div);
      });

      // Mantener máximo 100 nodos en el DOM
      while (chatBox.children.length > 100) {
        chatBox.removeChild(chatBox.firstChild);
      }

      if (!append || wasAtBottom) {
        chatBox.scrollTop = chatBox.scrollHeight;
      }
    }

    async function loadChat(incremental) {
      try {
        const qs = incremental && lastChatId > 0 ? "?after_id=" + lastChatId : "";
        const res = await fetch("/api/chat" + qs, { cache: "no-store" });
        if (!res.ok) throw new Error("chat error");
        const items = await res.json();
        if (!incremental) {
          lastChatId = 0;
          renderChatMessages(items, false);
        } else if (items.length) {
          renderChatMessages(items, true);
        }
        if (chatStatus) chatStatus.textContent = "Actualización automática cada 3 s · Últimos 100 mensajes";
      } catch (_) {
        if (chatStatus) chatStatus.textContent = "Reconectando al chat local...";
      }
    }

    function startChatPolling() {
      stopChatPolling();
      chatTimer = setInterval(function () {
        if (currentTab === "chat") loadChat(true);
      }, 3000);
    }

    function stopChatPolling() {
      if (chatTimer) {
        clearInterval(chatTimer);
        chatTimer = null;
      }
    }

    const chatForm = document.getElementById("chat-form");
    if (chatForm) {
      chatForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        const alias = (aliasChatInput.value || "").trim();
        const msgInput = document.getElementById("chat-mensaje");
        const mensaje = (msgInput.value || "").trim();

        if (alias.length < 2 || !mensaje) {
          showAlert("chat-alert", "Escribe tu alias y un mensaje.", "error");
          return;
        }

        saveAlias(alias);
        if (aliasAnuncioInput) aliasAnuncioInput.value = alias;

        try {
          const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ alias: alias, mensaje: mensaje }),
          });
          if (!res.ok) {
            const err = await res.json().catch(function () { return {}; });
            showAlert("chat-alert", err.detail || "No se pudo enviar el mensaje.", "error");
            return;
          }
          msgInput.value = "";
          loadChat(true);
        } catch (_) {
          showAlert("chat-alert", "Error de conexión con el servidor local.", "error");
        }
      });
    }

    // Modal de PIN de moderación
    const modal = document.getElementById("pin-modal");
    const pinInput = document.getElementById("pin-input");
    const pinError = document.getElementById("pin-error");
    const pinCancel = document.getElementById("pin-cancel");
    const pinForm = document.getElementById("pin-form");

    function openPinModal(type, id) {
      pendingDelete = { type: type, id: id };
      pinInput.value = "";
      pinError.classList.remove("show");
      modal.classList.add("open");
      setTimeout(function () { pinInput.focus(); }, 50);
    }

    function closePinModal() {
      pendingDelete = null;
      modal.classList.remove("open");
    }

    document.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-delete-id]");
      if (!btn) return;
      openPinModal(btn.getAttribute("data-delete-type"), btn.getAttribute("data-delete-id"));
    });

    if (pinCancel) pinCancel.addEventListener("click", closePinModal);
    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target === modal) closePinModal();
      });
    }

    if (pinForm) {
      pinForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        if (!pendingDelete) return;
        const pin = (pinInput.value || "").trim();
        if (!pin) return;

        const endpoint = pendingDelete.type === "chat"
          ? "/api/chat/" + pendingDelete.id
          : "/api/anuncios/" + pendingDelete.id;

        try {
          const res = await fetch(endpoint, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pin: pin }),
          });
          if (!res.ok) {
            const err = await res.json().catch(function () { return {}; });
            pinError.textContent = err.detail || "PIN incorrecto.";
            pinError.className = "alert show error";
            return;
          }
          const deletedType = pendingDelete.type;
          closePinModal();
          if (deletedType === "chat") {
            loadChat(false);
          } else {
            loadAnuncios();
          }
        } catch (_) {
          pinError.textContent = "Error de conexión.";
          pinError.className = "alert show error";
        }
      });
    }

    // Carga inicial
    loadAnuncios();
  }

  document.addEventListener("DOMContentLoaded", function () {
    initHealthIndicator();
    initComunidad();
  });
})();
