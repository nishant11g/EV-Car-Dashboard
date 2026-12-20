/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Unified Phonebook (PBAP) & WhatsApp Sync Service
 *  - Native Android (Raspberry Pi 4B / emteria.OS): Reads strictly real Contacts,
 *    Call Logs, and WhatsApp Chats/Calls from IshminNativeBridge (zero dummy data).
 *  - Web Browser Preview Only: Provides realistic sample Contacts, Recents, Favorites,
 *    and interactive WhatsApp Chats/Calls so every flow is testable in preview.
 */

import { Capacitor } from '@capacitor/core';
import {
  PhoneContact,
  PhoneRecentCall,
  PhoneSyncSnapshot,
  WhatsAppCallItem,
  WhatsAppChat,
  WhatsAppSnapshot,
} from '../types/telemetry';

export interface ActiveCallSession {
  callState: 'IDLE' | 'RINGING' | 'DIALING' | 'ACTIVE';
  phoneNumber: string;
  contactName: string;
  source: 'HFP' | 'WHATSAPP';
  isMuted: boolean;
  startedAtMs: number | null;
}

const isNativeHardware = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

const formatNowTime = (): string =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// ==================== WEB PREVIEW SAMPLE DATA ONLY (NEVER USED ON RASPBERRY PI) ====================

const PREVIEW_CONTACTS: PhoneContact[] = [
  {
    id: 'c-1',
    name: 'Aarav Sharma',
    number: '+91 98450 21490',
    label: 'Mobile',
    isFavorite: true,
    initials: 'AS',
  },
  {
    id: 'c-2',
    name: 'Ananya Verma',
    number: '+91 99001 44812',
    label: 'Home',
    isFavorite: true,
    initials: 'AV',
  },
  {
    id: 'c-3',
    name: 'Ishmin EV Service',
    number: '+91 80412 88900',
    label: 'Work',
    isFavorite: true,
    initials: 'IE',
  },
  {
    id: 'c-4',
    name: 'Kabir Mehta',
    number: '+91 98802 77315',
    label: 'Mobile',
    isFavorite: true,
    initials: 'KM',
  },
  {
    id: 'c-5',
    name: 'Diya Nair',
    number: '+91 97411 60522',
    label: 'Mobile',
    isFavorite: false,
    initials: 'DN',
  },
  {
    id: 'c-6',
    name: 'Meera Iyer',
    number: '+91 98204 51930',
    label: 'Work',
    isFavorite: false,
    initials: 'MI',
  },
  {
    id: 'c-7',
    name: 'Rohan Kulkarni',
    number: '+91 96118 33409',
    label: 'Mobile',
    isFavorite: false,
    initials: 'RK',
  },
  {
    id: 'c-8',
    name: 'Vikram Patel',
    number: '+91 98765 11204',
    label: 'Work',
    isFavorite: false,
    initials: 'VP',
  },
];

const PREVIEW_RECENTS: PhoneRecentCall[] = [
  {
    id: 'r-1',
    name: 'Ananya Verma',
    number: '+91 99001 44812',
    callType: 'incoming',
    timestamp: '10:14 AM',
    durationSec: 185,
  },
  {
    id: 'r-2',
    name: 'Aarav Sharma',
    number: '+91 98450 21490',
    callType: 'missed',
    timestamp: '09:42 AM',
    durationSec: 0,
  },
  {
    id: 'r-3',
    name: 'Ishmin EV Service',
    number: '+91 80412 88900',
    callType: 'outgoing',
    timestamp: '08:55 AM',
    durationSec: 242,
  },
  {
    id: 'r-4',
    name: 'Kabir Mehta',
    number: '+91 98802 77315',
    callType: 'outgoing',
    timestamp: 'Yesterday',
    durationSec: 94,
  },
  {
    id: 'r-5',
    name: 'Rohan Kulkarni',
    number: '+91 96118 33409',
    callType: 'incoming',
    timestamp: 'Yesterday',
    durationSec: 63,
  },
];

const createInitialPreviewWhatsAppChats = (): WhatsAppChat[] => [
  {
    id: 'wa-chat-1',
    senderName: 'Ananya Verma',
    isGroup: false,
    unreadCount: 2,
    canDirectReply: true,
    lastTimestamp: '10:18 AM',
    messages: [
      {
        id: 'm-1',
        sender: 'Ananya Verma',
        text: 'Hey, did you leave from the EV charging hub?',
        timestamp: '10:16 AM',
        fromMe: false,
      },
      {
        id: 'm-2',
        sender: 'Ananya Verma',
        text: 'Let me know your ETA once you reach Outer Ring Road.',
        timestamp: '10:18 AM',
        fromMe: false,
      },
    ],
  },
  {
    id: 'wa-chat-2',
    senderName: 'Ishmin Cockpit Team',
    isGroup: true,
    unreadCount: 1,
    canDirectReply: true,
    lastTimestamp: '09:50 AM',
    messages: [
      {
        id: 'm-3',
        sender: 'Kabir Mehta',
        text: 'Track telemetry looks clean. Pack A & B balancing is steady at 28°C.',
        timestamp: '09:50 AM',
        fromMe: false,
      },
    ],
  },
  {
    id: 'wa-chat-3',
    senderName: 'Aarav Sharma',
    isGroup: false,
    unreadCount: 0,
    canDirectReply: true,
    lastTimestamp: '09:12 AM',
    messages: [
      {
        id: 'm-4',
        sender: 'Aarav Sharma',
        text: 'Shared the parking bay pin for Bengaluru Tech Park Gate 2.',
        timestamp: '09:12 AM',
        fromMe: false,
      },
    ],
  },
];

const createInitialPreviewWhatsAppCalls = (): WhatsAppCallItem[] => [
  {
    id: 'wa-call-1',
    callerName: 'Kabir Mehta',
    phoneNumber: '+91 98802 77315',
    direction: 'incoming',
    status: 'ended',
    timestamp: '10:05 AM',
    durationSec: 132,
  },
  {
    id: 'wa-call-2',
    callerName: 'Ananya Verma',
    phoneNumber: '+91 99001 44812',
    direction: 'missed',
    status: 'ended',
    timestamp: '09:30 AM',
    durationSec: 0,
  },
  {
    id: 'wa-call-3',
    callerName: 'Diya Nair',
    phoneNumber: '+91 97411 60522',
    direction: 'outgoing',
    status: 'ended',
    timestamp: 'Yesterday',
    durationSec: 215,
  },
];

// ==================== SERVICE IMPLEMENTATION ====================

class PhoneSyncService {
  private listeners: Set<() => void> = new Set();
  private phoneSnapshot: PhoneSyncSnapshot;
  private whatsappSnapshot: WhatsAppSnapshot;
  private activeCall: ActiveCallSession = {
    callState: 'IDLE',
    phoneNumber: '',
    contactName: '',
    source: 'HFP',
    isMuted: false,
    startedAtMs: null,
  };
  private previewCallTimer: number | null = null;

  constructor() {
    if (isNativeHardware()) {
      this.phoneSnapshot = {
        permissionGranted: false,
        lastSyncedAt: '',
        source: 'pbap',
        recents: [],
        favorites: [],
        contacts: [],
      };
      this.whatsappSnapshot = {
        notificationAccessGranted: false,
        source: 'notification_listener',
        chats: [],
        calls: [],
      };
    } else {
      this.phoneSnapshot = {
        permissionGranted: true,
        lastSyncedAt: formatNowTime(),
        source: 'preview',
        recents: [...PREVIEW_RECENTS],
        favorites: PREVIEW_CONTACTS.filter((c) => c.isFavorite),
        contacts: [...PREVIEW_CONTACTS],
      };
      this.whatsappSnapshot = {
        notificationAccessGranted: true,
        source: 'preview',
        chats: createInitialPreviewWhatsAppChats(),
        calls: createInitialPreviewWhatsAppCalls(),
      };
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('ishmin-phonebook-update', (event: Event) => {
        const detail = (event as CustomEvent<PhoneSyncSnapshot>).detail;
        if (detail && typeof detail === 'object') {
          this.phoneSnapshot = detail;
          this.notify();
        }
      });

      window.addEventListener('ishmin-whatsapp-update', (event: Event) => {
        const detail = (event as CustomEvent<WhatsAppSnapshot>).detail;
        if (detail && typeof detail === 'object') {
          this.whatsappSnapshot = detail;
          this.notify();
        }
      });

      window.addEventListener('ishmin-call-event', (event: Event) => {
        const detail = (
          event as CustomEvent<{
            callState: 'IDLE' | 'RINGING' | 'DIALING' | 'ACTIVE';
            phoneNumber: string;
            phoneName: string;
          }>
        ).detail;
        if (!detail) return;
        this.activeCall = {
          callState: detail.callState,
          phoneNumber: detail.phoneNumber || '',
          contactName: detail.phoneName || detail.phoneNumber || '',
          source: 'HFP',
          isMuted: detail.callState === 'IDLE' ? false : this.activeCall.isMuted,
          startedAtMs:
            detail.callState === 'ACTIVE'
              ? this.activeCall.startedAtMs ?? Date.now()
              : null,
        };
        this.notify();
      });
    }
  }

  public isNativeAndroid(): boolean {
    return isNativeHardware();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((l) => l());
  }

  public getPhoneSnapshot(): PhoneSyncSnapshot {
    return this.phoneSnapshot;
  }

  public getWhatsAppSnapshot(): WhatsAppSnapshot {
    return this.whatsappSnapshot;
  }

  public getActiveCall(): ActiveCallSession {
    return this.activeCall;
  }

  public refreshFromHardware(): void {
    if (!isNativeHardware()) {
      this.phoneSnapshot = {
        ...this.phoneSnapshot,
        lastSyncedAt: formatNowTime(),
      };
      this.notify();
      return;
    }

    try {
      const rawPhone = window.IshminNativeBridge?.getPhoneBookSnapshotJson?.();
      if (rawPhone) {
        const parsed = JSON.parse(rawPhone) as PhoneSyncSnapshot;
        if (parsed && typeof parsed === 'object') {
          this.phoneSnapshot = {
            permissionGranted: Boolean(parsed.permissionGranted),
            lastSyncedAt: parsed.lastSyncedAt || formatNowTime(),
            source: 'pbap',
            recents: Array.isArray(parsed.recents) ? parsed.recents : [],
            favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
            contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
          };
        }
      }
    } catch {
      // Keep existing snapshot safely
    }

    try {
      const rawWa = window.IshminNativeBridge?.getWhatsAppSnapshotJson?.();
      if (rawWa) {
        const parsed = JSON.parse(rawWa) as WhatsAppSnapshot;
        if (parsed && typeof parsed === 'object') {
          this.whatsappSnapshot = {
            notificationAccessGranted: Boolean(parsed.notificationAccessGranted),
            source: 'notification_listener',
            chats: Array.isArray(parsed.chats) ? parsed.chats : [],
            calls: Array.isArray(parsed.calls) ? parsed.calls : [],
          };
        }
      }
    } catch {
      // Keep existing snapshot safely
    }

    this.notify();
  }

  public requestPhoneSyncPermission(): void {
    if (isNativeHardware()) {
      try {
        window.IshminNativeBridge?.requestPhoneBookSync?.();
      } catch {
        // ignore
      }
    } else {
      this.refreshFromHardware();
    }
  }

  public openWhatsAppNotificationSettings(): void {
    if (isNativeHardware()) {
      try {
        window.IshminNativeBridge?.openNotificationAccessSettings?.();
      } catch {
        // ignore
      }
    }
  }

  public placeCall(contactName: string, phoneNumber: string, source: 'HFP' | 'WHATSAPP' = 'HFP'): boolean {
    const cleaned = phoneNumber.trim();
    if (!cleaned) return false;

    if (isNativeHardware()) {
      try {
        const ok = Boolean(window.IshminNativeBridge?.dialPhoneNumber?.(cleaned));
        if (ok) {
          this.activeCall = {
            callState: 'DIALING',
            phoneNumber: cleaned,
            contactName: contactName || cleaned,
            source,
            isMuted: false,
            startedAtMs: null,
          };
          this.notify();
        }
        return ok;
      } catch {
        return false;
      }
    }

    // Web preview interactive call simulation + Recent history append
    if (this.previewCallTimer !== null) {
      window.clearTimeout(this.previewCallTimer);
    }

    this.activeCall = {
      callState: 'DIALING',
      phoneNumber: cleaned,
      contactName: contactName || cleaned,
      source,
      isMuted: false,
      startedAtMs: null,
    };

    if (source === 'HFP') {
      const newRecent: PhoneRecentCall = {
        id: `r-${Date.now()}`,
        name: contactName || cleaned,
        number: cleaned,
        callType: 'outgoing',
        timestamp: formatNowTime(),
        durationSec: 0,
      };
      this.phoneSnapshot = {
        ...this.phoneSnapshot,
        recents: [newRecent, ...this.phoneSnapshot.recents.slice(0, 29)],
      };
    } else {
      const newWaCall: WhatsAppCallItem = {
        id: `wa-call-${Date.now()}`,
        callerName: contactName || cleaned,
        phoneNumber: cleaned,
        direction: 'outgoing',
        status: 'active',
        timestamp: formatNowTime(),
        durationSec: 0,
      };
      this.whatsappSnapshot = {
        ...this.whatsappSnapshot,
        calls: [newWaCall, ...this.whatsappSnapshot.calls.slice(0, 19)],
      };
    }

    this.notify();

    this.previewCallTimer = window.setTimeout(() => {
      if (this.activeCall.callState === 'DIALING') {
        this.activeCall = {
          ...this.activeCall,
          callState: 'ACTIVE',
          startedAtMs: Date.now(),
        };
        this.notify();
      }
    }, 1100);

    return true;
  }

  public answerActiveCall(): void {
    if (isNativeHardware()) {
      try {
        window.IshminNativeBridge?.answerPhoneCall?.();
      } catch {
        // ignore
      }
      return;
    }
    this.activeCall = {
      ...this.activeCall,
      callState: 'ACTIVE',
      startedAtMs: Date.now(),
    };
    this.notify();
  }

  public toggleMuteCall(): void {
    if (this.activeCall.callState === 'IDLE') return;
    this.activeCall = {
      ...this.activeCall,
      isMuted: !this.activeCall.isMuted,
    };
    this.notify();
  }

  public hangUpCall(): void {
    if (this.previewCallTimer !== null) {
      window.clearTimeout(this.previewCallTimer);
      this.previewCallTimer = null;
    }

    if (isNativeHardware()) {
      try {
        window.IshminNativeBridge?.hangUpPhoneCall?.();
      } catch {
        // ignore
      }
    } else if (this.activeCall.source === 'WHATSAPP') {
      const elapsedSec = this.activeCall.startedAtMs
        ? Math.max(1, Math.round((Date.now() - this.activeCall.startedAtMs) / 1000))
        : 0;
      this.whatsappSnapshot = {
        ...this.whatsappSnapshot,
        calls: this.whatsappSnapshot.calls.map((c) =>
          c.status !== 'ended' ? { ...c, status: 'ended', durationSec: elapsedSec } : c
        ),
      };
    }

    this.activeCall = {
      callState: 'IDLE',
      phoneNumber: '',
      contactName: '',
      source: 'HFP',
      isMuted: false,
      startedAtMs: null,
    };
    this.notify();
  }

  public markChatRead(chatId: string): void {
    if (isNativeHardware()) return;
    this.whatsappSnapshot = {
      ...this.whatsappSnapshot,
      chats: this.whatsappSnapshot.chats.map((c) =>
        c.id === chatId ? { ...c, unreadCount: 0 } : c
      ),
    };
    this.notify();
  }

  public replyToWhatsAppChat(chatId: string, replyText: string): boolean {
    const trimmed = replyText.trim();
    if (!trimmed) return false;

    if (isNativeHardware()) {
      try {
        return Boolean(window.IshminNativeBridge?.replyWhatsAppChat?.(chatId, trimmed));
      } catch {
        return false;
      }
    }

    const nowTs = formatNowTime();
    this.whatsappSnapshot = {
      ...this.whatsappSnapshot,
      chats: this.whatsappSnapshot.chats.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              unreadCount: 0,
              lastTimestamp: nowTs,
              messages: [
                ...chat.messages,
                {
                  id: `m-${Date.now()}`,
                  sender: 'You',
                  text: trimmed,
                  timestamp: nowTs,
                  fromMe: true,
                },
              ],
            }
          : chat
      ),
    };
    this.notify();
    return true;
  }

  public readWhatsAppMessageAloud(senderName: string, messageText: string): boolean {
    const spoken = `WhatsApp message from ${senderName}. ${messageText}`;
    if (isNativeHardware()) {
      try {
        return Boolean(window.IshminNativeBridge?.readWhatsAppAloud?.(spoken));
      } catch {
        return false;
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(spoken);
        utter.rate = 1.0;
        window.speechSynthesis.speak(utter);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public answerWhatsAppCall(callId: string): boolean {
    if (isNativeHardware()) {
      try {
        return Boolean(window.IshminNativeBridge?.answerWhatsAppCall?.(callId));
      } catch {
        return false;
      }
    }
    const target = this.whatsappSnapshot.calls.find((c) => c.id === callId);
    if (!target) return false;
    this.whatsappSnapshot = {
      ...this.whatsappSnapshot,
      calls: this.whatsappSnapshot.calls.map((c) =>
        c.id === callId ? { ...c, status: 'active' } : c
      ),
    };
    this.activeCall = {
      callState: 'ACTIVE',
      phoneNumber: target.phoneNumber || target.callerName,
      contactName: target.callerName,
      source: 'WHATSAPP',
      isMuted: false,
      startedAtMs: Date.now(),
    };
    this.notify();
    return true;
  }

  public declineWhatsAppCall(callId: string): boolean {
    if (isNativeHardware()) {
      try {
        return Boolean(window.IshminNativeBridge?.declineWhatsAppCall?.(callId));
      } catch {
        return false;
      }
    }
    this.whatsappSnapshot = {
      ...this.whatsappSnapshot,
      calls: this.whatsappSnapshot.calls.map((c) =>
        c.id === callId ? { ...c, status: 'ended' } : c
      ),
    };
    if (this.activeCall.source === 'WHATSAPP') {
      this.activeCall = {
        callState: 'IDLE',
        phoneNumber: '',
        contactName: '',
        source: 'HFP',
        isMuted: false,
        startedAtMs: null,
      };
    }
    this.notify();
    return true;
  }
}

export const phoneSyncService = new PhoneSyncService();
