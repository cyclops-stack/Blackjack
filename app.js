"use strict";

const SUITS = [
  { symbol: "♠", color: "black" },
  { symbol: "♥", color: "red" },
  { symbol: "♦", color: "red" },
  { symbol: "♣", color: "black" },
];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const MIN_BET = 25;
const MAX_BET = 500;
const BET_STEP = 25;
const CARD_DEAL_PAUSE = 150;

const elements = {
  balance: document.querySelector("#balance"),
  betAmount: document.querySelector("#bet-amount"),
  betLabel: document.querySelector("#bet-label"),
  betCard: document.querySelector("#bet-card"),
  betDown: document.querySelector("#bet-down"),
  betUp: document.querySelector("#bet-up"),
  table: document.querySelector("#blackjack-table"),
  tableCanvas: document.querySelector("#table-canvas"),
  sceneHandReadout: document.querySelector("#scene-hand-readout"),
  sceneError: document.querySelector("#scene-error"),
  zoomIn: document.querySelector("#zoom-in"),
  zoomOut: document.querySelector("#zoom-out"),
  cameraView: document.querySelector("#camera-view"),
  dealerHand: document.querySelector("#dealer-hand"),
  dealerTotal: document.querySelector("#dealer-total"),
  playerHands: document.querySelector("#player-hands"),
  message: document.querySelector("#round-message"),
  messageText: document.querySelector("#message-text"),
  dealButton: document.querySelector("#deal-button"),
  dealButtonText: document.querySelector("#deal-button-text"),
  hitButton: document.querySelector("#hit-button"),
  standButton: document.querySelector("#stand-button"),
  doubleButton: document.querySelector("#double-button"),
  splitButton: document.querySelector("#split-button"),
  actionHint: document.querySelector("#action-hint"),
  wins: document.querySelector("#wins"),
  losses: document.querySelector("#losses"),
  pushes: document.querySelector("#pushes"),
  resetButton: document.querySelector("#reset-button"),
  rulesButton: document.querySelector("#rules-button"),
  rulesDialog: document.querySelector("#rules-dialog"),
  closeRules: document.querySelector("#close-rules"),
};

const state = {
  bankroll: 1000,
  wager: 100,
  deck: [],
  playerHands: [],
  dealerHand: [],
  phase: "betting",
  hideHoleCard: false,
  canDouble: false,
  activeHandIndex: 0,
  splitUsed: false,
  cardAnimation: Promise.resolve(),
  sceneReady: true,
  stats: { wins: 0, losses: 0, pushes: 0 },
};
let tableScene = null;
const soundButton = document.querySelector("#sound");
let audio;
let output;
let enabled = true;
// Four 320 ms takes, each with a silent edit point between release and landing.
const TAKE_LENGTH = .320;
const RELEASE_LENGTH = .136;
const cardFile = fetch("./audio/deal.wav")
  .then(response => response.ok ? response.arrayBuffer() : null)
  .catch(() => null);
let cardBuffer;
let cardReady;
let lastTake = -1;

function unlockAudio() {
  if (!enabled || !window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    output = audio.createGain();
    output.connect(audio.destination);
    cardReady = cardFile.then(bytes => bytes && audio.decodeAudioData(bytes))
      .then(buffer => { cardBuffer = buffer; })
      .catch(() => { /* Keep the synthesized fallback if decoding fails. */ });
  }
  if (audio.state === "suspended") audio.resume();
}
document.addEventListener("pointerdown", unlockAudio);
document.addEventListener("pointerup", unlockAudio);
document.addEventListener("keydown", unlockAudio);
soundButton.onclick = () => {
  enabled = !enabled;
  soundButton.textContent = enabled ? "Sound on" : "Sound off";
  soundButton.setAttribute("aria-pressed", String(enabled));
  unlockAudio();
  if (output) output.gain.setTargetAtTime(enabled ? 1 : 0, audio.currentTime, .004);
  effect("chip");
};

function cardSlice(start, offset, duration, rate, volume) {
  const source = audio.createBufferSource();
  source.buffer = cardBuffer;
  source.playbackRate.value = rate;
  const gain = audio.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(output);
  source.start(start, offset, duration);
}

function dealSound() {
  if (!enabled || !audio) return;
  if (!cardBuffer) return effect("deal");
  const take = lastTake < 0 ? Math.floor(Math.random()*4)
    : (lastTake + 1 + Math.floor(Math.random()*3)) % 4;
  lastTake = take;
  const start = audio.currentTime;
  const rate = .97 + Math.random() * .06;
  const volume = .68 + Math.random() * .09;
  const offset = take * TAKE_LENGTH;
  const flight = elements.table.classList.contains("classic") ? .27 : tableScene.dealDuration;
  // The contact transient is about 90 ms into the second slice.
  const landing = Math.max(RELEASE_LENGTH / rate, flight - .11);
  cardSlice(start, offset, RELEASE_LENGTH, rate, volume);
  cardSlice(start + landing, offset + RELEASE_LENGTH, TAKE_LENGTH - RELEASE_LENGTH, rate, volume);
}

function effect(kind) {
  if (!enabled || !audio) return;
  const shuffle = kind === "shuffle";
  if (shuffle && cardBuffer) {
    for (let i = 0; i < 6; i++) {
      cardSlice(audio.currentTime + i * .023, (i % 4) * TAKE_LENGTH, RELEASE_LENGTH, 1.2 + Math.random() * .3, .38);
    }
    return;
  }
  const paper = shuffle || kind === "deal";
  const count = shuffle ? 12 : kind === "blackjack" ? 9 : kind === "win" ? 5 : paper ? 1 : 2;
  for (let i=0; i<count; i++) {
    const start = audio.currentTime + i*(shuffle ? .021 : .045);
    const duration = kind === "loss" ? .33 : paper ? .14 : .09;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(shuffle ? .055 : .095,start);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    gain.connect(output);
    let source;
    if (paper) {
      const noise = audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate);
      const samples = noise.getChannelData(0);
      for(let k=0;k<samples.length;k++) samples[k]=Math.random()*2-1;
      source = audio.createBufferSource();
      source.buffer = noise;
      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(4900,start);
      filter.frequency.exponentialRampToValueAtTime(750,start+duration);
      source.connect(filter).connect(gain);
    } else {
      source = audio.createOscillator();
      const low = kind === "loss";
      const hz = low ? 210 : 1700+Math.random()*1600;
      source.frequency.setValueAtTime(hz,start);
      source.frequency.exponentialRampToValueAtTime(low ? 65 : hz*.65,start+duration);
      source.connect(gain);
    }
    source.start(start);
    source.stop(start+duration);
  }
}

function celebrate(outcome) {
  if (outcome !== "win" && outcome !== "blackjack") return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const natural = outcome === "blackjack";
  for (let i=0;i<(natural ? 54 : 20);i++) {
    const spark = document.createElement("i");
    spark.className = "spark";
    spark.setAttribute("aria-hidden","true");
    spark.textContent = natural ? "✦" : "♦";
    elements.table.append(spark);
    const angle = Math.random()*Math.PI*2;
    const radius = 65+Math.random()*175;
    spark.animate([{opacity:0},{opacity:1,offset:.18},
      {transform:"translate("+Math.cos(angle)*radius+"px,"+Math.sin(angle)*radius+"px) rotate(220deg)",opacity:0}],
      {duration:natural ? 1550 : 1050,delay:Math.random()*180,fill:"both"}).onfinish=()=>spark.remove();
  }
}

function readSavedSession() {
  try {
    const saved = JSON.parse(localStorage.getItem("green-room-blackjack"));
    if (!saved || typeof saved !== "object") return;
    if (Number.isFinite(saved.bankroll) && saved.bankroll >= 0) state.bankroll = saved.bankroll;
    if (saved.stats && ["wins", "losses", "pushes"].every((key) =>
      Number.isInteger(saved.stats[key]) && saved.stats[key] >= 0
    )) {
      state.stats = { ...saved.stats };
    }
  } catch {
    return;
  }
}

function saveSession() {
  try {
    localStorage.setItem("green-room-blackjack", JSON.stringify({
      bankroll: state.bankroll,
      stats: state.stats,
    }));
  } catch {
    // The game remains playable when browser storage is unavailable.
  }
}

function createDeck() {
  const cards = [];
  for (let deck = 0; deck < 6; deck += 1) {
    for (const suit of SUITS) {
      for (const rank of RANKS) cards.push({ rank, suit: suit.symbol, color: suit.color });
    }
  }
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function drawCard() {
  if (state.deck.length === 0) state.deck = createDeck();
  return state.deck.pop();
}

function scoreHand(hand) {
  let total = 0;
  let aces = 0;
  for (const card of hand) {
    if (card.rank === "A") {
      total += 11;
      aces += 1;
    } else {
      total += ["J", "Q", "K"].includes(card.rank) ? 10 : Number(card.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, soft: aces > 0 };
}

function handValue(hand) {
  return scoreHand(hand).total;
}

function visibleTotal(hand) {
  const { total, soft } = scoreHand(hand);
  return soft && total < 21 ? `${total - 10}/${total}` : String(total);
}

function isBlackjack(hand) {
  return hand.length === 2 && handValue(hand) === 21;
}

function cardMarkup(card, hidden = false, attributes = "") {
  if (hidden) return `<div class="playing-card card-back"${attributes} aria-label="Face-down card"></div>`;
  const face = ["J", "Q", "K"].includes(card.rank);
  const faceMark = { J: "J", Q: "Q", K: "K" }[card.rank];
  return `<div class="playing-card ${card.color === "red" ? "card-red" : ""} ${face ? "card-face" : ""}"${attributes} aria-label="${card.rank} of ${card.suit === "♠" ? "spades" : card.suit === "♥" ? "hearts" : card.suit === "♦" ? "diamonds" : "clubs"}">
    <span class="card-corner">${card.rank}<span>${card.suit}</span></span>
    <span class="card-center" aria-hidden="true">${face ? faceMark : card.suit}</span>
  </div>`;
}

function renderHand(container, hand, hiddenIndex = -1) {
  container.innerHTML = hand.map((card, index) =>
    cardMarkup(card, index === hiddenIndex, `data-card-index="${index}"`)
  ).join("");
}

function displayTotal(hand, hideHoleCard = false) {
  if (!hand.length) return "";
  if (hideHoleCard) return `Showing ${visibleTotal([hand[0]])}`;
  return `Total ${visibleTotal(hand)}`;
}

function canSplit(hand = state.playerHands[state.activeHandIndex]) {
  return state.phase === "player" && !state.splitUsed && hand?.cards.length === 2 &&
    hand.cards[0].rank === hand.cards[1].rank && state.bankroll >= hand.wager;
}

function renderPlayerHands() {
  elements.playerHands.innerHTML = state.playerHands.map((hand, index) => {
    const active = ["player", "dealing"].includes(state.phase) && index === state.activeHandIndex;
    const cards = hand.cards.map((card, cardIndex) =>
      cardMarkup(card, false, `data-hand-index="${index}" data-card-index="${cardIndex}"`)
    ).join("");
    return `<div class="player-hand-slot${active ? " active-hand" : ""}" aria-label="Hand ${index + 1}">
      <span class="hand-caption">${active ? "YOUR TURN · " : ""}HAND ${index + 1} · $${hand.wager}</span>
      <div class="hand-row player-hand">${cards}</div>
      <span class="hand-total">Total ${visibleTotal(hand.cards)}${hand.stood && handValue(hand.cards) > 21 ? " · Bust" : ""}</span>
    </div>`;
  }).join("");
}

function visibleCards(cards,hideSecond=false) {
  if (!cards.length) return "";
  return '<div class="mini-cards">'+cards.map((card,i)=>{
    if(hideSecond && i===1) return '<b class="concealed" aria-label="Face down">?</b>';
    return '<b class="'+card.color+'">'+card.rank+card.suit+'</b>';
  }).join("")+'</div>';
}

const classic = document.querySelector("#classic");
const immersive = document.querySelector("#immersive");
const houseRow = document.querySelector("#house-row");
const seatRow = document.querySelector("#seat-row");
const seen = new WeakSet();

function layoutHand(cards, label, active, hidden = false) {
  const total = visibleTotal(hidden ? cards.slice(0, 1) : cards);
  const faces = cards.map((card, i) => {
    const fresh = !seen.has(card);
    seen.add(card);
    const down = hidden && i === 1;
    const content = down ? "" : `<span>${card.rank}<small>${card.suit}</small></span><i>${card.suit}</i>`;
    return `<div class="face ${down ? "down" : card.color} ${fresh ? "fresh" : ""}" style="z-index:${i+1}">${content}</div>`;
  }).join("");
  const score = cards.length ? `<strong>${total}</strong>` : "";
  return `<div class="seat ${active ? "turn" : ""}">
    <div class="seat-label-flat">${label} ${score}</div>
    <div class="spread" style="--steps:${Math.max(1,cards.length-1)}">${faces || '<div class="outline-card">♠</div>'}</div>
  </div>`;
}

function render() {
  const isPlaying = state.phase === "player";
  const isBetting = state.phase === "betting";
  const canBet = state.bankroll >= MIN_BET;
  const hand = state.playerHands[state.activeHandIndex];
  elements.balance.textContent = state.bankroll.toLocaleString("en-US");
  elements.betAmount.value = state.wager;
  elements.betAmount.disabled = !canBet;
  elements.betLabel.textContent = ["player", "dealing", "dealer"].includes(state.phase) ? "NEXT HAND BET" : "YOUR BET";
  elements.betDown.disabled = !canBet || state.wager <= MIN_BET;
  elements.betUp.disabled = !canBet || state.wager >= Math.min(MAX_BET, state.bankroll);
  elements.betCard.style.opacity = canBet ? "1" : ".55";
  elements.betCard.style.pointerEvents = canBet ? "auto" : "none";
  elements.dealButton.disabled = !state.sceneReady || (isBetting && !canBet);
  elements.dealButtonText.textContent = !state.sceneReady
    ? "Loading 3D table…"
    : isBetting ? "Deal cards" : state.phase === "settled" ? "New hand" : "Hand in play";
  elements.dealButton.hidden = ["player", "dealing", "dealer"].includes(state.phase);
  elements.hitButton.disabled = !isPlaying;
  elements.standButton.disabled = !isPlaying;
  elements.doubleButton.disabled = !isPlaying || !state.canDouble || !hand || state.bankroll < hand.wager;
  elements.splitButton.disabled = !canSplit(hand);
  elements.actionHint.textContent = state.phase === "dealing"
    ? (state.playerHands[0]?.cards.length ? "Dealer is dealing the cards…" : "Shuffling…")
    : isPlaying
    ? `Hand ${state.activeHandIndex + 1} · wager $${hand.wager.toLocaleString("en-US")} · choose your move`
    : isBetting && !canBet
      ? "No chips left — reset your session to play again"
      : isBetting
        ? "Choose your wager, then deal"
        : "Place your next wager when you're ready";
  renderPlayerHands();
  renderHand(elements.dealerHand, state.dealerHand, state.hideHoleCard ? 1 : -1);
  elements.dealerTotal.textContent = displayTotal(state.dealerHand, state.hideHoleCard);
  elements.sceneHandReadout.innerHTML = `
    <div><span>DEALER</span><strong>${displayTotal(state.dealerHand, state.hideHoleCard) || "Waiting for deal"}</strong>${visibleCards(state.dealerHand,state.hideHoleCard)}</div>
    ${state.playerHands.map((hand, index) => {
      const active = ["player", "dealing"].includes(state.phase) && index === state.activeHandIndex;
      return `<div class="${active ? "active-hand-readout" : ""}"><span>${active ? "YOUR TURN · " : ""}HAND ${index + 1} · $${hand.wager}</span><strong>${displayTotal(hand.cards)}</strong>${visibleCards(hand.cards)}</div>`;
    }).join("")}`;
  houseRow.innerHTML = layoutHand(state.dealerHand,"Dealer",false,state.hideHoleCard);
  seatRow.innerHTML = state.playerHands.length ? state.playerHands.map((h,i)=>
    layoutHand(h.cards,state.playerHands.length===1 ? "You" : "Hand "+(i+1),isPlaying && state.activeHandIndex===i)
  ).join("") : layoutHand([],"You",false);
  if (tableScene && !elements.table.classList.contains("classic")) {
    state.cardAnimation = tableScene.update({
      dealerHand: state.dealerHand,
      playerHands: state.playerHands,
      activeHandIndex: state.activeHandIndex,
      hideHoleCard: state.hideHoleCard,
      phase: state.phase,
      wager: state.playerHands.length ? state.playerHands.reduce((total,h)=>total+h.wager,0) : state.wager,
      outcome: state.phase === "settled" ? state.outcome : "",
      result: elements.message.dataset.result || "",
    });
  }
  else state.cardAnimation = pause(170);
  elements.wins.textContent = state.stats.wins;
  elements.losses.textContent = state.stats.losses;
  elements.pushes.textContent = state.stats.pushes;
  updateChipSelection();
}

async function dealPlayerCard(handIndex) {
  const hand = state.playerHands[handIndex];
  hand.cards.push(drawCard());
  render();
  dealSound();
  await state.cardAnimation;
  await pause(CARD_DEAL_PAUSE);
}

async function dealDealerCard() {
  state.dealerHand.push(drawCard());
  render();
  dealSound();
  await state.cardAnimation;
  await pause(CARD_DEAL_PAUSE);
}

function updateChipSelection() {
  document.querySelectorAll(".chip").forEach((chip) => {
    const selected = Number(chip.dataset.bet) === state.wager;
    chip.classList.toggle("selected", selected);
    chip.setAttribute("aria-pressed", String(selected));
  });
}

function setMessage(message, result = "") {
  elements.messageText.textContent = message;
  elements.message.dataset.result = result;
  elements.table.dataset.result = result;
}

function pause(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function setWager(value) {
  if (state.bankroll < MIN_BET) return;
  effect("chip");
  const rounded = Math.round(Number(value) / BET_STEP) * BET_STEP;
  state.wager = Math.min(Math.max(rounded, MIN_BET), Math.min(MAX_BET, Math.max(MIN_BET, state.bankroll)));
  render();
}

async function startRound() {
  if (state.phase !== "betting" || state.bankroll < MIN_BET) return;
  const amount = Math.min(Math.max(Math.round(Number(elements.betAmount.value) / BET_STEP) * BET_STEP, MIN_BET), MAX_BET);
  if (!Number.isFinite(amount) || amount > state.bankroll) {
    setMessage("Choose a bet within your available balance");
    elements.betAmount.focus();
    return;
  }
  elements.cameraView.value="player";
  tableScene?.setView("player");
  state.wager = amount;
  state.bankroll -= amount;
  state.wager = Math.min(state.wager, Math.min(MAX_BET, Math.max(MIN_BET, state.bankroll)));
  state.deck = createDeck();
  state.playerHands = [{ cards: [], wager: amount, splitAces: false, stood: false }];
  state.dealerHand = [];
  state.phase = "dealing";
  state.hideHoleCard = false;
  state.canDouble = true;
  state.activeHandIndex = 0;
  state.splitUsed = false;
  setMessage("Dealer is shuffling…");
  render();
  saveSession();
  if (enabled && audio) {
    if (!cardBuffer) await Promise.race([cardReady, pause(100)]);
    effect("shuffle");
  }
  await pause(600);
  setMessage("Dealer is dealing…");
  await dealPlayerCard(0);
  await dealDealerCard();
  await dealPlayerCard(0);
  state.hideHoleCard = true;
  await dealDealerCard();
  state.phase = "player";
  setMessage("Your move — hit, stand, or double");
  render();

  const playerNatural = isBlackjack(state.playerHands[0].cards);
  const dealerNatural = isBlackjack(state.dealerHand);
  if (playerNatural || dealerNatural) {
    state.hideHoleCard = false;
    if (playerNatural && dealerNatural) settleRound("push");
    else if (playerNatural) settleRound("blackjack");
    else settleRound("loss");
  }
}

async function hit() {
  if (state.phase !== "player") return;
  const handIndex = state.activeHandIndex;
  state.canDouble = false;
  state.phase = "dealing";
  render();
  await dealPlayerCard(handIndex);
  state.phase = "player";
  const hand = state.playerHands[handIndex];
  const total = handValue(hand.cards);
  if (total > 21) finishActiveHand();
  else if (total === 21) finishActiveHand();
  else {
    setMessage(`Hand ${state.activeHandIndex + 1} — hit or stand`);
    render();
  }
}

function finishActiveHand() {
  if (state.phase !== "player") return;
  state.playerHands[state.activeHandIndex].stood = true;
  state.canDouble = false;
  const nextHandIndex = state.playerHands.findIndex((hand, index) =>
    index > state.activeHandIndex && !hand.stood
  );
  if (nextHandIndex !== -1) {
    state.activeHandIndex = nextHandIndex;
    const nextHand = state.playerHands[nextHandIndex];
    state.canDouble = !nextHand.splitAces && nextHand.cards.length === 2;
    setMessage(`Hand ${nextHandIndex + 1} — your move`);
    render();
    return;
  }
  playDealerHand();
}

async function playDealerHand() {
  state.phase = "dealer";
  state.hideHoleCard = false;
  render();
  await state.cardAnimation;
  const hasLiveHand = state.playerHands.some((hand) => handValue(hand.cards) <= 21);
  while (hasLiveHand && handValue(state.dealerHand) < 17) await dealDealerCard();
  settleRound();
}

function stand() {
  if (state.phase !== "player") return;
  finishActiveHand();
}

async function doubleDown() {
  const hand = state.playerHands[state.activeHandIndex];
  if (state.phase !== "player" || !state.canDouble || !hand || state.bankroll < hand.wager) return;
  state.bankroll -= hand.wager;
  hand.wager *= 2;
  state.canDouble = false;
  state.phase = "dealing";
  render();
  await dealPlayerCard(state.activeHandIndex);
  state.phase = "player";
  finishActiveHand();
}

async function splitHand() {
  if (!canSplit()) return;
  const hand = state.playerHands[state.activeHandIndex];
  const splitAces = hand.cards[0].rank === "A";
  state.bankroll -= hand.wager;
  state.playerHands = [
    { cards: [hand.cards[0]], wager: hand.wager, splitAces, stood: false },
    { cards: [hand.cards[1]], wager: hand.wager, splitAces, stood: false },
  ];
  state.phase = "dealing";
  render();
  await dealPlayerCard(0);
  await dealPlayerCard(1);
  state.playerHands.forEach((splitHand) => {
    if (splitAces) splitHand.stood = true;
    if (handValue(splitHand.cards) === 21) splitHand.stood = true;
  });
  state.splitUsed = true;
  state.phase = "player";
  state.activeHandIndex = state.playerHands.findIndex((splitHand) => !splitHand.stood);
  state.canDouble = state.activeHandIndex !== -1 &&
    !state.playerHands[state.activeHandIndex].splitAces;
  if (state.activeHandIndex === -1) {
    setMessage(splitAces ? "Split aces receive one card each" : "Both hands have 21");
    await playDealerHand();
    return;
  }
  setMessage(`Hand ${state.activeHandIndex + 1} — your move`);
  render();
}

function settleRound(forcedResult = null) {
  state.hideHoleCard = false;
  state.phase = "settled";
  state.canDouble = false;
  const dealerTotal = handValue(state.dealerHand);
  const outcomes = state.playerHands.map((hand) => {
    if (forcedResult) return forcedResult;
    const playerTotal = handValue(hand.cards);
    if (playerTotal > 21) return "loss";
    if (dealerTotal > 21 || playerTotal > dealerTotal) return "win";
    if (playerTotal < dealerTotal) return "loss";
    return "push";
  });
  const messages = [];
  for (const [index, result] of outcomes.entries()) {
    const hand = state.playerHands[index];
    if (result === "blackjack") {
      state.bankroll += hand.wager * 2.5;
      state.stats.wins += 1;
      messages.push("Blackjack! You win 3:2");
    } else if (result === "win") {
      state.bankroll += hand.wager * 2;
      state.stats.wins += 1;
      messages.push(state.playerHands.length > 1 ? `Hand ${index + 1} wins` : "You win — well played");
    } else if (result === "push") {
      state.bankroll += hand.wager;
      state.stats.pushes += 1;
      messages.push(state.playerHands.length > 1 ? `Hand ${index + 1} pushes` : "Push — your bet is returned");
    } else {
      state.stats.losses += 1;
      messages.push(state.playerHands.length > 1
        ? `Hand ${index + 1} loses`
        : handValue(hand.cards) > 21 ? "Bust — dealer takes the hand" : "Dealer wins this hand");
    }
  }
  saveSession();
  const allSame = outcomes.every((result) => result === outcomes[0]);
  const message = messages.join(" · ");
  const net = outcomes.reduce((sum,r,i)=>sum+state.playerHands[i].wager*
    (r==="loss" ? -1 : r==="push" ? 0 : r==="blackjack" ? 1.5 : 1),0);
  state.outcome = allSame ? outcomes[0] : net>0 ? "win" : net<0 ? "loss" : "push";
  setMessage(message,state.outcome);
  effect(state.outcome === "push" ? "chip" : state.outcome);
  celebrate(state.outcome);
  render();
}

function resetSession() {
  if (["player", "dealing", "dealer"].includes(state.phase)) return;
  state.bankroll = 1000;
  state.wager = 100;
  state.stats = { wins: 0, losses: 0, pushes: 0 };
  state.playerHands = [];
  state.dealerHand = [];
  state.phase = "betting";
  state.hideHoleCard = false;
  state.canDouble = false;
  state.activeHandIndex = 0;
  state.splitUsed = false;
  saveSession();
  setMessage("Session reset — place your bet to get started");
  render();
}

elements.betDown.addEventListener("click", () => setWager(state.wager - BET_STEP));
elements.betUp.addEventListener("click", () => setWager(state.wager + BET_STEP));
elements.betAmount.addEventListener("change", () => setWager(elements.betAmount.value));
elements.betAmount.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    setWager(elements.betAmount.value);
    startRound();
  }
});
document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => setWager(Number(chip.dataset.bet)));
});
elements.dealButton.addEventListener("click", () => {
  if (state.phase === "betting" || state.phase === "settled") {
    if (state.phase === "settled") {
      state.phase = "betting";
      state.playerHands = [];
      state.dealerHand = [];
      state.wager = Math.min(state.wager, Math.min(MAX_BET, Math.max(MIN_BET, state.bankroll)));
      state.activeHandIndex = 0;
      state.splitUsed = false;
      setMessage("Place your bet to get started");
      render();
    } else {
      startRound();
    }
  }
});
elements.hitButton.addEventListener("click", hit);
elements.standButton.addEventListener("click", stand);
elements.doubleButton.addEventListener("click", doubleDown);
elements.splitButton.addEventListener("click", splitHand);
elements.resetButton.addEventListener("click", resetSession);
elements.rulesButton.addEventListener("click", () => elements.rulesDialog.showModal());
elements.closeRules.addEventListener("click", () => elements.rulesDialog.close());
elements.rulesDialog.addEventListener("click", (event) => {
  if (event.target === elements.rulesDialog) elements.rulesDialog.close();
});
document.addEventListener("keydown", (event) => {
  if (elements.rulesDialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key.toLowerCase() === "h") hit();
  if (event.key.toLowerCase() === "s") stand();
  if (event.key.toLowerCase() === "d") doubleDown();
  if (event.key.toLowerCase() === "p") splitHand();
});

readSavedSession();
render();

function selectTable(flat) {
  elements.table.classList.toggle("classic",flat);
  classic.setAttribute("aria-pressed",String(flat));
  immersive.setAttribute("aria-pressed",String(!flat));
  render();
}
classic.onclick = () => selectTable(true);
immersive.onclick = async () => {
  if (!tableScene) {
    immersive.disabled = true;
    try {
      const {createBlackjackScene} = await import("./table3d.js");
      tableScene = createBlackjackScene(elements.tableCanvas);
      elements.zoomIn.onclick = () => tableScene.zoom(-1);
      elements.zoomOut.onclick = () => tableScene.zoom(1);
      elements.cameraView.onchange = () => tableScene.setView(elements.cameraView.value);
    } catch (error) {
      console.error(error);
      immersive.textContent = "3D unavailable";
      return;
    }
    immersive.disabled = false;
  }
  tableScene.setView(elements.cameraView.value);
  selectTable(false);
};
