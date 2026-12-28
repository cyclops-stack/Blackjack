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
  playerHand: document.querySelector("#player-hand"),
  playerTotal: document.querySelector("#player-total"),
  message: document.querySelector("#round-message"),
  messageText: document.querySelector("#message-text"),
  dealButton: document.querySelector("#deal-button"),
  dealButtonText: document.querySelector("#deal-button-text"),
  hitButton: document.querySelector("#hit-button"),
  standButton: document.querySelector("#stand-button"),
  doubleButton: document.querySelector("#double-button"),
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
  playerHand: [],
  dealerHand: [],
  phase: "betting",
  hideHoleCard: false,
  canDouble: false,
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
  if (state.deck.length < 20) state.deck = createDeck();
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

function cardMarkup(card, hidden = false) {
  if (hidden) return '<div class="playing-card card-back" aria-label="Face-down card"></div>';
  const face = ["J", "Q", "K"].includes(card.rank);
  const faceMark = { J: "J", Q: "Q", K: "K" }[card.rank];
  return `<div class="playing-card ${card.color === "red" ? "card-red" : ""} ${face ? "card-face" : ""}" aria-label="${card.rank} of ${card.suit === "♠" ? "spades" : card.suit === "♥" ? "hearts" : card.suit === "♦" ? "diamonds" : "clubs"}">
    <span class="card-corner">${card.rank}<span>${card.suit}</span></span>
    <span class="card-center" aria-hidden="true">${face ? faceMark : card.suit}</span>
  </div>`;
}

function renderHand(container, hand, hiddenIndex = -1) {
  container.innerHTML = hand.map((card, index) => cardMarkup(card, index === hiddenIndex)).join("");
}

function displayTotal(hand, hideHoleCard = false) {
  if (!hand.length) return "";
  if (hideHoleCard) return `Showing ${handValue([hand[0]])}`;
  return `Total ${handValue(hand)}`;
}

function render() {
  const isPlaying = state.phase === "player";
  const isBetting = state.phase === "betting";
  const canBet = isBetting && state.bankroll >= MIN_BET;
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
  elements.doubleButton.disabled = !isPlaying || !state.canDouble || state.bankroll < state.wager;
  elements.actionHint.textContent = isPlaying
    ? `Current wager: $${state.wager.toLocaleString("en-US")} · choose your move`
    : isBetting && !canBet
      ? "No chips left — reset your session to play again"
      : isBetting
        ? "Choose your wager, then deal"
        : "Place your next wager when you're ready";
  renderHand(elements.playerHand, state.playerHand);
  renderHand(elements.dealerHand, state.dealerHand, state.hideHoleCard ? 1 : -1);
  elements.playerTotal.textContent = displayTotal(state.playerHand);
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
  state.playerHand = [drawCard(), drawCard()];
  state.dealerHand = [drawCard(), drawCard()];
  state.phase = "player";
  state.hideHoleCard = true;
  state.canDouble = true;
  saveSession();
  setMessage("Your move — hit, stand, or double");
  render();

  const playerNatural = isBlackjack(state.playerHand);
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
  state.playerHand.push(drawCard());
  state.canDouble = false;
  const total = handValue(state.playerHand);
  if (total > 21) settleRound("loss");
  else if (total === 21) stand();
  else {
    setMessage("Your move — hit or stand");
    render();
  }
}

function stand() {
  if (state.phase !== "player") return;
  state.phase = "dealer";
  state.hideHoleCard = false;
  while (handValue(state.dealerHand) < 17) state.dealerHand.push(drawCard());
  const player = handValue(state.playerHand);
  const dealer = handValue(state.dealerHand);
  if (dealer > 21 || player > dealer) settleRound("win");
  else if (player < dealer) settleRound("loss");
  else settleRound("push");
}

function doubleDown() {
  if (state.phase !== "player" || !state.canDouble || state.bankroll < state.wager) return;
  state.bankroll -= state.wager;
  state.wager *= 2;
  state.canDouble = false;
  state.playerHand.push(drawCard());
  if (handValue(state.playerHand) > 21) settleRound("loss");
  else stand();
}

function settleRound(result) {
  state.hideHoleCard = false;
  state.phase = "settled";
  state.canDouble = false;
  let message;
  if (result === "blackjack") {
    state.bankroll += state.wager * 2.5;
    state.stats.wins += 1;
    message = "Blackjack! You win 3:2";
  } else if (result === "win") {
    state.bankroll += state.wager * 2;
    state.stats.wins += 1;
    message = "You win — well played";
  } else if (result === "push") {
    state.bankroll += state.wager;
    state.stats.pushes += 1;
    message = "Push — your bet is returned";
  } else {
    state.stats.losses += 1;
    message = handValue(state.playerHand) > 21 ? "Bust — dealer takes the hand" : "Dealer wins this hand";
  }
  saveSession();
  setMessage(message, result === "blackjack" ? "win" : result);
  render();
}

function resetSession() {
  if (state.phase === "player" || state.phase === "dealer") return;
  state.bankroll = 1000;
  state.wager = 100;
  state.stats = { wins: 0, losses: 0, pushes: 0 };
  state.playerHand = [];
  state.dealerHand = [];
  state.phase = "betting";
  state.hideHoleCard = false;
  state.canDouble = false;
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
      state.playerHand = [];
      state.dealerHand = [];
      state.wager = Math.min(100, Math.max(MIN_BET, state.bankroll));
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
});

readSavedSession();
render();
