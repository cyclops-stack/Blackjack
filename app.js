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

const elements = {
  balance: document.querySelector("#balance"),
  betAmount: document.querySelector("#bet-amount"),
  betCard: document.querySelector("#bet-card"),
  betDown: document.querySelector("#bet-down"),
  betUp: document.querySelector("#bet-up"),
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
  animateInitialDeal: false,
  stats: { wins: 0, losses: 0, pushes: 0 },
};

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
  return state.deck.pop();
}

function handValue(hand) {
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
  return total;
}

function isBlackjack(hand) {
  return hand.length === 2 && handValue(hand) === 21;
}

function cardMarkup(card, hidden = false, index = 0, animate = false) {
  const animationDelay = animate && index > 0 ? ` style="animation-delay:${index * 160}ms"` : "";
  if (hidden) return `<div class="playing-card card-back" aria-label="Face-down card"${animationDelay}></div>`;
  const face = ["J", "Q", "K"].includes(card.rank);
  const faceMark = { J: "J", Q: "Q", K: "K" }[card.rank];
  return `<div class="playing-card ${card.color === "red" ? "card-red" : ""} ${face ? "card-face" : ""}" aria-label="${card.rank} of ${card.suit === "♠" ? "spades" : card.suit === "♥" ? "hearts" : card.suit === "♦" ? "diamonds" : "clubs"}"${animationDelay}>
    <span class="card-corner">${card.rank}<span>${card.suit}</span></span>
    <span class="card-center" aria-hidden="true">${face ? faceMark : card.suit}</span>
  </div>`;
}

function renderHand(container, hand, hiddenIndex = -1, animate = false) {
  container.innerHTML = hand.map((card, index) =>
    cardMarkup(card, index === hiddenIndex, index, animate)
  ).join("");
}

function displayTotal(hand, hideHoleCard = false) {
  if (!hand.length) return "";
  if (hideHoleCard) return `Showing ${handValue([hand[0]])}`;
  return `Total ${handValue(hand)}`;
}

function canSplit(hand = state.playerHands[state.activeHandIndex]) {
  return state.phase === "player" && !state.splitUsed && hand?.cards.length === 2 &&
    hand.cards[0].rank === hand.cards[1].rank && state.bankroll >= hand.wager;
}

function renderPlayerHands(animate) {
  elements.playerHands.innerHTML = state.playerHands.map((hand, index) => {
    const active = state.phase === "player" && index === state.activeHandIndex;
    const cards = hand.cards.map((card, cardIndex) =>
      cardMarkup(card, false, cardIndex, animate)
    ).join("");
    return `<div class="player-hand-slot${active ? " active-hand" : ""}" aria-label="Hand ${index + 1}">
      <span class="hand-caption">${active ? "YOUR TURN · " : ""}HAND ${index + 1} · $${hand.wager}</span>
      <div class="hand-row player-hand">${cards}</div>
      <span class="hand-total">Total ${handValue(hand.cards)}${hand.stood && handValue(hand.cards) > 21 ? " · Bust" : ""}</span>
    </div>`;
  }).join("");
}

function render() {
  const isPlaying = state.phase === "player";
  const isBetting = state.phase === "betting";
  const canBet = isBetting && state.bankroll >= MIN_BET;
  const hand = state.playerHands[state.activeHandIndex];
  elements.balance.textContent = state.bankroll.toLocaleString("en-US");
  elements.betAmount.value = state.wager;
  elements.betAmount.disabled = !isBetting;
  elements.betDown.disabled = !canBet || state.wager <= MIN_BET;
  elements.betUp.disabled = !canBet || state.wager >= Math.min(MAX_BET, state.bankroll);
  elements.betCard.style.opacity = isBetting ? "1" : ".55";
  elements.betCard.style.pointerEvents = isBetting ? "auto" : "none";
  elements.dealButton.disabled = isBetting && !canBet;
  elements.dealButtonText.textContent = isBetting ? "Deal cards" : state.phase === "settled" ? "New hand" : "Hand in play";
  elements.dealButton.hidden = state.phase === "player";
  elements.hitButton.disabled = !isPlaying;
  elements.standButton.disabled = !isPlaying;
  elements.doubleButton.disabled = !isPlaying || !state.canDouble || !hand || state.bankroll < hand.wager;
  elements.splitButton.disabled = !canSplit(hand);
  elements.actionHint.textContent = isPlaying
    ? `Hand ${state.activeHandIndex + 1} · wager $${hand.wager.toLocaleString("en-US")} · choose your move`
    : isBetting && !canBet
      ? "No chips left — reset your session to play again"
      : isBetting
        ? "Choose your wager, then deal"
        : "Place your next wager when you're ready";
  renderPlayerHands(state.animateInitialDeal);
  renderHand(elements.dealerHand, state.dealerHand, state.hideHoleCard ? 1 : -1, state.animateInitialDeal);
  state.animateInitialDeal = false;
  elements.dealerTotal.textContent = displayTotal(state.dealerHand, state.hideHoleCard);
  elements.wins.textContent = state.stats.wins;
  elements.losses.textContent = state.stats.losses;
  elements.pushes.textContent = state.stats.pushes;
  updateChipSelection();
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
}

function setWager(value) {
  if (state.phase !== "betting") return;
  const rounded = Math.round(Number(value) / BET_STEP) * BET_STEP;
  state.wager = Math.min(Math.max(rounded, MIN_BET), Math.min(MAX_BET, Math.max(MIN_BET, state.bankroll)));
  render();
}

function startRound() {
  if (state.phase !== "betting" || state.bankroll < MIN_BET) return;
  const amount = Math.min(Math.max(Math.round(Number(elements.betAmount.value) / BET_STEP) * BET_STEP, MIN_BET), MAX_BET);
  if (!Number.isFinite(amount) || amount > state.bankroll) {
    setMessage("Choose a bet within your available balance");
    elements.betAmount.focus();
    return;
  }
  state.wager = amount;
  state.bankroll -= amount;
  state.deck = state.deck.length < 20 ? createDeck() : state.deck;
  state.playerHands = [{ cards: [drawCard()], wager: amount, splitAces: false, stood: false }];
  state.dealerHand = [drawCard()];
  state.playerHands[0].cards.push(drawCard());
  state.dealerHand.push(drawCard());
  state.phase = "player";
  state.hideHoleCard = true;
  state.canDouble = true;
  state.activeHandIndex = 0;
  state.splitUsed = false;
  state.animateInitialDeal = true;
  saveSession();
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

function hit() {
  if (state.phase !== "player") return;
  const hand = state.playerHands[state.activeHandIndex];
  hand.cards.push(drawCard());
  state.canDouble = false;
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

function playDealerHand() {
  state.phase = "dealer";
  state.hideHoleCard = false;
  const hasLiveHand = state.playerHands.some((hand) => handValue(hand.cards) <= 21);
  while (hasLiveHand && handValue(state.dealerHand) < 17) state.dealerHand.push(drawCard());
  settleRound();
}

function stand() {
  if (state.phase !== "player") return;
  finishActiveHand();
}

function doubleDown() {
  const hand = state.playerHands[state.activeHandIndex];
  if (state.phase !== "player" || !state.canDouble || !hand || state.bankroll < hand.wager) return;
  state.bankroll -= hand.wager;
  hand.wager *= 2;
  state.canDouble = false;
  hand.cards.push(drawCard());
  finishActiveHand();
}

function splitHand() {
  if (!canSplit()) return;
  const hand = state.playerHands[state.activeHandIndex];
  const splitAces = hand.cards[0].rank === "A";
  state.bankroll -= hand.wager;
  state.playerHands = [
    { cards: [hand.cards[0], drawCard()], wager: hand.wager, splitAces, stood: splitAces },
    { cards: [hand.cards[1], drawCard()], wager: hand.wager, splitAces, stood: splitAces },
  ];
  state.playerHands.forEach((splitHand) => {
    if (handValue(splitHand.cards) === 21) splitHand.stood = true;
  });
  state.splitUsed = true;
  state.activeHandIndex = state.playerHands.findIndex((splitHand) => !splitHand.stood);
  state.canDouble = state.activeHandIndex !== -1 &&
    !state.playerHands[state.activeHandIndex].splitAces;
  state.animateInitialDeal = true;
  if (state.activeHandIndex === -1) {
    setMessage(splitAces ? "Split aces receive one card each" : "Both hands have 21");
    playDealerHand();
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
  setMessage(message, allSame ? outcomes[0] : "");
  render();
}

function resetSession() {
  if (state.phase === "player" || state.phase === "dealer") return;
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
      state.wager = Math.min(100, Math.max(MIN_BET, state.bankroll));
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
