import { useEffect, useState } from 'react';
import { formatCallDuration } from '../utils/callHelpers';

export function CallTimer({ startedAt, className = '' }) {
  const [elapsedSeconds, setElapsedSeconds] = useState(() => {
    if (!startedAt) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  });

  useEffect(() => {
    if (!startedAt) {
      setElapsedSeconds(0);
      return undefined;
    }

    const update = () => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000))
      );
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  return (
    <span className={`font-mono text-xs font-semibold tabular-nums ${className}`}>
      {formatCallDuration(elapsedSeconds)}
    </span>
  );
}
