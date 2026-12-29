# The Green Room — Blackjack

A responsive, browser-based blackjack game built with HTML, CSS, JavaScript, and a Three.js 3D table. Play with virtual chips; no account or real money required.

## Play online

[Play The Green Room Blackjack](https://cyclops-stack.github.io/Blackjack/)

## Play

Three.js 0.188.0 is included under `vendor/three/` with its MIT license; the game makes no external runtime requests. Serve this folder locally:

```sh
python3 -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000).

## Rules

- Get closer to 21 than the dealer without going over.
- Number cards count as shown, face cards count as 10, and aces count as 1 or 11.
- The dealer stands on 17.
- A two-card blackjack pays 3:2. A tie returns the wager.
- Double doubles your wager and gives you one final card.
- Split matching ranks once per round into two hands by placing an additional wager. Split aces receive one card each and stand.

Your virtual-chip balance and session statistics are saved in your browser. Select **Reset session** to start over.
