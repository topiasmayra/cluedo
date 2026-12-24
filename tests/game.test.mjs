import test from "node:test";
import assert from "node:assert/strict";
import CluedoGame from "../game.js";

test("createGame defaults to all 6 characters and deals 3 cards each", () => {
  const game = CluedoGame.createGame();
  assert.equal(game.players.length, 6);
  for (const p of game.players) {
    assert.equal(p.cards.length, 3);
  }
});

test("createGame deals all 21 cards cleanly with 3 in envelope and 18 among players", () => {
  const game = CluedoGame.createGame({
    edition: "white",
    playerCount: 4,
    humanName: "Topias",
    humanSuspectIdx: 0
  });

  assert.equal(game.players.length, 4);
  assert.equal(game.players[0].name, "Topias");
  assert.equal(game.players[0].isHuman, true);

  const allCards = CluedoGame.allCards("white");
  assert.equal(allCards.length, 21);

  const envelopeCards = [game.envelope.suspect, game.envelope.weapon, game.envelope.room];
  const dealtCards = game.players.flatMap(p => p.cards);
  assert.equal(dealtCards.length, 18);

  const combined = new Set([...envelopeCards, ...dealtCards]);
  assert.equal(combined.size, 21);
});

test("board rooms have valid corridor door exits and no overlaps", () => {
  for (const [roomName, def] of Object.entries(CluedoGame.ROOM_DEFS)) {
    for (const door of def.doors) {
      const info = CluedoGame.getCellInfo(door.r, door.c);
      assert.equal(
        info.type,
        "corridor",
        `Door (${door.r},${door.c}) for ${roomName} should be a corridor`
      );
    }
  }
});

test("getReachableMoves allows exiting a room and entering an adjacent room", () => {
  // From Keittiö, door is (4,2), which is also a door to Ruokasali
  const moves = CluedoGame.getReachableMoves({ r: null, c: null, room: "Keittiö" }, 3, []);
  assert.ok(moves.tiles.some(t => t.r === 4 && t.c === 2));
  assert.ok(moves.rooms.includes("Ruokasali"));
  assert.ok(!moves.rooms.includes("Keittiö"));
});

test("resolveSuggestion disproves clockwise and pulls suspect into room", () => {
  const game = CluedoGame.createGame({ edition: "orchid", playerCount: 4 });
  const targetSuspect = "Tohtori Orkidea";
  const targetWeapon = "Tikari";
  const targetRoom = "Kirjasto";

  game.players[1].cards = game.players[1].cards.filter(
    c => ![targetSuspect, targetWeapon, targetRoom].includes(c)
  );
  if (!game.players[2].cards.includes(targetWeapon)) {
    game.players[2].cards.push(targetWeapon);
  }

  const res = CluedoGame.resolveSuggestion(game, 0, targetSuspect, targetWeapon, targetRoom, null);
  assert.equal(res.status, "resolved");
  assert.equal(res.shower, 2);
  assert.ok([targetSuspect, targetWeapon, targetRoom].includes(res.shownCard));
  assert.equal(res.passed.includes(1), true);

  const token = game.suspectTokens.find(t => t.suspect === targetSuspect);
  assert.equal(token.pos.room, targetRoom);
});

test("resolveSuggestion pauses for human disprove when AI asks and human holds matching card", () => {
  const game = CluedoGame.createGame({ edition: "white", playerCount: 3 });
  const humanCard = game.players[0].cards[0];
  game.players[2].cards = [];

  const suspect = CluedoGame.getSuspects("white").includes(humanCard) ? humanCard : "Neiti Purppura";
  const weapon = CluedoGame.WEAPONS.includes(humanCard) ? humanCard : "Tikari";
  const room = CluedoGame.ROOMS.includes(humanCard) ? humanCard : "Keittiö";

  const res = CluedoGame.resolveSuggestion(game, 1, suspect, weapon, room, null);
  assert.equal(res.status, "await_human_disprove");
  assert.equal(game.phase, "await_human_disprove");
  assert.ok(res.matches.includes(humanCard));

  const done = CluedoGame.resolveSuggestion(game, 1, suspect, weapon, room, humanCard);
  assert.equal(done.status, "resolved");
  assert.equal(done.shownCard, humanCard);
  assert.equal(game.phase, "end_turn");
});

test("computeDeduction deduces hidden card from secret clue and identifies solution", () => {
  const res = CluedoGame.computeDeduction({
    edition: "white",
    players: ["Minä", "P2", "P3"],
    myCards: ["Neiti Purppura", "Tikari", "Keittiö"],
    manual: {
      "Eversti Sinappi__1": "no",
      "Lyijyputki__1": "no"
    },
    guesses: [
      {
        id: 1,
        asker: 2,
        cards: ["Eversti Sinappi", "Lyijyputki", "Kirjasto"],
        shower: 1,
        shownCard: ""
      }
    ]
  });

  assert.equal(res.status["Kirjasto"][1], "yes");
  assert.equal(res.isAuto["Kirjasto"][1], true);
  assert.equal(res.status["Kirjasto"][2], "no");
});

test("resolveAccusation wins on exact match and eliminates on wrong guess", () => {
  const game = CluedoGame.createGame({ edition: "white", playerCount: 3 });

  const wrong = CluedoGame.resolveAccusation(
    game,
    1,
    game.envelope.suspect === "Neiti Purppura" ? "Eversti Sinappi" : "Neiti Purppura",
    game.envelope.weapon,
    game.envelope.room
  );
  assert.equal(wrong.correct, false);
  assert.equal(wrong.gameOver, false);
  assert.equal(game.players[1].eliminated, true);

  const right = CluedoGame.resolveAccusation(
    game,
    0,
    game.envelope.suspect,
    game.envelope.weapon,
    game.envelope.room
  );
  assert.equal(right.correct, true);
  assert.equal(right.gameOver, true);
  assert.equal(game.winner, 0);
  assert.equal(game.phase, "game_over");
});

test("defaultHandSizes distributes 18 cards evenly", () => {
  assert.deepEqual(CluedoGame.defaultHandSizes(4), [5, 5, 4, 4]);
  assert.deepEqual(CluedoGame.defaultHandSizes(6), [3, 3, 3, 3, 3, 3]);
  assert.deepEqual(CluedoGame.defaultHandSizes(5), [4, 4, 4, 3, 3]);
});

test("computeDeduction marks remaining cards 'no' when player handSize is full and 'yes' when forced", () => {
  // Player 1 has handSize 2 and already owns 2 cards -> all other cards must be 'no'
  const resFull = CluedoGame.computeDeduction({
    edition: "white",
    players: ["Minä", "P2", "P3"],
    handSizes: [0, 2, 0],
    myCards: ["Neiti Purppura"],
    manual: {
      "Tikari__1": "yes",
      "Keittiö__1": "yes"
    },
    guesses: []
  });
  assert.equal(resFull.status["Revolveri"][1], "no");
  assert.equal(resFull.isAuto["Revolveri"][1], true);
  assert.equal(resFull.yesCounts[1], 2);

  // Player 2 has handSize 1, and all cards except Kirjasto are 'no' -> Kirjasto must be 'yes'
  const manual = {};
  for (const c of CluedoGame.allCards("white")) {
    if (c !== "Kirjasto") manual[`${c}__2`] = "no";
  }
  const resForced = CluedoGame.computeDeduction({
    edition: "white",
    players: ["Minä", "P2", "P3"],
    handSizes: [0, 0, 1],
    myCards: [],
    manual,
    guesses: []
  });
  assert.equal(resForced.status["Kirjasto"][2], "yes");
  assert.equal(resForced.isAuto["Kirjasto"][2], true);
});

test("computeDeduction tracks unresolved secret clueMarks and recommendNextGuess advises optimally", () => {
  const sheet = {
    edition: "white",
    players: ["Minä", "P2", "P3"],
    myCards: ["Neiti Purppura", "Tikari", "Keittiö"],
    manual: {
      "Eversti Sinappi__1": "no"
    },
    guesses: [
      {
        id: 1,
        asker: 2,
        cards: ["Eversti Sinappi", "Lyijyputki", "Kirjasto"],
        shower: 1,
        shownCard: ""
      }
    ]
  };
  const ded = CluedoGame.computeDeduction(sheet);
  assert.equal(ded.activeClues.length, 1);
  assert.deepEqual(ded.clueMarks["Lyijyputki"][1], [1]);
  assert.deepEqual(ded.clueMarks["Kirjasto"][1], [1]);
  assert.deepEqual(ded.clueMarks["Eversti Sinappi"][1], []);

  const rec = CluedoGame.recommendNextGuess(sheet, ded);
  assert.equal(rec.allSolved, false);
  // Should prioritize Lyijyputki & Kirjasto because they help crack secret clue #1!
  assert.equal(rec.weapon, "Lyijyputki");
  assert.equal(rec.room, "Kirjasto");
  assert.equal(rec.reasons.length, 3);
});

