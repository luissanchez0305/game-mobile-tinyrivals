import { SUN } from '../../ui/theme';
import { partyGame } from '../games/registry';
import type { PartyGameId } from '../logic/room';
import type { Seat } from '../net/api';
import { Frame } from './Frame';
import { NameForm } from './NameForm';

export function HostScreen({ game, onBack, onSeat }: { game: PartyGameId | null; onBack: () => void; onSeat: (seat: Seat) => void }) {
  return (
    <Frame title="Start a room" onBack={onBack} backLabel="Back to all games" stage={SUN}>
      <NameForm title={game ? `You host ${partyGame(game).title}` : 'You are the host'} action="Open the room" onSubmit={(api, name) => api.create(name)} onSeat={onSeat} />
    </Frame>
  );
}
