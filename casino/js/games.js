// Every game on the floor. The lobby is drawn from this list.
// To add a game: make a folder (e.g. casino/blackjack/), use the shared
// Wallet and casino shell like Roulette does, then add an entry here
// with status 'open'. Entries marked 'soon' show as tables being set up.
export const GAMES = [
  {
    id: 'roulette', name: 'Roulette', href: 'roulette/', status: 'open',
    kind: 'Table game', limits: 'Chips 1 to 1,000 · 5,000 max per spot',
    blurb: 'An American double-zero wheel with every inside and outside bet: straight up, splits, streets, corners, the five number, lines, dozens, columns and even money. Most spins, lucky numbers light up mid-spin and pay 90 or 120 to 1.',
    odds: 'Lucky numbers pay up to 120 to 1',
  },
  {
    id: 'lineup', name: 'Lineup', href: 'lineup/', status: 'open',
    kind: 'Card and board game', limits: 'Buy-in 100 to 10,000',
    blurb: 'Play a card, claim its square, and get five chips in a row before the House does. Wild jacks place anywhere; one-eyed jacks knock a chip off.',
    odds: 'Pays up to 2.5×',
  },
  { id: 'blackjack', name: 'Blackjack', status: 'soon', kind: 'Table game' },
  { id: 'baccarat', name: 'Baccarat', status: 'soon', kind: 'Table game' },
  { id: 'craps', name: 'Craps', status: 'soon', kind: 'Dice' },
];
