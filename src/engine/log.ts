import { cardLabel, describeCard } from './cards';
import { POWERS } from './powers';
import type { LogEvent, Player, SlotRef } from './types';

/** Turn a structured log event into plain English from `viewer`'s point of view. */
export function describeEvent(event: LogEvent, viewer: number, players: Player[]): string {
  const who = (i: number) => (i === viewer ? 'You' : (players[i]?.name ?? `Player ${i + 1}`));
  const whose = (i: number) => (i === viewer ? 'your' : `${players[i]?.name ?? `Player ${i + 1}`}'s`);
  const own = (i: number) => (i === viewer ? 'your' : 'their');
  const slot = (ref: SlotRef) => `${whose(ref.player)} card #${ref.slot + 1}`;

  switch (event.kind) {
    case 'roundStart':
      return `Round ${event.round} begins. ${who(event.starter)} ${event.starter === viewer ? 'go' : 'goes'} first.`;
    case 'drawDeck':
      return event.player === viewer
        ? `You drew the ${describeCard(event.card)} from the deck.`
        : `${who(event.player)} drew a card from the deck.`;
    case 'takeDiscard':
      return `${who(event.player)} took the ${cardLabel(event.card)} from the discard pile and swapped it with ${own(event.player)} card #${event.slot + 1} (discarding the ${describeCard(event.replaced)}).`;
    case 'swapDrawn':
      return `${who(event.player)} swapped the drawn card into ${own(event.player)} card #${event.slot + 1} (discarding the ${describeCard(event.replaced)}).`;
    case 'discardDrawn':
      return event.power
        ? `${who(event.player)} discarded the ${describeCard(event.card)} to use ${POWERS[event.power].name}.`
        : `${who(event.player)} discarded the ${describeCard(event.card)}.`;
    case 'peek':
      return `${who(event.player)} used Peek on ${own(event.player)} card #${event.slot + 1}.`;
    case 'spy':
      return `${who(event.player)} used Spy on ${slot(event.target)}.`;
    case 'swap':
      return `${who(event.player)} used ${POWERS[event.power].name}: swapped ${own(event.player)} card #${event.ownSlot + 1} with ${slot(event.target)}.`;
    case 'heist':
      return `${who(event.player)} called HEIST! Everyone else gets one last turn.`;
    case 'reshuffle':
      return `The deck ran out — ${event.count} discarded cards were shuffled into a new deck.`;
    case 'roundEnd': {
      const r = event.result;
      const w = r.winners.map(who).join(' & ');
      const pen =
        r.penalized !== null ? ` ${who(r.penalized)} called HEIST without the lowest total: +10 penalty.` : '';
      return `Round ${r.round} over. ${w} won with ${r.totals[r.winners[0]]}.${pen}`;
    }
    case 'matchEnd':
      return `Match over! ${event.winners.map(who).join(' & ')} won the match.`;
  }
}
