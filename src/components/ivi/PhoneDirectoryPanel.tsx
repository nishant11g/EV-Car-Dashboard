/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Synced Phone Directory (Recents / Favorites / Contacts — No Dialpad)
 * Shared by both Android Auto / CarPlay Phone and IVI Embedded/Maximized Phone views.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { phoneSyncService, ActiveCallSession } from '../../services/phoneSyncService';
import { PhoneContact, PhoneRecentCall, PhoneSyncSnapshot } from '../../types/telemetry';
import { useTheme } from '../../context/ThemeContext';
import {
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  PhoneOff,
  Star,
  Users,
  Clock,
  Search,
  RefreshCw,
  Mic,
  MicOff,
  ShieldAlert,
} from 'lucide-react';

interface PhoneDirectoryPanelProps {
  connectedPhoneName: string;
  compact?: boolean;
}

type DirectoryTab = 'recents' | 'favorites' | 'contacts';

function formatCallDuration(sec: number): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const PhoneDirectoryPanel: React.FC<PhoneDirectoryPanelProps> = ({
  connectedPhoneName,
  compact = false,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [tab, setTab] = useState<DirectoryTab>('recents');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [snapshot, setSnapshot] = useState<PhoneSyncSnapshot>(() =>
    phoneSyncService.getPhoneSnapshot()
  );
  const [activeCall, setActiveCall] = useState<ActiveCallSession>(() =>
    phoneSyncService.getActiveCall()
  );
  const [callElapsedSec, setCallElapsedSec] = useState<number>(0);

  useEffect(() => {
    phoneSyncService.refreshFromHardware();
    const unsub = phoneSyncService.subscribe(() => {
      setSnapshot(phoneSyncService.getPhoneSnapshot());
      setActiveCall(phoneSyncService.getActiveCall());
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (activeCall.callState !== 'ACTIVE' || !activeCall.startedAtMs) {
      setCallElapsedSec(0);
      return;
    }
    const tick = () => {
      setCallElapsedSec(Math.max(0, Math.floor((Date.now() - activeCall.startedAtMs!) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeCall.callState, activeCall.startedAtMs]);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return snapshot.contacts;
    return snapshot.contacts.filter(
      (c) => c.name.toLowerCase().includes(q) || c.number.toLowerCase().includes(q)
    );
  }, [snapshot.contacts, searchQuery]);

  const isNative = phoneSyncService.isNativeAndroid();

  const surfaceCard = isLight
    ? 'bg-[#f5f4ef] border-black text-slate-900'
    : 'bg-[#0d121c] border-white text-white';

  const rowSurface = isLight
    ? 'bg-[#eae9e3] border-black/80 hover:bg-[#e1e0d9] text-slate-900'
    : 'bg-[#080d17] border-white/50 hover:bg-[#111b2e] text-white';

  const handleDialRecent = (item: PhoneRecentCall) => {
    phoneSyncService.placeCall(item.name, item.number, 'HFP');
  };

  const handleDialContact = (contact: PhoneContact) => {
    phoneSyncService.placeCall(contact.name, contact.number, 'HFP');
  };

  return (
    <div
      className={`w-full h-full flex flex-col gap-2 min-h-0 overflow-hidden ${
        compact ? '' : `rounded-2xl border p-3 ${surfaceCard}`
      }`}
    >
      {/* Top Row: Connected Phone + Segmented Tabs (Recents / Favorites / Contacts) + Sync */}
      <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div
          className={`flex items-center gap-1 p-1 rounded-xl border ${
            isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white/60'
          }`}
        >
          {(
            [
              { id: 'recents', label: 'Recents', icon: Clock, count: snapshot.recents.length },
              { id: 'favorites', label: 'Favorites', icon: Star, count: snapshot.favorites.length },
              { id: 'contacts', label: 'Contacts', icon: Users, count: snapshot.contacts.length },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-gauge font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono-telemetry opacity-75 hidden sm:inline truncate max-w-[160px]">
            {connectedPhoneName} · {snapshot.source === 'pbap' ? 'Bluetooth PBAP' : 'Synced'}
          </span>
          <button
            type="button"
            onClick={() => phoneSyncService.requestPhoneSyncPermission()}
            title="Sync phone contacts and recents"
            className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-[11px] font-gauge font-bold flex items-center gap-1.5 shrink-0 ${rowSurface}`}
          >
            <RefreshCw className="w-3.5 h-3.5 text-sky-500" />
            <span className="hidden md:inline">Sync</span>
          </button>
        </div>
      </div>

      {/* Live Active / Incoming Call Banner */}
      {activeCall.callState !== 'IDLE' && (
        <div className="px-3 py-2 rounded-xl bg-emerald-600/15 border border-emerald-500 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="font-gauge text-xs font-bold truncate">
              {activeCall.contactName || activeCall.phoneNumber}
            </div>
            <div className="text-[11px] font-mono-telemetry opacity-80 tabular-nums">
              {activeCall.source === 'WHATSAPP' ? 'WhatsApp Audio' : 'Bluetooth HFP'} ·{' '}
              {activeCall.callState === 'ACTIVE'
                ? formatCallDuration(callElapsedSec) || '0:00'
                : activeCall.callState === 'DIALING'
                ? 'Dialing...'
                : 'Incoming call'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeCall.callState === 'RINGING' && (
              <button
                type="button"
                onClick={() => phoneSyncService.answerActiveCall()}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-gauge font-bold"
              >
                Answer
              </button>
            )}
            {activeCall.callState !== 'RINGING' && (
              <button
                type="button"
                onClick={() => phoneSyncService.toggleMuteCall()}
                aria-label={activeCall.isMuted ? 'Unmute call' : 'Mute call'}
                className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl border flex items-center justify-center ${
                  activeCall.isMuted
                    ? 'bg-amber-600 border-amber-500 text-white'
                    : rowSurface
                }`}
              >
                {activeCall.isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => phoneSyncService.hangUpCall()}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-gauge font-bold flex items-center gap-1.5"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>{activeCall.callState === 'RINGING' ? 'Decline' : 'End'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Native Android Permission Gate (Shown on Raspberry Pi ONLY when Contacts / Call Log permission not yet granted) */}
      {isNative && !snapshot.permissionGranted ? (
        <div className={`flex-1 rounded-xl border p-4 flex flex-col items-center justify-center text-center gap-2.5 ${rowSurface}`}>
          <ShieldAlert className="w-8 h-8 text-amber-500" />
          <div className="font-gauge text-sm font-bold">
            Allow Phonebook &amp; Call History Sync
          </div>
          <p className="text-xs opacity-80 max-w-sm">
            Enable Contacts and Call Log access on {connectedPhoneName} (Bluetooth Contact Sharing)
            to list your real Recents, Favorites, and Contacts here.
          </p>
          <button
            type="button"
            onClick={() => phoneSyncService.requestPhoneSyncPermission()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold"
          >
            Grant Contacts &amp; Call Log Access
          </button>
        </div>
      ) : (
        <>
          {/* Contacts Search Filter (only in Contacts tab) */}
          {tab === 'contacts' && (
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border shrink-0 ${rowSurface}`}
            >
              <Search className="w-4 h-4 opacity-60 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${connectedPhoneName} contacts...`}
                className="flex-1 bg-transparent text-xs focus:outline-none min-w-0"
              />
            </div>
          )}

          {/* TAB 1: RECENTS */}
          {tab === 'recents' && (
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-0">
              {snapshot.recents.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4 opacity-75">
                  <Clock className="w-7 h-7 mb-1.5 opacity-60" />
                  <div className="font-gauge text-xs font-bold">No recent calls synced</div>
                  <div className="text-[11px] mt-0.5">
                    Ensure Bluetooth Contact Sharing is enabled on {connectedPhoneName}, then tap Sync.
                  </div>
                </div>
              ) : (
                snapshot.recents.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => handleDialRecent(item)}
                    className={`w-full min-h-[54px] px-3 py-2 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors ${rowSurface}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          item.callType === 'missed'
                            ? 'bg-rose-500/15 text-rose-500'
                            : item.callType === 'incoming'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-sky-500/15 text-sky-500'
                        }`}
                      >
                        {item.callType === 'missed' ? (
                          <PhoneMissed className="w-4 h-4" />
                        ) : item.callType === 'incoming' ? (
                          <PhoneIncoming className="w-4 h-4" />
                        ) : (
                          <PhoneOutgoing className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold truncate ${
                            item.callType === 'missed' ? 'text-rose-500' : ''
                          }`}
                        >
                          {item.name}
                        </div>
                        <div className="text-[11px] font-mono-telemetry opacity-75 tabular-nums truncate">
                          {item.number}
                          {item.durationSec > 0 ? ` · ${formatCallDuration(item.durationSec)}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-[11px] font-mono-telemetry opacity-70 tabular-nums">
                        {item.timestamp}
                      </span>
                      <span className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                        <Phone className="w-4 h-4" />
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {/* TAB 2: FAVORITES */}
          {tab === 'favorites' && (
            <div className="flex-1 overflow-y-auto min-h-0 pr-1">
              {snapshot.favorites.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4 opacity-75">
                  <Star className="w-7 h-7 mb-1.5 opacity-60" />
                  <div className="font-gauge text-xs font-bold">No favorite contacts</div>
                  <div className="text-[11px] mt-0.5">
                    Star contacts on {connectedPhoneName} to pin them for one-tap calling.
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {snapshot.favorites.map((fav) => (
                    <button
                      type="button"
                      key={fav.id}
                      onClick={() => handleDialContact(fav)}
                      className={`min-h-[96px] p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-center transition-colors ${rowSurface}`}
                    >
                      <div className="w-11 h-11 rounded-full bg-sky-600 text-white font-gauge font-bold text-sm flex items-center justify-center">
                        {fav.initials}
                      </div>
                      <div className="text-xs font-bold truncate w-full">{fav.name}</div>
                      <div className="text-[10px] font-mono-telemetry opacity-70 truncate w-full">
                        {fav.label}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CONTACTS */}
          {tab === 'contacts' && (
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-0">
              {filteredContacts.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4 opacity-75">
                  <Users className="w-7 h-7 mb-1.5 opacity-60" />
                  <div className="font-gauge text-xs font-bold">No matching contacts</div>
                </div>
              ) : (
                filteredContacts.map((contact) => (
                  <button
                    type="button"
                    key={contact.id}
                    onClick={() => handleDialContact(contact)}
                    className={`w-full min-h-[54px] px-3 py-2 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors ${rowSurface}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-sky-600/15 text-sky-600 dark:text-cyan-300 font-gauge font-bold text-xs flex items-center justify-center shrink-0">
                        {contact.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate flex items-center gap-1.5">
                          <span className="truncate">{contact.name}</span>
                          {contact.isFavorite && (
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] font-mono-telemetry opacity-75 tabular-nums truncate">
                          {contact.label} · {contact.number}
                        </div>
                      </div>
                    </div>

                    <span className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4" />
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
