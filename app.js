(function () {
  "use strict";

  const CG = window.CluedoGame;
  const STORAGE_KEY = "cluedo_etsiva_v4";

  let aiTimer = null;
  let hintVisible = false;
  const undoStack = [];
  const MAX_UNDO = 30;

  function defaultState() {
    const game = CG.createGame({
      edition: "white",
      playerCount: 6,
      humanName: "Minä",
      humanSuspectIdx: 0
    });
    return {
      theme: window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
      mode: "companion", // 'companion' | 'play'
      game,
      manual: {}, // manual overrides for deduction sheet in play mode
      companion: {
        edition: "white",
        players: ["Minä", "Pelaaja 2", "Pelaaja 3", "Pelaaja 4"],
        handSizes: [0, 0, 0, 0],
        myCards: [],
        manual: {},
        guesses: []
      }
    };
  }

  function pushUndo() {
    undoStack.push(
      JSON.stringify({
        manual: state.manual,
        companion: state.companion
      })
    );
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    updateUndoBtn();
  }

  function performUndo() {
    if (undoStack.length === 0) return;
    const snap = JSON.parse(undoStack.pop());
    state.manual = snap.manual;
    state.companion = snap.companion;
    saveState();
    renderAll();
  }

  function updateUndoBtn() {
    const btn = document.getElementById("undoBtn");
    if (btn) btn.disabled = undoStack.length === 0;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const base = defaultState();
      return {
        ...base,
        ...parsed,
        companion: { ...base.companion, ...(parsed.companion || {}) }
      };
    } catch {
      return defaultState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getActiveSheetData() {
    if (state.mode === "play") {
      const g = state.game;
      return {
        edition: g.edition,
        players: g.players.map(p => p.name),
        handSizes: g.players.map(p => p.cards.length),
        myCards: g.players[0] ? g.players[0].cards : [],
        manual: state.manual,
        guesses: g.guesses
      };
    }
    return state.companion;
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const btn = document.getElementById("themeBtn");
    if (btn) btn.textContent = state.theme === "dark" ? "☀️" : "🌙";
  }

  function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme();
    saveState();
  }

  function switchTab(tabName) {
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    const target = document.getElementById(`view-${tabName}`);
    if (target) target.classList.add("active");

    document.querySelectorAll(".tab-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });

    renderAll();
  }

  function clearAITimer() {
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
  }

  function scheduleAIIfNeeded() {
    clearAITimer();
    if (state.mode !== "play") return;
    const g = state.game;
    if (g.phase === "game_over") return;

    const currentPlayer = g.players[g.turn];
    if (!currentPlayer || currentPlayer.isHuman) return;

    if (g.phase === "await_human_disprove") {
      openDisproveModal();
      return;
    }

    if (g.phase === "roll") {
      aiTimer = setTimeout(() => {
        CG.runAITurn(g);
        saveState();
        renderAll();
        scheduleAIIfNeeded();
      }, 650);
    } else if (g.phase === "end_turn") {
      aiTimer = setTimeout(() => {
        CG.advanceTurn(g);
        saveState();
        renderAll();
        scheduleAIIfNeeded();
      }, 900);
    }
  }

  // --- PLAY VIEW RENDERING ---
  function renderPlayView() {
    const playContainer = document.getElementById("playableContainer");
    const compContainer = document.getElementById("companionGuessContainer");

    if (state.mode === "companion") {
      playContainer.style.display = "none";
      compContainer.style.display = "block";
      renderCompanionGuessForm();
      return;
    }

    playContainer.style.display = "block";
    compContainer.style.display = "none";

    const g = state.game;
    const curr = g.players[g.turn];

    // Turn badge
    const turnBadge = document.getElementById("turnBadge");
    if (g.phase === "game_over") {
      const winner = g.winner !== null && g.winner >= 0 ? g.players[g.winner] : null;
      turnBadge.innerHTML = winner
        ? `🏆 Voittaja: ${escapeHtml(winner.name)}`
        : "🏁 Peli päättyi";
    } else {
      turnBadge.innerHTML = `
        <span class="turn-dot" style="background:${curr.color}"></span>
        <span>Vuoro #${g.turnNumber}: ${escapeHtml(curr.name)} ${curr.isHuman ? "(Sinä)" : "(Tekoäly)"}</span>
      `;
    }

    // Dice pill
    const dicePill = document.getElementById("dicePill");
    if (g.dice && g.phase !== "game_over") {
      dicePill.style.display = "inline-flex";
      dicePill.textContent = `🎲 ${g.dice.d1} + ${g.dice.d2} = ${g.dice.total}`;
    } else {
      dicePill.style.display = "none";
    }

    // Event banner
    const banner = document.getElementById("eventBanner");
    banner.className = "event-banner";
    if (g.phase === "game_over") {
      const humanWon = g.winner === 0;
      banner.classList.add(humanWon ? "win" : "lose");
      banner.innerHTML = `
        <div>${escapeHtml(g.lastEvent)}</div>
        <div style="margin-top:6px; font-weight:700;">
          ✉️ Kirjekuori: ${escapeHtml(g.envelope.suspect)} · ${escapeHtml(g.envelope.weapon)} · ${escapeHtml(g.envelope.room)}
        </div>
      `;
    } else {
      banner.textContent = g.lastEvent;
    }

    // Action buttons
    const actionsEl = document.getElementById("turnActions");
    actionsEl.innerHTML = "";

    if (g.phase === "game_over") {
      addActionBtn(actionsEl, "🎲 Aloita uusi peli", "btn btn-primary", () => startQuickNewGame());
    } else if (g.phase === "await_human_disprove") {
      addActionBtn(actionsEl, "🃏 Valitse näytettävä kortti", "btn btn-warning", () => openDisproveModal());
    } else if (curr.isHuman) {
      if (g.phase === "roll") {
        addActionBtn(actionsEl, "🎲 Heitä nopat", "btn btn-primary", handleHumanRoll);
        if (curr.pos.room && CG.ROOM_DEFS[curr.pos.room].passageTo) {
          const dest = CG.ROOM_DEFS[curr.pos.room].passageTo;
          addActionBtn(actionsEl, `🚪 Salakäytävä → ${dest}`, "btn btn-success", () => handleUsePassage(dest));
        }
        if (curr.summonedToRoom && curr.pos.room) {
          addActionBtn(actionsEl, `🕵️ Epäile (${curr.pos.room})`, "btn btn-success", () => openSuggestModal(curr.pos.room));
        }
        addActionBtn(actionsEl, "⚖️ Syytä", "btn btn-danger", openAccuseModal);
      } else if (g.phase === "move") {
        addActionBtn(actionsEl, "📍 Valitse korostettu ruutu tai huone laudalta", "btn btn-secondary", null, true);
        addActionBtn(actionsEl, "⚖️ Syytä", "btn btn-danger", openAccuseModal);
      } else if (g.phase === "suggest") {
        addActionBtn(actionsEl, `🕵️ Tee epäily (${curr.pos.room})`, "btn btn-primary", () => openSuggestModal(curr.pos.room));
        addActionBtn(actionsEl, "Ohita epäily", "btn btn-secondary", () => {
          g.phase = "end_turn";
          g.lastEvent = "Ohitit epäilyn. Voit syyttää tai lopettaa vuoron.";
          saveState();
          renderAll();
        });
      } else if (g.phase === "end_turn") {
        addActionBtn(actionsEl, "➡️ Lopeta vuoro", "btn btn-primary", handleEndHumanTurn);
        addActionBtn(actionsEl, "⚖️ Syytä", "btn btn-danger", openAccuseModal);
      }
    } else {
      addActionBtn(actionsEl, "🤖 Tekoäly miettii…", "btn btn-secondary", () => {
        clearAITimer();
        if (g.phase === "roll") {
          CG.runAITurn(g);
        } else if (g.phase === "end_turn") {
          CG.advanceTurn(g);
        }
        saveState();
        renderAll();
        scheduleAIIfNeeded();
      });
    }

    // Players strip
    const strip = document.getElementById("playersStrip");
    strip.innerHTML = g.players
      .map(p => {
        const loc = p.pos.room ? p.pos.room : "Käytävä";
        const displayName = p.isHuman && p.name !== p.suspect
          ? `${p.name} (${p.suspect})`
          : p.name;
        const cls = [
          "p-pill",
          p.idx === g.turn && g.phase !== "game_over" ? "active" : "",
          p.eliminated ? "eliminated" : ""
        ].join(" ");
        return `
          <div class="${cls}">
            <span class="turn-dot" style="background:${p.color}; flex-shrink:0;"></span>
            <div style="min-width:0;">
              <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(displayName)}</div>
              <div style="font-size:11px; color:var(--muted);">${escapeHtml(loc)} · ${p.cards.length} k</div>
            </div>
          </div>
        `;
      })
      .join("");

    renderBoard();
    renderHand();
  }

  function addActionBtn(container, label, className, onClick, disabled) {
    const btn = document.createElement("button");
    btn.className = className;
    btn.textContent = label;
    if (disabled) btn.disabled = true;
    if (onClick) btn.addEventListener("click", onClick);
    container.appendChild(btn);
  }

  function renderBoard() {
    const boardEl = document.getElementById("mansionBoard");
    boardEl.innerHTML = "";
    const g = state.game;
    const curr = g.players[g.turn];

    let reachableTiles = new Set();
    let reachableRooms = new Set();

    if (curr && curr.isHuman && g.phase === "move" && g.dice) {
      const occupied = CG.getOccupiedCorridorTiles(g, curr.idx);
      const moves = CG.getReachableMoves(curr.pos, g.dice.total, occupied);
      reachableTiles = new Set(moves.tiles.map(t => `${t.r},${t.c}`));
      reachableRooms = new Set(moves.rooms);
    }

    // Build door lookup
    const doorSet = new Set();
    for (const def of Object.values(CG.ROOM_DEFS)) {
      for (const d of def.doors) doorSet.add(`${d.r},${d.c}`);
    }

    // Group tokens by corridor cell or room
    const tokensByTile = new Map();
    const tokensByRoom = new Map();
    for (const tok of g.suspectTokens) {
      if (tok.pos.room) {
        if (!tokensByRoom.has(tok.pos.room)) tokensByRoom.set(tok.pos.room, []);
        tokensByRoom.get(tok.pos.room).push(tok);
      } else if (tok.pos.r !== null && tok.pos.c !== null) {
        const key = `${tok.pos.r},${tok.pos.c}`;
        if (!tokensByTile.has(key)) tokensByTile.set(key, []);
        tokensByTile.get(key).push(tok);
      }
    }

    // 1. Render corridor cells
    for (let r = 0; r < CG.BOARD_SIZE; r++) {
      for (let c = 0; c < CG.BOARD_SIZE; c++) {
        const info = CG.getCellInfo(r, c);
        if (info.type !== "corridor") continue;

        const key = `${r},${c}`;
        const cell = document.createElement("div");
        cell.className = "b-cell";
        cell.style.gridRow = String(r + 1);
        cell.style.gridColumn = String(c + 1);

        if (doorSet.has(key)) cell.classList.add("door-marker");
        if (reachableTiles.has(key)) {
          cell.classList.add("reachable");
          cell.title = "Liiku tähän ruutuun";
          cell.addEventListener("click", () => handleHumanMoveToTile(r, c));
        }

        const toks = tokensByTile.get(key) || [];
        if (toks.length > 0) {
          for (const tok of toks) {
            cell.appendChild(createTokenEl(tok, curr && curr.suspect === tok.suspect));
          }
        }

        boardEl.appendChild(cell);
      }
    }

    // 2. Render 9 Rooms as spanning blocks
    for (const [roomName, def] of Object.entries(CG.ROOM_DEFS)) {
      const roomEl = document.createElement("div");
      roomEl.className = "b-room";
      roomEl.style.gridRow = `${def.r1 + 1} / ${def.r2 + 2}`;
      roomEl.style.gridColumn = `${def.c1 + 1} / ${def.c2 + 2}`;

      if (reachableRooms.has(roomName)) {
        roomEl.classList.add("reachable");
        roomEl.title = `Siirry huoneeseen: ${roomName}`;
        roomEl.addEventListener("click", () => handleHumanMoveToRoom(roomName));
      }
      if (curr && curr.pos.room === roomName) {
        roomEl.classList.add("current-room");
      }

      const title = document.createElement("div");
      title.className = "room-title";
      title.textContent = `${def.icon} ${roomName}`;
      roomEl.appendChild(title);

      if (def.passageTo) {
        const p = document.createElement("div");
        p.className = "room-passage";
        p.textContent = `↪ ${def.passageTo}`;
        roomEl.appendChild(p);
      }

      const toks = tokensByRoom.get(roomName) || [];
      if (toks.length > 0) {
        const cluster = document.createElement("div");
        cluster.className = "token-cluster";
        for (const tok of toks) {
          cluster.appendChild(createTokenEl(tok, curr && curr.suspect === tok.suspect));
        }
        roomEl.appendChild(cluster);
      }

      boardEl.appendChild(roomEl);
    }

    // 3. Render Center Envelope Cellar
    const center = document.createElement("div");
    center.className = "b-center";
    center.style.gridRow = `${CG.CENTER_BOX.r1 + 1} / ${CG.CENTER_BOX.r2 + 2}`;
    center.style.gridColumn = `${CG.CENTER_BOX.c1 + 1} / ${CG.CENTER_BOX.c2 + 2}`;
    center.innerHTML = `<div style="font-size:18px;">✉️</div><div>CLUEDO</div>`;
    boardEl.appendChild(center);
  }

  function createTokenEl(tok, isActive) {
    const el = document.createElement("span");
    el.className = "token" + (isActive ? " active-turn" : "");
    el.style.background = tok.color;
    el.textContent = tok.short;
    el.title = tok.suspect;
    return el;
  }

  function renderHand() {
    const handEl = document.getElementById("myHandGrid");
    const human = state.game.players[0];
    if (!human) return;

    const suspects = new Set(CG.getSuspects(state.game.edition));
    const weapons = new Set(CG.WEAPONS);

    handEl.innerHTML = human.cards
      .map(card => {
        const ico = suspects.has(card) ? "👤" : weapons.has(card) ? "🔪" : "🏠";
        return `<span class="hand-card">${ico} ${escapeHtml(card)}</span>`;
      })
      .join("");
  }

  // --- HUMAN TURN HANDLERS ---
  function handleHumanRoll() {
    const g = state.game;
    const human = g.players[0];
    if (g.turn !== 0 || g.phase !== "roll") return;

    const dice = CG.rollDice();
    g.dice = dice;
    const occupied = CG.getOccupiedCorridorTiles(g, 0);
    const moves = CG.getReachableMoves(human.pos, dice.total, occupied);

    if (moves.tiles.length === 0 && moves.rooms.length === 0) {
      g.lastEvent = `Heitit ${dice.total} (${dice.d1}+${dice.d2}), mutta kaikki uloskäynnit ovat tukossa!`;
      g.phase = "end_turn";
    } else {
      g.lastEvent = `Heitit ${dice.total} (${dice.d1}+${dice.d2}). Valitse korostettu ruutu tai huone laudalta.`;
      g.phase = "move";
    }
    saveState();
    renderAll();
  }

  function handleUsePassage(destRoom) {
    const g = state.game;
    const human = g.players[0];
    if (g.turn !== 0 || g.phase !== "roll") return;

    human.pos = { r: null, c: null, room: destRoom };
    human.summonedToRoom = false;
    CG.syncPlayerToken(g, 0);
    g.phase = "suggest";
    g.lastEvent = `Käytit salakäytävää huoneeseen ${destRoom}. Voit nyt tehdä epäilyn!`;
    saveState();
    renderAll();
    openSuggestModal(destRoom);
  }

  function handleHumanMoveToTile(r, c) {
    const g = state.game;
    const human = g.players[0];
    if (g.turn !== 0 || g.phase !== "move") return;

    human.pos = { r, c, room: null };
    human.summonedToRoom = false;
    CG.syncPlayerToken(g, 0);
    g.phase = "end_turn";
    g.lastEvent = "Liikuit käytävällä. Voit tehdä syytöksen tai lopettaa vuoron.";
    saveState();
    renderAll();
  }

  function handleHumanMoveToRoom(roomName) {
    const g = state.game;
    const human = g.players[0];
    if (g.turn !== 0 || g.phase !== "move") return;

    human.pos = { r: null, c: null, room: roomName };
    human.summonedToRoom = false;
    CG.syncPlayerToken(g, 0);
    g.phase = "suggest";
    g.lastEvent = `Saavuit huoneeseen ${roomName}. Tee epäily!`;
    saveState();
    renderAll();
    openSuggestModal(roomName);
  }

  function handleEndHumanTurn() {
    const g = state.game;
    if (g.turn !== 0 || g.phase !== "end_turn") return;
    CG.advanceTurn(g);
    saveState();
    renderAll();
    scheduleAIIfNeeded();
  }

  // --- MODALS ---
  function openSuggestModal(roomName) {
    const g = state.game;
    document.getElementById("suggestRoomText").textContent = `Huone: ${roomName}`;
    fillSelect(document.getElementById("mSugSuspect"), CG.getSuspects(g.edition));
    fillSelect(document.getElementById("mSugWeapon"), CG.WEAPONS);
    document.getElementById("suggestModal").classList.add("open");
  }

  function closeSuggestModal() {
    document.getElementById("suggestModal").classList.remove("open");
  }

  function confirmSuggest() {
    const g = state.game;
    const human = g.players[0];
    if (!human.pos.room) return;
    const suspect = document.getElementById("mSugSuspect").value;
    const weapon = document.getElementById("mSugWeapon").value;
    const room = human.pos.room;
    human.summonedToRoom = false;

    CG.resolveSuggestion(g, 0, suspect, weapon, room, null);
    closeSuggestModal();
    saveState();
    renderAll();
  }

  function openAccuseModal() {
    const g = state.game;
    const deduction = CG.computeDeduction(getActiveSheetData());

    const susEl = document.getElementById("mAccSuspect");
    const wepEl = document.getElementById("mAccWeapon");
    const roomEl = document.getElementById("mAccRoom");

    fillSelect(susEl, CG.getSuspects(g.edition));
    fillSelect(wepEl, CG.WEAPONS);
    fillSelect(roomEl, CG.ROOMS);

    if (deduction.solution.Epäillyt !== "?") susEl.value = deduction.solution.Epäillyt;
    if (deduction.solution.Aseet !== "?") wepEl.value = deduction.solution.Aseet;
    if (deduction.solution.Huoneet !== "?") roomEl.value = deduction.solution.Huoneet;

    document.getElementById("accuseModal").classList.add("open");
  }

  function closeAccuseModal() {
    document.getElementById("accuseModal").classList.remove("open");
  }

  function confirmAccuse() {
    const g = state.game;
    const suspect = document.getElementById("mAccSuspect").value;
    const weapon = document.getElementById("mAccWeapon").value;
    const room = document.getElementById("mAccRoom").value;

    CG.resolveAccusation(g, 0, suspect, weapon, room);
    closeAccuseModal();
    saveState();
    renderAll();
    if (g.phase !== "game_over") {
      // Human was eliminated; advance to remaining AI turns
      CG.advanceTurn(g);
      saveState();
      renderAll();
      scheduleAIIfNeeded();
    }
  }

  function openDisproveModal() {
    const g = state.game;
    const pd = g.pendingDisprove;
    if (!pd) return;

    const asker = g.players[pd.asker];
    document.getElementById("disprovePromptText").textContent =
      `${asker.name} epäilee: ${pd.cards.join(", ")}. Sinulla on seuraavat täsmäävät kortit — valitse yksi näytettäväksi:`;

    const choices = document.getElementById("disproveCardChoices");
    choices.innerHTML = "";
    for (const card of pd.matchingCards) {
      addActionBtn(choices, `🃏 Näytä: ${card}`, "btn btn-primary", () => {
        CG.resolveSuggestion(g, pd.asker, pd.cards[0], pd.cards[1], pd.cards[2], card);
        document.getElementById("disproveModal").classList.remove("open");
        saveState();
        renderAll();
        scheduleAIIfNeeded();
      });
    }

    document.getElementById("disproveModal").classList.add("open");
  }

  function fillSelect(selectEl, items) {
    selectEl.innerHTML = items
      .map(item => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`)
      .join("");
  }

  // --- DEDUCTION SHEET RENDERING (Cluedo-etsivä) ---
  function renderSheet() {
    const sheetData = getActiveSheetData();
    const deduction = CG.computeDeduction(sheetData);
    const { status, isAuto, solvedCards, solution, clueMarks, activeClues, yesCounts } = deduction;
    const handSizes = sheetData.handSizes || [];

    // Solution bar
    const solBar = document.getElementById("solutionBar");
    solBar.innerHTML = ["Epäillyt", "Aseet", "Huoneet"]
      .map(cat => {
        const val = solution[cat];
        const solved = val !== "?";
        return `
          <div class="sol-box ${solved ? "solved" : ""}">
            <div class="sol-label">${cat}</div>
            <div class="sol-val">${escapeHtml(val)}</div>
          </div>
        `;
      })
      .join("");

    // Hint card ("Mitä kannattaa arvata seuraavaksi?")
    const hintBody = document.getElementById("hintBody");
    const toggleHintBtn = document.getElementById("toggleHintBtn");
    if (hintBody && toggleHintBtn) {
      toggleHintBtn.textContent = hintVisible ? "Piilota" : "Näytä vinkki";
      hintBody.style.display = hintVisible ? "block" : "none";
      if (hintVisible) {
        const rec = CG.recommendNextGuess(sheetData, deduction);
        const useBtnHtml =
          !rec.allSolved && state.mode === "companion"
            ? `<button class="btn btn-primary" id="applyHintGuessBtn" style="width:100%;">➕ Käytä arvauksessa</button>`
            : "";
        hintBody.innerHTML = `
          <div class="hint-pick">
            ${rec.allSolved ? "🎉 Valmis syytökseen: " : "Suositus: "}
            ${escapeHtml(rec.suspect)} · ${escapeHtml(rec.weapon)} · ${escapeHtml(rec.room)}
          </div>
          <ul class="hint-reasons">
            ${rec.reasons.map(r => `<li>${escapeHtml(r)}</li>`).join("")}
          </ul>
          ${useBtnHtml}
        `;
        const applyBtn = document.getElementById("applyHintGuessBtn");
        if (applyBtn) {
          applyBtn.addEventListener("click", () => {
            switchTab("play");
            document.getElementById("gSuspect").value = rec.suspect;
            document.getElementById("gWeapon").value = rec.weapon;
            document.getElementById("gRoom").value = rec.room;
            updateShownCardField();
          });
        }
      }
    }

    // Sheet table
    const table = document.getElementById("sheetTable");
    const players = sheetData.players;
    let html = `<thead><tr><th>Kortti</th>${players
      .map((p, idx) => {
        const hs = Number(handSizes[idx]);
        const sub = hs > 0 ? `<div class="th-sub">${yesCounts[idx]}/${hs} k</div>` : "";
        return `<th>${escapeHtml(p)}${sub}</th>`;
      })
      .join("")}</tr></thead><tbody>`;

    for (const cat of CG.allCategories(sheetData.edition)) {
      html += `<tr class="cat-row"><td colspan="${players.length + 1}">${cat.name}</td></tr>`;
      for (const card of cat.items) {
        const isSol = solvedCards.has(card);
        html += `<tr class="${isSol ? "solved-row" : ""}">`;
        html += `<td>${escapeHtml(card)}${isSol ? `<span class="badge-sol">RATKAISU</span>` : ""}</td>`;
        for (let p = 0; p < players.length; p++) {
          const val = status[card][p];
          const auto = isAuto[card][p];
          const marks = clueMarks[card] ? clueMarks[card][p] : [];
          let content = "";
          let extraCls = "";
          let title = "";

          if (val === "yes") {
            content = `✓${auto ? "<span style='font-size:9px;'>✨</span>" : ""}`;
          } else if (val === "no") {
            content = `✕${auto ? "<span style='font-size:9px;'>✨</span>" : ""}`;
          } else if (val === "maybe") {
            content = marks.length > 0 ? `${marks.join(",")}?` : "?";
          } else if (marks.length > 0) {
            content = `${marks.join(",")}?`;
            extraCls = "clue-mark";
            title = `Salainen johtolanka #${marks.join(", #")}`;
          }

          const cls = ["cell-btn", val, auto ? "auto" : "", extraCls].filter(Boolean).join(" ");
          html += `<td><button class="${cls}" data-card="${escapeHtml(card)}" data-player="${p}"${title ? ` title="${escapeHtml(title)}"` : ""}>${content}</button></td>`;
        }
        html += `</tr>`;
      }
    }
    html += `</tbody>`;
    table.innerHTML = html;

    table.querySelectorAll(".cell-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const card = btn.dataset.card;
        const p = Number(btn.dataset.player);
        cycleManualCell(card, p);
      });
    });

    // Active secret clues card
    const cluesCard = document.getElementById("activeCluesCard");
    const cluesList = document.getElementById("activeCluesList");
    if (cluesCard && cluesList) {
      if (activeClues.length === 0) {
        cluesCard.style.display = "none";
      } else {
        cluesCard.style.display = "block";
        cluesList.innerHTML = activeClues
          .map(cl => {
            const pName = players[cl.player] || `Pelaaja ${cl.player + 1}`;
            return `<div class="clue-pill"><b>#${cl.num} (${escapeHtml(pName)})</b>: jokin korteista <i>${cl.cards.map(escapeHtml).join(" / ")}</i></div>`;
          })
          .join("");
      }
    }
  }

  function cycleManualCell(card, p) {
    pushUndo();
    const manualMap = state.mode === "play" ? state.manual : state.companion.manual;
    const key = `${card}__${p}`;
    const order = ["", "no", "yes", "maybe"];
    const curr = manualMap[key] || "";
    const next = order[(order.indexOf(curr) + 1) % order.length];
    if (next) manualMap[key] = next;
    else delete manualMap[key];
    saveState();
    renderSheet();
  }

  // --- LOG VIEW ---
  function renderLog() {
    const sheetData = getActiveSheetData();
    const listEl = document.getElementById("logList");
    const guesses = sheetData.guesses;
    const players = sheetData.players;

    if (!guesses || guesses.length === 0) {
      listEl.innerHTML = `<p style="color:var(--muted); margin:0; font-size:14px;">Ei vielä kirjattuja arvauksia.</p>`;
      return;
    }

    listEl.innerHTML = guesses
      .slice()
      .reverse()
      .map((g, revIdx) => {
        const origIdx = guesses.length - 1 - revIdx;
        const askerName = players[g.asker] || `Pelaaja ${g.asker + 1}`;
        let outcome = "Kukaan ei näyttänyt korttia";
        if (g.shower >= 0) {
          const showerName = players[g.shower] || `Pelaaja ${g.shower + 1}`;
          outcome = g.shownCard
            ? `${showerName} näytti kortin: ${g.shownCard}`
            : `${showerName} näytti kortin (salainen)`;
        }
        const delBtn =
          state.mode === "companion"
            ? `<button class="del-btn" data-del-guess="${origIdx}" title="Poista">🗑️</button>`
            : "";
        return `
          <div class="log-item">
            <div>
              <div><b>${escapeHtml(askerName)}</b>: ${g.cards.map(escapeHtml).join(" · ")}</div>
              <div class="log-meta">${escapeHtml(outcome)}</div>
            </div>
            ${delBtn}
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll("[data-del-guess]").forEach(btn => {
      btn.addEventListener("click", () => {
        pushUndo();
        const idx = Number(btn.dataset.delGuess);
        state.companion.guesses.splice(idx, 1);
        saveState();
        renderAll();
      });
    });
  }

  // --- COMPANION GUESS FORM ---
  function renderCompanionGuessForm() {
    const comp = state.companion;
    const askerEl = document.getElementById("gAsker");
    const showerEl = document.getElementById("gShower");

    askerEl.innerHTML = comp.players
      .map((p, i) => `<option value="${i}">${escapeHtml(p)}</option>`)
      .join("");

    showerEl.innerHTML =
      `<option value="-1">Kukaan ei näyttänyt</option>` +
      comp.players.map((p, i) => `<option value="${i}">${escapeHtml(p)}</option>`).join("");

    fillSelect(document.getElementById("gSuspect"), CG.getSuspects(comp.edition));
    fillSelect(document.getElementById("gWeapon"), CG.WEAPONS);
    fillSelect(document.getElementById("gRoom"), CG.ROOMS);
    updateShownCardField();
  }

  function updateShownCardField() {
    const shower = Number(document.getElementById("gShower").value);
    const wrap = document.getElementById("shownCardWrap");
    if (shower >= 0) {
      wrap.style.display = "block";
      const s = document.getElementById("gSuspect").value;
      const w = document.getElementById("gWeapon").value;
      const r = document.getElementById("gRoom").value;
      const sel = document.getElementById("gShownCard");
      sel.innerHTML = `<option value="">En nähnyt korttia</option>` +
        [s, w, r].map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    } else {
      wrap.style.display = "none";
    }
  }

  function saveManualGuess() {
    const asker = Number(document.getElementById("gAsker").value);
    const suspect = document.getElementById("gSuspect").value;
    const weapon = document.getElementById("gWeapon").value;
    const room = document.getElementById("gRoom").value;
    const shower = Number(document.getElementById("gShower").value);
    const shownCard = shower >= 0 ? document.getElementById("gShownCard").value : "";

    if (shower === asker) {
      alert("Arvaaja ei voi näyttää korttia itselleen.");
      return;
    }

    pushUndo();
    state.companion.guesses.push({
      id: Date.now(),
      asker,
      cards: [suspect, weapon, room],
      shower,
      shownCard
    });
    saveState();
    switchTab("sheet");
  }

  // --- SETTINGS VIEW ---
  function renderSettings() {
    document.getElementById("modeSelect").value = state.mode;
    const isPlay = state.mode === "play";

    document.getElementById("newGameSetupCard").style.display = isPlay ? "block" : "none";
    document.getElementById("companionSettingsWrap").style.display = isPlay ? "none" : "block";

    // Play setup suspects dropdown
    const setupEdition = document.getElementById("setupEdition").value;
    const susSel = document.getElementById("setupHumanSuspect");
    const prevIdx = susSel.value || "0";
    susSel.innerHTML = CG.getSuspects(setupEdition)
      .map((s, i) => `<option value="${i}">${escapeHtml(s)}</option>`)
      .join("");
    susSel.value = prevIdx;

    if (!isPlay) {
      const comp = state.companion;
      if (!Array.isArray(comp.handSizes)) comp.handSizes = comp.players.map(() => 0);
      while (comp.handSizes.length < comp.players.length) comp.handSizes.push(0);
      document.getElementById("editionSelect").value = comp.edition;

      const pe = document.getElementById("playersEditor");
      pe.innerHTML = comp.players
        .map(
          (name, idx) => `
          <div class="player-row">
            <input type="text" value="${escapeHtml(name)}" data-player-idx="${idx}" />
            <input type="number" class="hand-size-input" min="0" max="9" placeholder="k" title="Käsikorttien määrä" value="${comp.handSizes[idx] > 0 ? comp.handSizes[idx] : ""}" data-hand-size-idx="${idx}" />
            ${comp.players.length > 2 ? `<button class="del-btn" data-remove-player="${idx}">✕</button>` : ""}
          </div>
        `
        )
        .join("");

      pe.querySelectorAll("input[data-player-idx]").forEach(inp => {
        inp.addEventListener("input", () => {
          comp.players[Number(inp.dataset.playerIdx)] = inp.value || `Pelaaja ${Number(inp.dataset.playerIdx) + 1}`;
          saveState();
        });
      });

      pe.querySelectorAll("input[data-hand-size-idx]").forEach(inp => {
        inp.addEventListener("change", () => {
          pushUndo();
          const idx = Number(inp.dataset.handSizeIdx);
          const v = Math.max(0, Math.min(9, parseInt(inp.value, 10) || 0));
          comp.handSizes[idx] = v;
          saveState();
          renderSheet();
        });
      });

      pe.querySelectorAll("[data-remove-player]").forEach(btn => {
        btn.addEventListener("click", () => {
          pushUndo();
          const idx = Number(btn.dataset.removePlayer);
          comp.players.splice(idx, 1);
          comp.handSizes.splice(idx, 1);
          saveState();
          renderAll();
        });
      });

      const grid = document.getElementById("myCardsGrid");
      grid.innerHTML = CG.allCards(comp.edition)
        .map(c => {
          const sel = comp.myCards.includes(c) ? "selected" : "";
          return `<button class="chip ${sel}" data-my-card="${escapeHtml(c)}">${escapeHtml(c)}</button>`;
        })
        .join("");

      grid.querySelectorAll("[data-my-card]").forEach(btn => {
        btn.addEventListener("click", () => {
          pushUndo();
          const c = btn.dataset.myCard;
          const idx = comp.myCards.indexOf(c);
          if (idx >= 0) comp.myCards.splice(idx, 1);
          else comp.myCards.push(c);
          saveState();
          renderAll();
        });
      });
    }
  }

  function startNewGameFromSetup() {
    clearAITimer();
    const edition = document.getElementById("setupEdition").value;
    const humanName = document.getElementById("setupHumanName").value.trim() || "Minä";
    const humanSuspectIdx = Number(document.getElementById("setupHumanSuspect").value) || 0;
    const playerCount = Number(document.getElementById("setupPlayerCount").value) || 4;

    state.game = CG.createGame({
      edition,
      humanName,
      humanSuspectIdx,
      playerCount
    });
    state.manual = {};
    state.mode = "play";
    saveState();
    switchTab("play");
    scheduleAIIfNeeded();
  }

  function startQuickNewGame() {
    clearAITimer();
    const prev = state.game;
    const humanSuspectIdx = Math.max(
      0,
      CG.getSuspects(prev.edition).indexOf(prev.players[0].suspect)
    );
    state.game = CG.createGame({
      edition: prev.edition,
      humanName: prev.players[0].name,
      humanSuspectIdx,
      playerCount: prev.players.length
    });
    state.manual = {};
    saveState();
    renderAll();
    scheduleAIIfNeeded();
  }

  function updateModeChrome() {
    const tabBtn = document.getElementById("playOrGuessTabBtn");
    const hdrBtn = document.getElementById("newGameHeaderBtn");
    if (state.mode === "companion") {
      if (tabBtn) tabBtn.innerHTML = `<span class="ico">➕</span>Arvaus`;
      if (hdrBtn) {
        hdrBtn.textContent = "🔄 Nollaa";
        hdrBtn.title = "Nollaa merkinnät ja loki";
      }
    } else {
      if (tabBtn) tabBtn.innerHTML = `<span class="ico">🎲</span>Peli`;
      if (hdrBtn) {
        hdrBtn.textContent = "🎲 Uusi";
        hdrBtn.title = "Uusi peli";
      }
    }
  }

  function renderAll() {
    updateModeChrome();
    updateUndoBtn();
    renderPlayView();
    renderSheet();
    renderLog();
    renderSettings();
  }

  // --- EVENT BINDINGS ---
  function bindEvents() {
    document.getElementById("themeBtn").addEventListener("click", toggleTheme);
    document.getElementById("undoBtn").addEventListener("click", performUndo);
    document.getElementById("toggleHintBtn").addEventListener("click", () => {
      hintVisible = !hintVisible;
      renderSheet();
    });
    document.getElementById("newGameHeaderBtn").addEventListener("click", () => {
      if (state.mode === "play") {
        if (confirm("Aloitetaanko uusi Cluedo-peli samoilla asetuksilla?")) {
          startQuickNewGame();
          switchTab("play");
        }
      } else {
        if (confirm("Nollataanko kaikki merkinnät, omat kortit ja arvausloki uutta peliä varten?")) {
          pushUndo();
          state.companion.manual = {};
          state.companion.guesses = [];
          state.companion.myCards = [];
          saveState();
          renderAll();
          switchTab("sheet");
        }
      }
    });

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.getElementById("cancelSuggestBtn").addEventListener("click", closeSuggestModal);
    document.getElementById("confirmSuggestBtn").addEventListener("click", confirmSuggest);

    document.getElementById("cancelAccuseBtn").addEventListener("click", closeAccuseModal);
    document.getElementById("confirmAccuseBtn").addEventListener("click", confirmAccuse);

    document.getElementById("modeSelect").addEventListener("change", e => {
      clearAITimer();
      state.mode = e.target.value;
      saveState();
      switchTab(state.mode === "play" ? "play" : "sheet");
      scheduleAIIfNeeded();
    });

    document.getElementById("setupEdition").addEventListener("change", renderSettings);
    document.getElementById("startNewGameBtn").addEventListener("click", startNewGameFromSetup);

    document.getElementById("editionSelect").addEventListener("change", e => {
      state.companion.edition = e.target.value;
      saveState();
      renderAll();
    });

    document.getElementById("addPlayerBtn").addEventListener("click", () => {
      if (state.companion.players.length >= 6) return;
      pushUndo();
      state.companion.players.push(`Pelaaja ${state.companion.players.length + 1}`);
      if (!Array.isArray(state.companion.handSizes)) state.companion.handSizes = [];
      state.companion.handSizes.push(0);
      saveState();
      renderAll();
    });

    document.getElementById("autoHandSizesBtn").addEventListener("click", () => {
      pushUndo();
      state.companion.handSizes = CG.defaultHandSizes(state.companion.players.length);
      saveState();
      renderAll();
    });

    document.getElementById("gShower").addEventListener("change", updateShownCardField);
    document.getElementById("gSuspect").addEventListener("change", updateShownCardField);
    document.getElementById("gWeapon").addEventListener("change", updateShownCardField);
    document.getElementById("gRoom").addEventListener("change", updateShownCardField);
    document.getElementById("saveManualGuessBtn").addEventListener("click", saveManualGuess);

    document.getElementById("resetNotesBtn").addEventListener("click", () => {
      if (!confirm("Nollataanko merkinnät?")) return;
      pushUndo();
      if (state.mode === "play") {
        state.manual = {};
      } else {
        state.companion.manual = {};
        state.companion.guesses = [];
      }
      saveState();
      renderAll();
    });
  }

  // Init
  applyTheme();
  bindEvents();
  renderAll();
  scheduleAIIfNeeded();
})();
