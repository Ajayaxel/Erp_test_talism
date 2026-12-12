export const CALL_STATUS_META = {
  ringing: 'Ringing',
  ongoing: 'Ongoing',
  completed: 'Completed',
  rejected: 'Rejected',
  missed: 'Missed',
  cancelled: 'Cancelled',
  busy: 'Busy',
};

export const formatCallDuration = (totalSeconds = 0) => {
  const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;

  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

export const getCallPeer = (call, currentUserId) => {
  if (!call) return null;
  const callerId = String(call.caller?._id || call.caller || '');
  const isOutgoing = callerId === String(currentUserId);
  return {
    direction: isOutgoing ? 'outgoing' : 'incoming',
    peer: isOutgoing ? call.receiver : call.caller,
  };
};

export const playRingTonePulse = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return () => {};

    const ctx = new AudioCtx();
    let timer = null;

    const ringOnce = () => {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.setValueAtTime(480, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    };

    ringOnce();
    timer = setInterval(ringOnce, 2200);

    return () => {
      if (timer) clearInterval(timer);
      ctx.close().catch(() => {});
    };
  } catch {
    return () => {};
  }
};
