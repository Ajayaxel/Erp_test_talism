import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  MessageSquare,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  Search,
  Send,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Avatar, Button, EmptyState, Skeleton } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useSocket } from '../../../context/SocketContext';
import { useToast } from '../../../context/ToastContext';
import { messageService } from '../../../services/messageService';
import { formatTime, ROLE_LABELS } from '../../../utils/formatters';
import { useCall } from '../../calls';
import { useCallSocket } from '../../calls/hooks/useCallSocket';
import { formatCallDuration } from '../../calls/utils/callHelpers';

export function MessagesPage() {
  const { user } = useAuth();
  const {
    socket,
    connected,
    onlineUserIds,
    refreshUnreadCount,
    setActivePeerId,
  } = useSocket();
  const { activeCall, startCall, isBusyInCall } = useCall();
  const toast = useToast();

  const [contacts, setContacts] = useState([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [selectedPeer, setSelectedPeer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [threadCalls, setThreadCalls] = useState([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const loadContacts = useCallback(async () => {
    try {
      const res = await messageService.getContacts();
      setContacts(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setContactsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const openConversation = useCallback(
    async (peerUser) => {
      setSelectedPeer(peerUser);
      setActivePeerId(peerUser._id);
      setPeerTyping(false);
      setThreadLoading(true);

      try {
        const res = await messageService.getConversation(peerUser._id);
        setMessages(res.data?.items || []);
        setThreadCalls(res.data?.calls || []);
        setContacts((prev) =>
          prev.map((c) =>
            String(c.user._id) === String(peerUser._id) ? { ...c, unreadCount: 0 } : c
          )
        );
        refreshUnreadCount();
      } catch (err) {
        toast.error(err.message);
      } finally {
        setThreadLoading(false);
      }
    },
    [refreshUnreadCount, setActivePeerId, toast]
  );

  useEffect(() => () => setActivePeerId(null), [setActivePeerId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, threadCalls, peerTyping]);

  const upsertThreadCall = useCallback(
    ({ call } = {}) => {
      if (!call || !selectedPeer) return;
      const myId = String(user?._id || '');
      const callerId = String(call.caller?._id || call.caller || '');
      const receiverId = String(call.receiver?._id || call.receiver || '');
      const peerId = String(selectedPeer._id);
      const belongsHere =
        (callerId === myId && receiverId === peerId) ||
        (callerId === peerId && receiverId === myId);
      if (!belongsHere) return;

      setThreadCalls((prev) => {
        const exists = prev.some((c) => String(c._id) === String(call._id));
        if (exists) {
          return prev.map((c) => (String(c._id) === String(call._id) ? call : c));
        }
        return [...prev, call];
      });
    },
    [selectedPeer, user?._id]
  );

  useCallSocket({
    onIncomingCall: upsertThreadCall,
    onCallAccepted: upsertThreadCall,
    onCallRejected: upsertThreadCall,
    onCallEnded: upsertThreadCall,
    onCallMissed: upsertThreadCall,
    onCallBusy: upsertThreadCall,
  });

  useEffect(() => {
    if (activeCall) {
      upsertThreadCall({ call: activeCall });
    }
  }, [activeCall, upsertThreadCall]);

  const timelineItems = useMemo(() => {
    const merged = [
      ...messages.map((m) => ({ kind: 'message', id: `msg-${m._id}`, createdAt: m.createdAt, data: m })),
      ...threadCalls.map((c) => ({ kind: 'call', id: `call-${c._id}`, createdAt: c.createdAt, data: c })),
    ];
    merged.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    return merged;
  }, [messages, threadCalls]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewMessage = (incoming) => {
      const senderId = String(incoming?.sender?._id || incoming?.sender || '');
      const recipientId = String(incoming?.recipient?._id || incoming?.recipient || '');
      const myId = String(user?._id || '');
      const peerId = senderId === myId ? recipientId : senderId;
      const isCurrentThread = selectedPeer && String(selectedPeer._id) === peerId;

      if (isCurrentThread) {
        setMessages((prev) =>
          prev.some((m) => m._id === incoming._id) ? prev : [...prev, incoming]
        );
        setPeerTyping(false);

        if (senderId !== myId) {
          socket.emit('message:read', { peerId });
          refreshUnreadCount();
        }
      }

      setContacts((prev) => {
        const updated = prev.map((c) => {
          if (String(c.user._id) !== peerId) return c;
          return {
            ...c,
            unreadCount:
              senderId !== myId && !isCurrentThread ? (c.unreadCount || 0) + 1 : 0,
            lastMessage: {
              text: incoming.text,
              createdAt: incoming.createdAt,
              isFromMe: senderId === myId,
            },
          };
        });

        updated.sort((a, b) => {
          const aTime = a.lastMessage?.createdAt ? new Date(a.lastMessage.createdAt).getTime() : 0;
          const bTime = b.lastMessage?.createdAt ? new Date(b.lastMessage.createdAt).getTime() : 0;
          if (bTime !== aTime) return bTime - aTime;
          return a.user.name.localeCompare(b.user.name);
        });
        return updated;
      });
    };

    const handleTyping = ({ senderId, isTyping }) => {
      if (selectedPeer && String(selectedPeer._id) === String(senderId)) {
        setPeerTyping(Boolean(isTyping));
      }
    };

    const handleRead = ({ byUserId }) => {
      if (selectedPeer && String(selectedPeer._id) === String(byUserId)) {
        const nowIso = new Date().toISOString();
        setMessages((prev) =>
          prev.map((m) =>
            String(m.sender?._id || m.sender) === String(user?._id) && !m.readAt
              ? { ...m, readAt: nowIso }
              : m
          )
        );
      }
    };

    socket.on('message:new', handleNewMessage);
    socket.on('message:typing', handleTyping);
    socket.on('message:read', handleRead);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('message:typing', handleTyping);
      socket.off('message:read', handleRead);
    };
  }, [refreshUnreadCount, selectedPeer, socket, user?._id]);

  const emitTypingState = (isTyping) => {
    if (!socket || !connected || !selectedPeer) return;
    socket.emit('message:typing', { recipientId: selectedPeer._id, isTyping });
  };

  const handleDraftChange = (value) => {
    setDraft(value);
    emitTypingState(value.trim().length > 0);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => emitTypingState(false), 1500);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !selectedPeer || sending) return;

    setSending(true);
    emitTypingState(false);

    try {
      if (socket && connected) {
        await new Promise((resolve, reject) => {
          socket.emit('message:send', { recipientId: selectedPeer._id, text }, (ack) => {
            if (ack?.success) resolve(ack.data);
            else reject(new Error(ack?.message || 'Failed to send message'));
          });
        });
      } else {
        const res = await messageService.send({ recipientId: selectedPeer._id, text });
        const sent = res.data;
        setMessages((prev) =>
          prev.some((m) => m._id === sent._id) ? prev : [...prev, sent]
        );
      }
      setDraft('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.user.name.toLowerCase().includes(q) ||
        c.user.email.toLowerCase().includes(q) ||
        (c.user.department || '').toLowerCase().includes(q)
    );
  }, [contacts, search]);

  const isPeerOnline = selectedPeer ? onlineUserIds.has(String(selectedPeer._id)) : false;

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[500px] overflow-hidden rounded-2xl border border-subtle bg-surface">
      {/* Contacts List */}
      <aside
        className={`flex w-full flex-col border-r border-subtle md:w-80 lg:w-96 ${
          selectedPeer ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="border-b border-subtle p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold text-ink-primary">Messages</h1>
              <p className="text-[11px] text-ink-muted">Real-time team communication</p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                connected ? 'bg-success-bg text-success' : 'bg-warning-bg text-warning'
              }`}
            >
              {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {connected ? 'Live' : 'Offline'}
            </span>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3.5 h-3.5 w-3.5 text-ink-muted" />
            <input
              type="text"
              placeholder="Search teammates..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-xl border border-subtle bg-surface-muted/40 pr-3 pl-9 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
          {contactsLoading ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : filteredContacts.length === 0 ? (
            <p className="py-10 text-center text-xs text-ink-muted">No teammates found.</p>
          ) : (
            filteredContacts.map(({ user: contact, unreadCount, lastMessage }) => {
              const isSelected = selectedPeer && String(selectedPeer._id) === String(contact._id);
              const isOnline = onlineUserIds.has(String(contact._id));

              return (
                <button
                  key={contact._id}
                  type="button"
                  onClick={() => openConversation(contact)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    isSelected
                      ? 'bg-brand-soft text-ink-primary'
                      : 'hover:bg-surface-muted/60'
                  }`}
                >
                  <div className="relative shrink-0">
                    <Avatar
                      user={contact}
                      size="xl"
                      tone={isSelected ? 'brand' : 'soft'}
                    />
                    <span
                      className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${
                        isOnline ? 'bg-success' : 'bg-strong'
                      }`}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-ink-primary">
                        {contact.name}
                      </p>
                      {lastMessage?.createdAt ? (
                        <span className="shrink-0 text-[10px] text-ink-muted">
                          {formatTime(lastMessage.createdAt)}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] text-ink-muted">
                        {lastMessage
                          ? `${lastMessage.isFromMe ? 'You: ' : ''}${lastMessage.text}`
                          : `${ROLE_LABELS[contact.role] || contact.role} • ${
                              contact.department || 'Team'
                            }`}
                      </p>
                      {unreadCount > 0 ? (
                        <span className="shrink-0 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-surface">
                          {unreadCount}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Conversation */}
      <section
        className={`flex flex-1 flex-col bg-canvas/40 ${
          selectedPeer ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!selectedPeer ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              title="Select a conversation"
              description="Choose a teammate from the left panel to start messaging in real time."
              action={
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-brand">
                  <MessageSquare className="h-4 w-4" />
                  <span>Powered by Socket.IO</span>
                </div>
              }
            />
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-subtle bg-surface px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPeer(null);
                    setActivePeerId(null);
                  }}
                  className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-muted md:hidden"
                  aria-label="Back to contacts"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>

                <div className="relative">
                  <Avatar user={selectedPeer} size="lg" tone="brand" />
                  <span
                    className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${
                      isPeerOnline ? 'bg-success' : 'bg-strong'
                    }`}
                  />
                </div>

                <div>
                  <h2 className="text-sm font-semibold text-ink-primary">{selectedPeer.name}</h2>
                  <p className="text-[11px] text-ink-muted">
                    {peerTyping ? (
                      <span className="font-medium text-brand">Typing...</span>
                    ) : isPeerOnline ? (
                      <span className="text-success">Online</span>
                    ) : (
                      <span>{selectedPeer.department || ROLE_LABELS[selectedPeer.role]}</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={isBusyInCall}
                  onClick={() => startCall({ receiverId: selectedPeer._id, callType: 'audio' })}
                  title={`Audio call ${selectedPeer.name}`}
                >
                  <Phone className="h-3.5 w-3.5 text-brand" />
                  <span className="hidden sm:inline">Audio</span>
                </Button>
                <Button
                  size="sm"
                  disabled={isBusyInCall}
                  onClick={() => startCall({ receiverId: selectedPeer._id, callType: 'video' })}
                  title={`Video call ${selectedPeer.name}`}
                >
                  <Video className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Video</span>
                </Button>
              </div>
            </div>

            {/* Thread */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
              {threadLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-2/3" />
                  <Skeleton className="ml-auto h-12 w-1/2" />
                  <Skeleton className="h-12 w-3/5" />
                </div>
              ) : timelineItems.length === 0 ? (
                <p className="py-12 text-center text-xs text-ink-muted">
                  No messages yet. Say hello to {selectedPeer.name}!
                </p>
              ) : (
                timelineItems.map((entry) => {
                  if (entry.kind === 'call') {
                    const call = entry.data;
                    const isOutgoing = String(call.caller?._id || call.caller) === String(user?._id);
                    const isVideo = call.callType === 'video';
                    const isMissedOrFailed =
                      call.status === 'missed' ||
                      call.status === 'rejected' ||
                      call.status === 'busy' ||
                      call.status === 'cancelled';

                    let CallLogo = isVideo ? Video : isOutgoing ? PhoneOutgoing : PhoneIncoming;
                    if (call.status === 'missed') CallLogo = PhoneMissed;
                    else if (call.status === 'rejected' || call.status === 'cancelled' || call.status === 'busy') {
                      CallLogo = PhoneOff;
                    }

                    const typeLabel = isVideo ? 'Video call' : 'Audio call';
                    let statusText = typeLabel;
                    if (call.status === 'missed') {
                      statusText = isOutgoing ? `${typeLabel} • Unanswered` : `Missed ${typeLabel.toLowerCase()}`;
                    } else if (call.status === 'rejected') {
                      statusText = `${typeLabel} • Declined`;
                    } else if (call.status === 'cancelled') {
                      statusText = `${typeLabel} • Cancelled`;
                    } else if (call.status === 'busy') {
                      statusText = `${typeLabel} • Busy`;
                    } else if (call.status === 'ongoing') {
                      statusText = `${typeLabel} • Accepted / Ongoing`;
                    } else if (call.status === 'ringing') {
                      statusText = `${typeLabel} • Ringing`;
                    } else if (call.status === 'completed') {
                      statusText = `${typeLabel} • Accepted (${formatCallDuration(call.durationSeconds)})`;
                    }

                    return (
                      <div
                        key={entry.id}
                        className={`flex ${isOutgoing ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className="flex max-w-[82%] items-center gap-3 rounded-2xl border border-subtle bg-surface px-3.5 py-2.5 shadow-2xs sm:max-w-sm">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              isMissedOrFailed
                                ? 'bg-danger-bg text-danger'
                                : call.status === 'ongoing' || call.status === 'completed'
                                  ? 'bg-success-bg text-success'
                                  : 'bg-brand-soft text-brand'
                            }`}
                          >
                            <CallLogo className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-ink-primary">
                              {statusText}
                            </p>
                            <p className="mt-0.5 text-[10px] text-ink-muted">
                              {isOutgoing ? 'Outgoing' : 'Incoming'} • {formatTime(call.createdAt)}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isBusyInCall}
                            onClick={() =>
                              startCall({
                                receiverId: selectedPeer._id,
                                callType: call.callType || 'audio',
                              })
                            }
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-subtle bg-surface-muted/60 text-brand transition hover:bg-brand-soft disabled:opacity-50"
                            title={`Call back (${call.callType})`}
                          >
                            {isVideo ? <Video className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  const msg = entry.data;
                  const isMine = String(msg.sender?._id || msg.sender) === String(user?._id);
                  return (
                    <div
                      key={entry.id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs sm:max-w-md ${
                          isMine
                            ? 'rounded-br-sm bg-brand text-surface'
                            : 'rounded-bl-sm border border-subtle bg-surface text-ink-primary'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words text-xs sm:text-sm">
                          {msg.text}
                        </p>
                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                            isMine ? 'text-surface/80' : 'text-ink-muted'
                          }`}
                        >
                          <span>{formatTime(msg.createdAt)}</span>
                          {isMine ? (
                            msg.readAt ? (
                              <CheckCheck className="h-3 w-3" />
                            ) : (
                              <Check className="h-3 w-3" />
                            )
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="flex shrink-0 items-center gap-2.5 border-t border-subtle bg-surface p-3 sm:px-6 sm:py-3.5"
            >
              <input
                type="text"
                placeholder={`Message ${selectedPeer.name}...`}
                value={draft}
                onChange={(e) => handleDraftChange(e.target.value)}
                className="h-10 flex-1 rounded-xl border border-subtle bg-surface-muted/40 px-4 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
              <Button type="submit" disabled={!draft.trim() || sending}>
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </Button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
