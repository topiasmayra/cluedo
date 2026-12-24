(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CluedoGame = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const WEAPONS = [
    "Kynttilänjalka",
    "Tikari",
    "Lyijyputki",
    "Revolveri",
    "Köysi",
    "Jakoavain"
  ];

  const ROOMS = [
    "Keittiö",
    "Tanssisali",
    "Viherhuone",
    "Ruokasali",
    "Biljardihuone",
    "Kirjasto",
    "Oleskeluhuone",
    "Eteishalli",
    "Työhuone"
  ];

  const SUSPECT_META = [
    { id: "scarlett", color: "#e53935", short: "NP", start: { r: 14, c: 4 } },
    { id: "mustard", color: "#e6a800", short: "ES", start: { r: 4, c: 0 } },
    { id: "white", color: "#9c27b0", short: "RV", start: { r: 0, c: 4 } },
    { id: "green", color: "#2e7d32", short: "PV", start: { r: 0, c: 10 } },
    { id: "peacock", color: "#1e88e5", short: "RR", start: { r: 4, c: 14 } },
    { id: "plum", color: "#5e35b1", short: "PL", start: { r: 11, c: 14 } }
  ];

  function getSuspects(edition) {
    return [
      "Neiti Purppura",
      "Eversti Sinappi",
      edition === "orchid" ? "Tohtori Orkidea" : "Rouva Valkoinen",
      "Pastori Vihreä",
      "Rouva Riikinkukko",
      "Professori Luumu"
    ];
  }

  function getSuspectMeta(edition) {
    const names = getSuspects(edition);
    return names.map((name, idx) => ({
      ...SUSPECT_META[idx],
      name,
      short: idx === 2 ? (edition === "orchid" ? "TO" : "RV") : SUSPECT_META[idx].short,
      color: idx === 2 ? (edition === "orchid" ? "#d81b60" : "#78909c") : SUSPECT_META[idx].color
    }));
  }

  function allCategories(edition) {
    return [
      { name: "Epäillyt", items: getSuspects(edition) },
      { name: "Aseet", items: WEAPONS },
      { name: "Huoneet", items: ROOMS }
    ];
  }

  function allCards(edition) {
    return [...getSuspects(edition), ...WEAPONS, ...ROOMS];
  }

  // 15x15 Mansion Board definition
  const BOARD_SIZE = 15;

  const ROOM_DEFS = {
    "Keittiö": {
      r1: 0, r2: 3, c1: 0, c2: 3,
      doors: [{ r: 4, c: 2 }],
      passageTo: "Työhuone",
      icon: "🍳"
    },
    "Tanssisali": {
      r1: 0, r2: 3, c1: 5, c2: 9,
      doors: [{ r: 4, c: 6 }, { r: 4, c: 8 }, { r: 2, c: 4 }, { r: 2, c: 10 }],
      passageTo: null,
      icon: "💃"
    },
    "Viherhuone": {
      r1: 0, r2: 3, c1: 11, c2: 14,
      doors: [{ r: 4, c: 12 }],
      passageTo: "Oleskeluhuone",
      icon: "🌿"
    },
    "Ruokasali": {
      r1: 5, r2: 9, c1: 0, c2: 3,
      doors: [{ r: 4, c: 2 }, { r: 7, c: 4 }, { r: 10, c: 2 }],
      passageTo: null,
      icon: "🍽️"
    },
    "Biljardihuone": {
      r1: 5, r2: 6, c1: 11, c2: 14,
      doors: [{ r: 5, c: 10 }, { r: 7, c: 12 }],
      passageTo: null,
      icon: "🎱"
    },
    "Kirjasto": {
      r1: 8, r2: 10, c1: 11, c2: 14,
      doors: [{ r: 7, c: 12 }, { r: 9, c: 10 }],
      passageTo: null,
      icon: "📚"
    },
    "Oleskeluhuone": {
      r1: 11, r2: 14, c1: 0, c2: 3,
      doors: [{ r: 10, c: 2 }, { r: 12, c: 4 }],
      passageTo: "Viherhuone",
      icon: "🛋️"
    },
    "Eteishalli": {
      r1: 11, r2: 14, c1: 5, c2: 9,
      doors: [{ r: 10, c: 7 }, { r: 12, c: 4 }, { r: 12, c: 10 }],
      passageTo: null,
      icon: "🚪"
    },
    "Työhuone": {
      r1: 12, r2: 14, c1: 11, c2: 14,
      doors: [{ r: 11, c: 12 }, { r: 13, c: 10 }],
      passageTo: "Keittiö",
      icon: "🖋️"
    }
  };

  const CENTER_BOX = { r1: 6, r2: 8, c1: 6, c2: 8 };

  function getCellInfo(r, c) {
    if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) {
      return { type: "void" };
    }
    if (r >= CENTER_BOX.r1 && r <= CENTER_BOX.r2 && c >= CENTER_BOX.c1 && c <= CENTER_BOX.c2) {
      return { type: "center" };
    }
    for (const [roomName, def] of Object.entries(ROOM_DEFS)) {
      if (r >= def.r1 && r <= def.r2 && c >= def.c1 && c <= def.c2) {
        return { type: "room", room: roomName };
      }
    }
    return { type: "corridor" };
  }

  function getRoomsAtDoor(r, c) {
    const rooms = [];
    for (const [roomName, def] of Object.entries(ROOM_DEFS)) {
      if (def.doors.some(d => d.r === r && d.c === c)) {
        rooms.push(roomName);
      }
    }
    return rooms;
  }

  function isWalkableCorridor(r, c) {
    return getCellInfo(r, c).type === "corridor";
  }

  function getReachableMoves(pos, steps, occupiedTiles) {
    const blocked = new Set(occupiedTiles || []);
    const reachableTiles = new Map(); // "r,c" -> dist
    const reachableRooms = new Set();
    const queue = [];
    const visited = new Map();

    const startRoom = pos.room || null;

    if (startRoom) {
      const def = ROOM_DEFS[startRoom];
      for (const door of def.doors) {
        const key = `${door.r},${door.c}`;
        if (!blocked.has(key) && steps >= 1) {
          visited.set(key, 1);
          reachableTiles.set(key, 1);
          queue.push({ r: door.r, c: door.c, dist: 1 });
        }
      }
    } else {
      const startKey = `${pos.r},${pos.c}`;
      visited.set(startKey, 0);
      queue.push({ r: pos.r, c: pos.c, dist: 0 });
    }

    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ];

    while (queue.length > 0) {
      const curr = queue.shift();

      // Can enter any room adjacent to this door tile with 1 more step
      if (curr.dist < steps) {
        for (const roomName of getRoomsAtDoor(curr.r, curr.c)) {
          if (roomName !== startRoom) {
            reachableRooms.add(roomName);
          }
        }
      }

      if (curr.dist >= steps) continue;

      for (const [dr, dc] of dirs) {
        const nr = curr.r + dr;
        const nc = curr.c + dc;
        if (!isWalkableCorridor(nr, nc)) continue;
        const nkey = `${nr},${nc}`;
        if (blocked.has(nkey)) continue;
        const ndist = curr.dist + 1;
        if (!visited.has(nkey) || visited.get(nkey) > ndist) {
          visited.set(nkey, ndist);
          reachableTiles.set(nkey, ndist);
          queue.push({ r: nr, c: nc, dist: ndist });
        }
      }
    }

    return {
      tiles: Array.from(reachableTiles.keys()).map(k => {
        const [r, c] = k.split(",").map(Number);
        return { r, c };
      }),
      rooms: Array.from(reachableRooms)
    };
  }

  function shuffle(arr, rng) {
    const rand = rng || Math.random;
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function rollDice(rng) {
    const rand = rng || Math.random;
    const d1 = Math.floor(rand() * 6) + 1;
    const d2 = Math.floor(rand() * 6) + 1;
    return { d1, d2, total: d1 + d2 };
  }

  function createGame(options) {
    const opts = options || {};
    const edition = opts.edition === "orchid" ? "orchid" : "white";
    const rng = opts.rng || Math.random;
    const suspects = getSuspects(edition);
    const suspectMeta = getSuspectMeta(edition);
    const playerCount = Math.max(3, Math.min(6, opts.playerCount || 6));
    const humanName = (opts.humanName || "Minä").trim() || "Minä";
    const humanSuspectIdx = Math.max(0, Math.min(5, opts.humanSuspectIdx || 0));

    // Order suspects so human is player 0, others fill clockwise
    const chosenSuspectIndices = [humanSuspectIdx];
    for (let i = 0; i < 6 && chosenSuspectIndices.length < playerCount; i++) {
      const idx = (humanSuspectIdx + 1 + i) % 6;
      if (!chosenSuspectIndices.includes(idx)) chosenSuspectIndices.push(idx);
    }

    // Secret envelope
    const shuffledSuspects = shuffle(suspects, rng);
    const shuffledWeapons = shuffle(WEAPONS, rng);
    const shuffledRooms = shuffle(ROOMS, rng);

    const envelope = {
      suspect: shuffledSuspects[0],
      weapon: shuffledWeapons[0],
      room: shuffledRooms[0]
    };

    const remainingDeck = shuffle(
      [
        ...shuffledSuspects.slice(1),
        ...shuffledWeapons.slice(1),
        ...shuffledRooms.slice(1)
      ],
      rng
    );

    const players = chosenSuspectIndices.map((sIdx, pIdx) => {
      const meta = suspectMeta[sIdx];
      return {
        idx: pIdx,
        name: pIdx === 0 ? humanName : meta.name,
        suspect: meta.name,
        color: meta.color,
        short: meta.short,
        isHuman: pIdx === 0,
        eliminated: false,
        cards: [],
        pos: { r: meta.start.r, c: meta.start.c, room: null },
        summonedToRoom: false
      };
    });

    remainingDeck.forEach((card, i) => {
      players[i % playerCount].cards.push(card);
    });

    // Track tokens for all 6 suspects (even unplayed ones, so they can be pulled into rooms)
    const suspectTokens = suspectMeta.map(meta => ({
      suspect: meta.name,
      color: meta.color,
      short: meta.short,
      pos: { r: meta.start.r, c: meta.start.c, room: null }
    }));

    return {
      edition,
      envelope,
      players,
      suspectTokens,
      turn: 0,
      turnNumber: 1,
      phase: "roll", // 'roll' | 'move' | 'suggest' | 'await_human_disprove' | 'end_turn' | 'game_over'
      dice: null,
      winner: null,
      pendingDisprove: null, // { asker, cards:[s,w,r], matchingCards:[] }
      lastEvent: "Peli alkoi! Heitä noppaa aloittaaksesi vuorosi.",
      guesses: [],
      aiKnowledge: players.map(p => ({
        seen: [...p.cards],
        notOwned: {} // card -> [playerIdx]
      }))
    };
  }

  function syncPlayerToken(game, playerIdx) {
    const p = game.players[playerIdx];
    const token = game.suspectTokens.find(t => t.suspect === p.suspect);
    if (token) {
      token.pos = { ...p.pos };
    }
  }

  function moveSuspectToRoom(game, suspectName, roomName) {
    const token = game.suspectTokens.find(t => t.suspect === suspectName);
    if (token) {
      token.pos = { r: null, c: null, room: roomName };
    }
    const player = game.players.find(p => p.suspect === suspectName);
    if (player) {
      player.pos = { r: null, c: null, room: roomName };
      player.summonedToRoom = true;
    }
  }

  function getOccupiedCorridorTiles(game, excludePlayerIdx) {
    const occupied = [];
    for (const p of game.players) {
      if (p.idx === excludePlayerIdx) continue;
      if (!p.pos.room && p.pos.r !== null && p.pos.c !== null) {
        occupied.push(`${p.pos.r},${p.pos.c}`);
      }
    }
    return occupied;
  }

  function findFirstDisprover(game, askerIdx, cards) {
    const n = game.players.length;
    const passed = [];
    for (let offset = 1; offset < n; offset++) {
      const pIdx = (askerIdx + offset) % n;
      const p = game.players[pIdx];
      const matches = cards.filter(c => p.cards.includes(c));
      if (matches.length > 0) {
        return { shower: pIdx, matches, passed };
      }
      passed.push(pIdx);
    }
    return { shower: -1, matches: [], passed };
  }

  function recordGuessInAI(game, askerIdx, cards, showerIdx, shownCard) {
    const n = game.players.length;
    let curr = (askerIdx + 1) % n;
    while (curr !== askerIdx && curr !== showerIdx) {
      for (const p of game.players) {
        if (p.isHuman) continue;
        const know = game.aiKnowledge[p.idx];
        for (const c of cards) {
          if (!know.notOwned[c]) know.notOwned[c] = [];
          if (!know.notOwned[c].includes(curr)) know.notOwned[c].push(curr);
        }
      }
      curr = (curr + 1) % n;
    }
    if (shownCard && !game.players[askerIdx].isHuman) {
      const know = game.aiKnowledge[askerIdx];
      if (!know.seen.includes(shownCard)) know.seen.push(shownCard);
    }
  }

  function resolveSuggestion(game, askerIdx, suspect, weapon, room, chosenCard) {
    const cards = [suspect, weapon, room];
    moveSuspectToRoom(game, suspect, room);

    const { shower, matches, passed } = findFirstDisprover(game, askerIdx, cards);

    // If human must choose which card to show an AI
    if (shower !== -1 && game.players[shower].isHuman && !chosenCard) {
      game.pendingDisprove = {
        asker: askerIdx,
        cards,
        matchingCards: matches
      };
      game.phase = "await_human_disprove";
      game.lastEvent = `${game.players[askerIdx].name} epäilee: ${suspect}, ${weapon}, ${room}. Valitse näytettävä kortti!`;
      return { status: "await_human_disprove", matches };
    }

    let shownCard = "";
    if (shower !== -1) {
      if (chosenCard && matches.includes(chosenCard)) {
        shownCard = chosenCard;
      } else {
        // AI chooses deterministically or randomly among matching cards
        shownCard = matches[0];
      }
    }

    // Visible to human only if human is the asker or the shower
    const visibleToHuman =
      shower !== -1 &&
      (game.players[askerIdx].isHuman || game.players[shower].isHuman)
        ? shownCard
        : "";

    const guessRecord = {
      id: Date.now() + Math.floor(Math.random() * 10000),
      asker: askerIdx,
      cards,
      shower,
      shownCard: visibleToHuman
    };

    game.guesses.push(guessRecord);
    recordGuessInAI(game, askerIdx, cards, shower, shownCard);
    game.pendingDisprove = null;

    if (shower === -1) {
      game.lastEvent = `${game.players[askerIdx].name} epäili (${suspect}, ${weapon}, ${room}) — kukaan ei voinut kumota!`;
    } else if (game.players[askerIdx].isHuman) {
      game.lastEvent = `${game.players[shower].name} näytti sinulle kortin: ${shownCard}!`;
    } else if (game.players[shower].isHuman) {
      game.lastEvent = `Näytit kortin "${shownCard}" pelaajalle ${game.players[askerIdx].name}.`;
    } else {
      game.lastEvent = `${game.players[askerIdx].name} epäili (${suspect}, ${weapon}, ${room}). ${game.players[shower].name} näytti kortin.`;
    }

    game.phase = "end_turn";
    return { status: "resolved", guessRecord, shower, shownCard, passed };
  }

  function resolveAccusation(game, playerIdx, suspect, weapon, room) {
    const correct =
      game.envelope.suspect === suspect &&
      game.envelope.weapon === weapon &&
      game.envelope.room === room;

    const player = game.players[playerIdx];

    if (correct) {
      game.winner = playerIdx;
      game.phase = "game_over";
      game.lastEvent = `🎉 ${player.name} ratkaisi murhan oikein! (${suspect}, ${weapon}, ${room})`;
      return { correct: true, gameOver: true };
    }

    player.eliminated = true;
    const activePlayers = game.players.filter(p => !p.eliminated);
    if (activePlayers.length <= 1) {
      game.winner = activePlayers.length === 1 ? activePlayers[0].idx : -1;
      game.phase = "game_over";
      game.lastEvent = `❌ ${player.name} syytti väärin (${suspect}, ${weapon}, ${room}) ja putosi pelistä. Peli päättyi!`;
      return { correct: false, gameOver: true };
    }

    game.lastEvent = `❌ ${player.name} syytti väärin (${suspect}, ${weapon}, ${room}) ja putosi pelistä!`;
    game.phase = "end_turn";
    return { correct: false, gameOver: false };
  }

  function advanceTurn(game) {
    if (game.phase === "game_over") return;
    const n = game.players.length;
    for (let step = 1; step <= n; step++) {
      const next = (game.turn + step) % n;
      if (!game.players[next].eliminated) {
        game.turn = next;
        game.turnNumber += 1;
        game.phase = "roll";
        game.dice = null;
        return;
      }
    }
    game.phase = "game_over";
  }

  function getAIUnseenByCategory(game, playerIdx) {
    const know = game.aiKnowledge[playerIdx];
    const seenSet = new Set(know.seen);
    return {
      suspects: getSuspects(game.edition).filter(c => !seenSet.has(c)),
      weapons: WEAPONS.filter(c => !seenSet.has(c)),
      rooms: ROOMS.filter(c => !seenSet.has(c))
    };
  }

  function runAITurn(game, rng) {
    const rand = rng || Math.random;
    const pIdx = game.turn;
    const player = game.players[pIdx];
    if (!player || player.isHuman || player.eliminated || game.phase === "game_over") {
      return { action: "noop" };
    }

    // 1. Check if AI has deduced the exact solution
    const unseen = getAIUnseenByCategory(game, pIdx);
    if (
      unseen.suspects.length === 1 &&
      unseen.weapons.length === 1 &&
      unseen.rooms.length === 1
    ) {
      const res = resolveAccusation(
        game,
        pIdx,
        unseen.suspects[0],
        unseen.weapons[0],
        unseen.rooms[0]
      );
      return { action: "accuse", ...res };
    }

    // 2. Movement: prefer secret passage if it leads to an unseen room
    let enteredRoom = null;
    if (player.summonedToRoom && player.pos.room && unseen.rooms.includes(player.pos.room)) {
      enteredRoom = player.pos.room;
      player.summonedToRoom = false;
    } else if (player.pos.room && ROOM_DEFS[player.pos.room].passageTo) {
      const dest = ROOM_DEFS[player.pos.room].passageTo;
      if (unseen.rooms.includes(dest)) {
        player.pos = { r: null, c: null, room: dest };
        player.summonedToRoom = false;
        syncPlayerToken(game, pIdx);
        enteredRoom = dest;
      }
    }

    if (!enteredRoom) {
      const dice = rollDice(rand);
      game.dice = dice;
      const occupied = getOccupiedCorridorTiles(game, pIdx);
      const moves = getReachableMoves(player.pos, dice.total, occupied);

      // Prefer entering an unseen room, else any reachable room
      const unseenReachable = moves.rooms.filter(r => unseen.rooms.includes(r));
      if (unseenReachable.length > 0) {
        enteredRoom = unseenReachable[Math.floor(rand() * unseenReachable.length)];
      } else if (moves.rooms.length > 0) {
        enteredRoom = moves.rooms[Math.floor(rand() * moves.rooms.length)];
      }

      if (enteredRoom) {
        player.pos = { r: null, c: null, room: enteredRoom };
        player.summonedToRoom = false;
        syncPlayerToken(game, pIdx);
      } else if (moves.tiles.length > 0) {
        // Move closer to the nearest unseen room's door
        const targetRooms = unseen.rooms.length > 0 ? unseen.rooms : ROOMS;
        let bestTile = moves.tiles[0];
        let bestDist = Infinity;
        for (const t of moves.tiles) {
          for (const rName of targetRooms) {
            for (const d of ROOM_DEFS[rName].doors) {
              const dist = Math.abs(t.r - d.r) + Math.abs(t.c - d.c);
              if (dist < bestDist) {
                bestDist = dist;
                bestTile = t;
              }
            }
          }
        }
        player.pos = { r: bestTile.r, c: bestTile.c, room: null };
        player.summonedToRoom = false;
        syncPlayerToken(game, pIdx);
        game.lastEvent = `${player.name} heitti ${dice.total} (${dice.d1}+${dice.d2}) ja liikkui käytävällä.`;
        game.phase = "end_turn";
        return { action: "move", dice };
      } else {
        game.lastEvent = `${player.name} heitti ${dice.total} eikä voinut liikkua.`;
        game.phase = "end_turn";
        return { action: "stuck", dice };
      }
    }

    // 3. Make suggestion in enteredRoom
    const susPool = unseen.suspects.length > 0 ? unseen.suspects : getSuspects(game.edition);
    const wepPool = unseen.weapons.length > 0 ? unseen.weapons : WEAPONS;
    const suspect = susPool[Math.floor(rand() * susPool.length)];
    const weapon = wepPool[Math.floor(rand() * wepPool.length)];

    const result = resolveSuggestion(game, pIdx, suspect, weapon, enteredRoom, null);
    return { action: "suggest", suspect, weapon, room: enteredRoom, ...result };
  }

  function defaultHandSizes(playerCount) {
    const n = Math.max(2, Math.min(6, Number(playerCount) || 4));
    const base = Math.floor(18 / n);
    const rem = 18 % n;
    return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
  }

  // --- PÄÄTTELYMOOTTORI (preserved & enhanced from Cluedo-etsivä) ---
  function computeDeduction(sheetState) {
    const edition = sheetState.edition || "white";
    const cards = allCards(edition);
    const players = sheetState.players || [];
    const n = players.length;
    const myCards = sheetState.myCards || [];
    const manual = sheetState.manual || {};
    const guesses = sheetState.guesses || [];
    const handSizes = sheetState.handSizes || [];

    const status = {};
    const isAuto = {};

    for (const c of cards) {
      status[c] = Array(n).fill("");
      isAuto[c] = Array(n).fill(false);
    }

    const setAuto = (c, p, val) => {
      if (!status[c] || p < 0 || p >= n) return false;
      if (status[c][p] === val) return false;
      if (manual[`${c}__${p}`] && manual[`${c}__${p}`] !== "maybe") return false;
      status[c][p] = val;
      isAuto[c][p] = true;
      return true;
    };

    // 1. Omat kortit (pelaaja 0)
    for (const c of cards) {
      if (myCards.includes(c)) {
        status[c][0] = "yes";
        isAuto[c][0] = true;
      } else if (myCards.length > 0) {
        status[c][0] = "no";
        isAuto[c][0] = true;
      }
    }

    // 2. Käsin tehdyt merkinnät
    for (const [k, v] of Object.entries(manual)) {
      const [c, pStr] = k.split("__");
      const p = Number(pStr);
      if (status[c] && p >= 0 && p < n && v) {
        status[c][p] = v;
        isAuto[c][p] = false;
      }
    }

    // 3. Arvausten suorat faktat
    const clues = [];
    for (const g of guesses) {
      if (g.asker >= n) continue;
      let curr = (g.asker + 1) % n;
      while (curr !== g.asker) {
        if (curr === g.shower) break;
        for (const c of g.cards) setAuto(c, curr, "no");
        curr = (curr + 1) % n;
      }
      if (g.shower >= 0 && g.shower < n) {
        if (g.shownCard) {
          setAuto(g.shownCard, g.shower, "yes");
        } else {
          clues.push({ player: g.shower, cards: g.cards });
        }
      }
    }

    // 4. Iteratiivinen päättely
    let changed = true;
    let guard = 0;
    while (changed && guard < 40) {
      changed = false;
      guard++;

      // 4a. Jos jollain pelaajalla on kortti, muilla ei voi olla sitä
      for (const c of cards) {
        const owner = status[c].indexOf("yes");
        if (owner !== -1) {
          for (let p = 0; p < n; p++) {
            if (p !== owner && setAuto(c, p, "no")) changed = true;
          }
        }
      }

      // 4b. Salaiset johtolangat: jos 2 kolmesta on 'no', 3. on pakko olla 'yes'
      for (const cl of clues) {
        if (cl.cards.some(c => status[c] && status[c][cl.player] === "yes")) continue;
        const possible = cl.cards.filter(c => status[c] && status[c][cl.player] !== "no");
        if (possible.length === 1) {
          if (setAuto(possible[0], cl.player, "yes")) changed = true;
        }
      }

      // 4c. Korttimääräpäättely per pelaaja
      for (let p = 0; p < n; p++) {
        const size = Number(handSizes[p]);
        if (!size || size <= 0) continue;
        let yesCount = 0;
        const unknown = [];
        for (const c of cards) {
          if (status[c][p] === "yes") yesCount++;
          else if (status[c][p] !== "no") unknown.push(c);
        }
        if (yesCount === size && unknown.length > 0) {
          for (const c of unknown) {
            if (setAuto(c, p, "no")) changed = true;
          }
        } else if (yesCount + unknown.length === size && unknown.length > 0) {
          for (const c of unknown) {
            if (setAuto(c, p, "yes")) changed = true;
          }
        }
      }
    }

    // 5. Ratkaisun tunnistus kategorioittain
    const solvedCards = new Set();
    const solution = { Epäillyt: "?", Aseet: "?", Huoneet: "?" };

    for (const cat of allCategories(edition)) {
      const allNo = cat.items.filter(c => status[c].every(v => v === "no"));
      if (allNo.length === 1) {
        solvedCards.add(allNo[0]);
        solution[cat.name] = allNo[0];
        continue;
      }
      const unowned = cat.items.filter(c => !status[c].includes("yes"));
      if (unowned.length === 1) {
        solvedCards.add(unowned[0]);
        solution[cat.name] = unowned[0];
      }
    }

    // 6. Aktiiviset (ratkaisemattomat) salaiset johtolangat & merkit taulukkoon
    const clueMarks = {};
    for (const c of cards) {
      clueMarks[c] = Array.from({ length: n }, () => []);
    }
    const activeClues = [];
    for (const cl of clues) {
      if (cl.cards.some(c => status[c] && status[c][cl.player] === "yes")) continue;
      const possible = cl.cards.filter(c => status[c] && status[c][cl.player] !== "no");
      if (possible.length >= 2) {
        const clueNum = activeClues.length + 1;
        activeClues.push({ num: clueNum, player: cl.player, cards: possible });
        for (const c of possible) {
          clueMarks[c][cl.player].push(clueNum);
        }
      }
    }

    // 7. Löydettyjen korttien määrä per pelaaja
    const yesCounts = Array(n).fill(0);
    for (const c of cards) {
      for (let p = 0; p < n; p++) {
        if (status[c][p] === "yes") yesCounts[p]++;
      }
    }

    return { status, isAuto, solvedCards, solution, clueMarks, activeClues, yesCounts };
  }

  function recommendNextGuess(sheetState, precomputed) {
    const edition = sheetState.edition || "white";
    const deduction = precomputed || computeDeduction(sheetState);
    const { status, solution, clueMarks } = deduction;
    const n = (sheetState.players || []).length;

    const allSolved =
      solution.Epäillyt !== "?" &&
      solution.Aseet !== "?" &&
      solution.Huoneet !== "?";

    if (allSolved) {
      return {
        suspect: solution.Epäillyt,
        weapon: solution.Aseet,
        room: solution.Huoneet,
        allSolved: true,
        reasons: ["Kaikki kolme korttia on jo päätelty — voit tehdä lopullisen syytöksen!"]
      };
    }

    const pickForCategory = (catName, items) => {
      const solved = solution[catName] !== "?";
      if (solved) {
        const own = items.find(c => status[c] && status[c][0] === "yes");
        if (own) {
          return {
            card: own,
            reason: `${catName} on jo ratkaistu (${solution[catName]}) → käytä omaa korttiasi "${own}" hämäykseksi, jotta muut eivät voi kumota sillä.`
          };
        }
        return {
          card: solution[catName],
          reason: `${catName} on jo ratkaistu (${solution[catName]}).`
        };
      }

      let bestCard = items[0];
      let bestScore = -1;
      let bestClues = 0;
      let bestUnknown = 0;

      for (const c of items) {
        const ownedBySomeone = status[c].includes("yes");
        let unknownOthers = 0;
        let clueHits = 0;
        for (let p = 1; p < n; p++) {
          if (status[c][p] !== "yes" && status[c][p] !== "no") unknownOthers++;
          if (clueMarks[c] && clueMarks[c][p]) clueHits += clueMarks[c][p].length;
        }
        const score = (ownedBySomeone ? 0 : 100) + unknownOthers * 10 + clueHits * 15;
        if (score > bestScore) {
          bestScore = score;
          bestCard = c;
          bestClues = clueHits;
          bestUnknown = unknownOthers;
        }
      }

      const detail = bestClues > 0
        ? `selvittää ${bestUnknown} avointa solua ja purkaa salaista johtolankaa`
        : `selvittää ${bestUnknown} avointa solua`;
      return { card: bestCard, reason: `${catName}: "${bestCard}" (${detail}).` };
    };

    const sPick = pickForCategory("Epäillyt", getSuspects(edition));
    const wPick = pickForCategory("Aseet", WEAPONS);
    const rPick = pickForCategory("Huoneet", ROOMS);

    return {
      suspect: sPick.card,
      weapon: wPick.card,
      room: rPick.card,
      allSolved: false,
      reasons: [sPick.reason, wPick.reason, rPick.reason]
    };
  }

  return {
    WEAPONS,
    ROOMS,
    BOARD_SIZE,
    ROOM_DEFS,
    CENTER_BOX,
    getSuspects,
    getSuspectMeta,
    allCategories,
    allCards,
    getCellInfo,
    getRoomsAtDoor,
    isWalkableCorridor,
    getReachableMoves,
    rollDice,
    createGame,
    syncPlayerToken,
    moveSuspectToRoom,
    getOccupiedCorridorTiles,
    findFirstDisprover,
    resolveSuggestion,
    resolveAccusation,
    advanceTurn,
    runAITurn,
    defaultHandSizes,
    computeDeduction,
    recommendNextGuess
  };
});
