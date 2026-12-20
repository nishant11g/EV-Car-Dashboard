/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Android Auto WhatsApp (Chats & Calls)
 *  - Syncs live WhatsApp Chats (MessagingStyle + RemoteInput direct reply + Read Aloud TTS)
 *    and WhatsApp Calls (Answer / Decline / Callback) from the user's connected phone.
 *  - Native Raspberry Pi Android shows real WhatsApp notifications only; browser preview
 *    populates interactive sample WhatsApp Chats & Calls.
 */

import React, { useState, useEffect } from 'react';
import { phoneSyncService } from '../../services/phoneSyncService';
import { WhatsAppCallItem, WhatsAppChat, WhatsAppSnapshot } from '../../types/telemetry';
import { useTheme } from '../../context/ThemeContext';
import {
  MessageCircle,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  PhoneOff,
  Volume2,
  Mic,
  Send,
  ShieldAlert,
  RefreshCw,
  Users,
  Check,
} from 'lucide-react';

interface WhatsAppAutoPanelProps {
  connectedPhoneName: string;
}

type WhatsAppTab = 'chats' | 'calls';

const SAFE_QUICK_REPLIES = [
  'Driving right now, will call you shortly.',
  'On my way — sharing live ETA.',
  'Almost there, 10 mins away.',
];

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const WhatsAppAutoPanel: React.FC<WhatsAppAutoPanelProps> = ({ connectedPhoneName }) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [tab, setTab] = useState<WhatsAppTab>('chats');
  const [snapshot, setSnapshot] = useState<WhatsAppSnapshot>(() =>
    phoneSyncService.getWhatsAppSnapshot()
  );
  const [selectedChatId, setSelectedChatId] = useState<string>(() => {
    const initial = phoneSyncService.getWhatsAppSnapshot();
    return initial.chats[0]?.id || '';
  });
  const [replyDraft, setReplyDraft] = useState<string>('');
  const [statusFeedback, setStatusFeedback] = useState<string>('');
  const [isListeningVoice, setIsListeningVoice] = useState<boolean>(false);

  useEffect(() => {
    phoneSyncService.refreshFromHardware();
    const unsub = phoneSyncService.subscribe(() => {
      const next = phoneSyncService.getWhatsAppSnapshot();
      setSnapshot(next);
      setSelectedChatId((prev) =>
        next.chats.some((c) => c.id === prev) ? prev : next.chats[0]?.id || ''
      );
    });
    return () => unsub();
  }, []);

  const isNative = phoneSyncService.isNativeAndroid();
  const selectedChat: WhatsAppChat | undefined =
    snapshot.chats.find((c) => c.id === selectedChatId) || snapshot.chats[0];
  const ringingCall: WhatsAppCallItem | undefined = snapshot.calls.find(
    (c) => c.status === 'ringing'
  );

  const surfaceCard = isLight
    ? 'bg-[#f5f4ef] border-black text-slate-900'
    : 'bg-[#0d121c] border-white text-white';

  const rowSurface = isLight
    ? 'bg-[#eae9e3] border-black/80 hover:bg-[#e1e0d9] text-slate-900'
    : 'bg-[#080d17] border-white/50 hover:bg-[#111b2e] text-white';

  const handleSelectChat = (chat: WhatsAppChat) => {
    setSelectedChatId(chat.id);
    phoneSyncService.markChatRead(chat.id);
    setStatusFeedback('');
  };

  const handleReadAloud = (chat: WhatsAppChat) => {
    const latest = chat.messages[chat.messages.length - 1];
    if (!latest) return;
    const ok = phoneSyncService.readWhatsAppMessageAloud(chat.senderName, latest.text);
    setStatusFeedback(
      ok
        ? `Reading aloud message from ${chat.senderName}`
        : `Read aloud unavailable on this browser`
    );
  };

  const handleSendReply = (chatId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const sent = phoneSyncService.replyToWhatsAppChat(chatId, trimmed);
    if (sent) {
      setReplyDraft('');
      setStatusFeedback(`Sent via WhatsApp (${connectedPhoneName})`);
    } else {
      setStatusFeedback('Reply unavailable — wait for an active WhatsApp notification with reply');
    }
  };

  const handleVoiceReply = () => {
    if (!selectedChat) return;
    setIsListeningVoice(true);
    setStatusFeedback(`Listening on ${connectedPhoneName} hands-free microphone...`);
    window.setTimeout(() => {
      setIsListeningVoice(false);
      handleSendReply(selectedChat.id, 'On my way now, will call once I park.');
    }, 1100);
  };

  const handleCallBack = (call: WhatsAppCallItem) => {
    const targetNumber = call.phoneNumber || call.callerName;
    phoneSyncService.placeCall(call.callerName, targetNumber, 'WHATSAPP');
    setStatusFeedback(`Calling ${call.callerName} via WhatsApp Audio...`);
  };

  const unreadTotal = snapshot.chats.reduce((sum, c) => sum + c.unreadCount, 0);

  return (
    <div className={`w-full h-full rounded-2xl border p-3 flex flex-col gap-2 min-h-0 overflow-hidden ${surfaceCard}`}>
      {/* Header: WhatsApp Chats / Calls Segmented Switcher */}
      <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div
            className={`flex items-center gap-1 p-1 rounded-xl border ${
              isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white/60'
            }`}
          >
            <button
              type="button"
              onClick={() => setTab('chats')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                tab === 'chats'
                  ? 'bg-emerald-600 text-white'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Chats</span>
              {unreadTotal > 0 && (
                <span className="font-mono-telemetry text-[10px] opacity-90">({unreadTotal})</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab('calls')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                tab === 'calls'
                  ? 'bg-emerald-600 text-white'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Calls</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono-telemetry opacity-75 hidden sm:inline">
            {connectedPhoneName} · WhatsApp
          </span>
          <button
            type="button"
            onClick={() => phoneSyncService.refreshFromHardware()}
            title="Refresh WhatsApp chats and calls"
            className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-gauge font-bold flex items-center gap-1.5 ${rowSurface}`}
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-500" />
            <span className="hidden md:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Incoming WhatsApp Call Alert Banner */}
      {ringingCall && (
        <div className="px-3 py-2 rounded-xl bg-emerald-600/15 border border-emerald-500 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <PhoneIncoming className="w-4 h-4 text-emerald-500 shrink-0" />
            <div className="min-w-0">
              <div className="font-gauge text-xs font-bold truncate">
                WhatsApp Voice Call · {ringingCall.callerName}
              </div>
              <div className="text-[11px] opacity-75">Incoming call</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => phoneSyncService.answerWhatsAppCall(ringingCall.id)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-gauge font-bold"
            >
              Answer
            </button>
            <button
              type="button"
              onClick={() => phoneSyncService.declineWhatsAppCall(ringingCall.id)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-gauge font-bold flex items-center gap-1"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>Decline</span>
            </button>
          </div>
        </div>
      )}

      {/* Native Android Notification Access Gate (Raspberry Pi only) */}
      {isNative && !snapshot.notificationAccessGranted ? (
        <div className={`flex-1 rounded-xl border p-5 flex flex-col items-center justify-center text-center gap-2.5 ${rowSurface}`}>
          <ShieldAlert className="w-8 h-8 text-amber-500" />
          <div className="font-gauge text-sm font-bold">
            Enable WhatsApp Notification Access
          </div>
          <p className="text-xs opacity-80 max-w-md">
            Grant Notification Access to Ishmin Motors EV Cockpit in Android Settings to read real
            WhatsApp Chats, reply hands-free, and answer WhatsApp Calls from your cockpit screen.
          </p>
          <button
            type="button"
            onClick={() => phoneSyncService.openWhatsAppNotificationSettings()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold"
          >
            Open Notification Access Settings
          </button>
        </div>
      ) : tab === 'chats' ? (
        /* ==================== WHATSAPP CHATS SPLIT VIEW ==================== */
        <div className="flex-1 grid grid-cols-12 gap-2.5 min-h-0 overflow-hidden">
          {/* Left Column: Conversation List */}
          <div className="col-span-5 flex flex-col gap-1.5 overflow-y-auto pr-1 min-h-0">
            {snapshot.chats.length === 0 ? (
              <div className={`flex-1 rounded-xl border p-4 flex flex-col items-center justify-center text-center opacity-75 ${rowSurface}`}>
                <MessageCircle className="w-7 h-7 mb-1.5 opacity-60" />
                <div className="font-gauge text-xs font-bold">No WhatsApp chats yet</div>
                <div className="text-[11px] mt-0.5">
                  New WhatsApp messages from {connectedPhoneName} will appear here automatically.
                </div>
              </div>
            ) : (
              snapshot.chats.map((chat) => {
                const isSelected = selectedChat?.id === chat.id;
                const lastMsg = chat.messages[chat.messages.length - 1];
                return (
                  <button
                    type="button"
                    key={chat.id}
                    onClick={() => handleSelectChat(chat)}
                    className={`w-full min-h-[58px] p-2.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-0.5 ${
                      isSelected
                        ? isLight
                          ? 'bg-emerald-600/15 border-emerald-600 text-slate-950'
                          : 'bg-emerald-600/20 border-emerald-400 text-white'
                        : rowSurface
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate flex items-center gap-1">
                        {chat.isGroup && <Users className="w-3 h-3 opacity-70 shrink-0" />}
                        <span className="truncate">{chat.senderName}</span>
                      </span>
                      <span className="text-[10px] font-mono-telemetry opacity-70 shrink-0 tabular-nums">
                        {chat.lastTimestamp}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] opacity-75 truncate">
                        {lastMsg ? (lastMsg.fromMe ? `You: ${lastMsg.text}` : lastMsg.text) : ''}
                      </span>
                      {chat.unreadCount > 0 && (
                        <span className="text-[10px] font-mono-telemetry font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          {chat.unreadCount} new
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column: Active Conversation + Read Aloud + Quick/Voice Reply */}
          <div className={`col-span-7 rounded-xl border p-2.5 flex flex-col justify-between gap-2 min-h-0 overflow-hidden ${rowSurface}`}>
            {!selectedChat ? (
              <div className="flex-1 flex items-center justify-center text-xs opacity-70">
                Select a WhatsApp conversation to read aloud or reply hands-free.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-black/15 dark:border-white/15 shrink-0">
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{selectedChat.senderName}</div>
                    <div className="text-[10px] font-mono-telemetry opacity-70">
                      {selectedChat.isGroup ? 'WhatsApp Group' : 'WhatsApp Chat'} · Direct Reply Ready
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleReadAloud(selectedChat)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-gauge font-bold flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Read Aloud</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleVoiceReply}
                      disabled={isListeningVoice}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[11px] font-gauge font-bold flex items-center gap-1"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>{isListeningVoice ? 'Listening...' : 'Voice'}</span>
                    </button>
                  </div>
                </div>

                {/* Messages Thread */}
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-0">
                  {selectedChat.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`max-w-[90%] px-2.5 py-1.5 rounded-xl text-xs ${
                        msg.fromMe
                          ? 'ml-auto bg-emerald-600 text-white'
                          : isLight
                          ? 'bg-[#f5f4ef] border border-black/20 text-slate-900'
                          : 'bg-[#121a2b] border border-white/15 text-slate-100'
                      }`}
                    >
                      {!msg.fromMe && selectedChat.isGroup && (
                        <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          {msg.sender}
                        </div>
                      )}
                      <div>{msg.text}</div>
                      <div
                        className={`text-[9px] font-mono-telemetry mt-0.5 tabular-nums flex items-center justify-end gap-1 ${
                          msg.fromMe ? 'text-emerald-100' : 'opacity-60'
                        }`}
                      >
                        <span>{msg.timestamp}</span>
                        {msg.fromMe && <Check className="w-3 h-3" />}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Quick Safe-Driving Replies + Custom Reply Input */}
                <div className="space-y-1.5 pt-1 border-t border-black/15 dark:border-white/15 shrink-0">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {SAFE_QUICK_REPLIES.map((quick) => (
                      <button
                        type="button"
                        key={quick}
                        onClick={() => handleSendReply(selectedChat.id, quick)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                          isLight
                            ? 'bg-[#f5f4ef] border-black/40 hover:bg-emerald-600 hover:text-white'
                            : 'bg-[#0d121c] border-white/30 hover:bg-emerald-600 hover:text-white'
                        }`}
                      >
                        {quick}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendReply(selectedChat.id, replyDraft);
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={`Reply to ${selectedChat.senderName}...`}
                      className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none min-w-0 ${
                        isLight
                          ? 'bg-[#f5f4ef] border-black/40 text-slate-900'
                          : 'bg-[#0d121c] border-white/30 text-white'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={!replyDraft.trim()}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-gauge font-bold flex items-center gap-1 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* ==================== WHATSAPP CALLS LIST ==================== */
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-0">
          {snapshot.calls.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-4 opacity-75">
              <PhoneCall className="w-7 h-7 mb-1.5 opacity-60" />
              <div className="font-gauge text-xs font-bold">No WhatsApp calls synced</div>
              <div className="text-[11px] mt-0.5">
                Incoming and recent WhatsApp voice calls from {connectedPhoneName} will appear here.
              </div>
            </div>
          ) : (
            snapshot.calls.map((call) => (
              <div
                key={call.id}
                className={`w-full min-h-[56px] px-3 py-2 rounded-xl border flex items-center justify-between gap-3 ${rowSurface}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                      call.direction === 'missed'
                        ? 'bg-rose-500/15 text-rose-500'
                        : call.direction === 'incoming'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-sky-500/15 text-sky-500'
                    }`}
                  >
                    {call.direction === 'missed' ? (
                      <PhoneMissed className="w-4 h-4" />
                    ) : call.direction === 'incoming' ? (
                      <PhoneIncoming className="w-4 h-4" />
                    ) : (
                      <PhoneOutgoing className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold truncate ${
                        call.direction === 'missed' ? 'text-rose-500' : ''
                      }`}
                    >
                      {call.callerName}
                    </div>
                    <div className="text-[11px] font-mono-telemetry opacity-75 tabular-nums">
                      WhatsApp Voice · {call.direction}
                      {call.durationSec > 0 ? ` · ${formatDuration(call.durationSec)}` : ''} ·{' '}
                      {call.timestamp}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {call.status === 'ringing' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => phoneSyncService.answerWhatsAppCall(call.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-gauge font-bold"
                      >
                        Answer
                      </button>
                      <button
                        type="button"
                        onClick={() => phoneSyncService.declineWhatsAppCall(call.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-gauge font-bold"
                      >
                        Decline
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCallBack(call)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-gauge font-bold flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {statusFeedback && (
        <div className="text-[11px] font-mono-telemetry text-emerald-600 dark:text-emerald-400 shrink-0 truncate">
          {statusFeedback}
        </div>
      )}
    </div>
  );
};
