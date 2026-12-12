import { ShieldAlert } from 'lucide-react';
import { Button } from '../../../components/ui';
import { CallControls } from '../../calls/components/CallControls';

export function MeetingControls({
  isHost = false,
  isFullscreen = false,
  onToggleFullscreen,
  onLeave,
  onEndForAll,
  leaving = false,
  endingAll = false,
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <CallControls
        allowVideo
        allowScreenShare
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
        onEndCall={onLeave}
        ending={leaving}
        endLabel="Leave meeting"
      />

      {isHost ? (
        <Button
          size="md"
          variant="danger"
          disabled={endingAll}
          onClick={onEndForAll}
          title="End meeting immediately for all participants"
        >
          <ShieldAlert className="h-4 w-4" />
          {endingAll ? 'Ending all...' : 'End meeting for all'}
        </Button>
      ) : null}
    </div>
  );
}
