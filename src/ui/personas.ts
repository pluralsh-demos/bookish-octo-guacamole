import type { LogEvent } from '../engine';

export interface Persona {
  name: string;
  avatar: string;
  color: string;
}

/** Player 0 is always the human. Bots get a little personality. */
export const PERSONAS: Persona[] = [
  { name: 'You', avatar: '😎', color: '#f2c14e' },
  { name: 'Foxy Fiona', avatar: '🦊', color: '#ff8a3d' },
  { name: 'Octo Otto', avatar: '🐙', color: '#c77dff' },
  { name: 'Shadow Cat', avatar: '🐈‍⬛', color: '#4cc9f0' },
];

export const personaNames = (players: number) => PERSONAS.slice(0, players).map((p) => p.name);

const LINES: Record<string, string[]> = {
  drawDeck: ['Hmm…', 'Come on, low card!', "Let's see…", 'Feeling lucky 🍀', 'Daddy needs a red King!'],
  takeDiscard: ["Ooh, I'll take that.", 'Mine now! 😏', "Don't mind if I do.", 'Yoink!'],
  swapDrawn: ['Into the stash.', 'Keeping this one 😌', 'Nice…', 'Perfect fit.'],
  discardDrawn: ['Nope.', 'Not for me 🙅', 'Bleh.', 'Trash!'],
  discardPower: ['Power play! ⚡', "Let's use this…", 'Hehe, watch this.'],
  peek: ['Just checking… 👀', 'Let me remember…', 'Aha.'],
  spyYou: ['What are you hiding? 🕵️', 'Interesting… 🤔', 'I see you!'],
  spy: ['Just looking 👀', 'Hmm, noted.', 'Interesting…'],
  swapYou: ['Here, have this 😈', 'Trade you! 😇', 'Oops, my hand slipped 🙃', 'Thanks for the card!'],
  swap: ['Switcheroo! 🔀', 'Swapsies!', 'Shh… 🤫'],
  heist: ['HEIST! 🚨', 'Nobody move! 🚨', 'Time to cash out! 💰'],
  heistReact: ['Uh oh 😬', 'Bold move!', 'Are you sure? 🤨', 'Gulp.', 'Bluffing?'],
};

function pick(lines: string[], seed: number) {
  return lines[Math.abs(seed) % lines.length];
}

/** Speech bubbles for bots, derived from the latest event. Purely cosmetic. */
export function botBubbles(event: LogEvent | undefined, seed: number, players: number): Record<number, string> {
  const out: Record<number, string> = {};
  if (!event) return out;
  const say = (player: number, key: string) => {
    if (player !== 0) out[player] = pick(LINES[key], seed + player);
  };
  switch (event.kind) {
    case 'drawDeck':
      say(event.player, 'drawDeck');
      break;
    case 'takeDiscard':
      say(event.player, 'takeDiscard');
      break;
    case 'swapDrawn':
      say(event.player, 'swapDrawn');
      break;
    case 'discardDrawn':
      say(event.player, event.power ? 'discardPower' : 'discardDrawn');
      break;
    case 'peek':
      say(event.player, 'peek');
      break;
    case 'spy':
      say(event.player, event.target.player === 0 ? 'spyYou' : 'spy');
      break;
    case 'swap':
      say(event.player, event.target.player === 0 ? 'swapYou' : 'swap');
      break;
    case 'heist':
      for (let p = 1; p < players; p++) say(p, p === event.player ? 'heist' : 'heistReact');
      break;
    default:
      break;
  }
  return out;
}
