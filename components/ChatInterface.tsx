import { motion } from 'motion/react';
import React, { useState, useRef, useEffect } from 'react';
import { 
  SendHorizontal, Paperclip, ChevronLeft, 
  Search, Video, MessageCircle,
  User, Check, CheckCheck, Clock, FileText, Download,
  ImagePlus, FileImage, FileSpreadsheet,
  FileVideo, FileAudio, FileArchive, File,
  ShieldCheck, AlertTriangle, X, Trash2, Loader2
} from 'lucide-react';
import { UserRole, Message, ChatSession } from '../types';
import { StorageService } from '../services/storageService';
import { supabase } from '../services/supabaseClient';
import { EncryptionService } from '../services/encryptionService';
import { playChatNotificationSound } from '../services/soundService';
import { StatusIndicator } from './StatusIndicator';
import { safeMediaUrl } from '../lib/urlSafety';
import { analyzeConversationSafety, getFlaggedMessageSnippet } from '../lib/scamProtection';
import { ScammerBewareModal, ScammerBewareTab, ScammerBewareTarget } from './ScammerBewareModal';
import gsap from 'gsap';
import { glideIndicator, prefersReducedMotion, runPanelSwap, runStaggerEntrance } from '../lib/gsapMotion';

interface ChatInterfaceProps {
  role: UserRole;
  activeStartupId: string | null;
  soundEnabled?: boolean;
  readReceiptsEnabled?: boolean;
  onChatStateChange?: (isOpen: boolean) => void;
  onViewProfile?: (userId: string) => void;
  onClose?: () => void;
}

const getFileDetails = (url: string | null | undefined, customName?: string) => {
  let name = customName || '';
  if (!name && url) {
    try {
      const decodedUrl = decodeURIComponent(url);
      const parts = decodedUrl.split('/');
      name = parts[parts.length - 1]?.split('?')[0] || '';
    } catch (e) {
      name = '';
    }
  }
  if (!name) name = 'Document';

  const ext = name.split('.').pop()?.toLowerCase() || '';

  let typeLabel = 'DOCUMENT';
  let iconName = 'text';

  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext)) {
    typeLabel = 'IMAGE';
    iconName = 'image';
  } else if (['pdf'].includes(ext)) {
    typeLabel = 'PDF';
    iconName = 'pdf';
  } else if (['doc', 'docx'].includes(ext)) {
    typeLabel = 'WORD';
    iconName = 'word';
  } else if (['xls', 'xlsx', 'csv'].includes(ext)) {
    typeLabel = 'SPREADSHEET';
    iconName = 'spreadsheet';
  } else if (['ppt', 'pptx'].includes(ext)) {
    typeLabel = 'PRESENTATION';
    iconName = 'presentation';
  } else if (['zip', 'rar', 'tar', 'gz', '7z'].includes(ext)) {
    typeLabel = 'ARCHIVE';
    iconName = 'archive';
  } else if (['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext)) {
    typeLabel = 'VIDEO';
    iconName = 'video';
  } else if (['mp3', 'wav', 'ogg', 'm4a'].includes(ext)) {
    typeLabel = 'AUDIO';
    iconName = 'audio';
  }

  return { name, ext, typeLabel, iconName };
};

const ChatInterface: React.FC<ChatInterfaceProps> = React.memo(({ 
  role, 
  activeStartupId,
  soundEnabled = true,
  readReceiptsEnabled = true,
  onChatStateChange,
  onViewProfile,
  onClose
}) => {
  // --- State ---
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [chatFilter, setChatFilter] = useState<'all' | 'unread'>('all');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const chatListRef = useRef<HTMLDivElement>(null);
  const conversationPaneRef = useRef<HTMLDivElement>(null);
  const filterTrackRef = useRef<HTMLDivElement>(null);
  const filterIndicatorRef = useRef<HTMLSpanElement>(null);
  const filterBtnRefs = useRef<Record<'all' | 'unread', HTMLButtonElement | null>>({ all: null, unread: null });
  const filterMountedRef = useRef(false);
  
  // Notification Toast State
  const [notification, setNotification] = useState<{ id: string, name: string, message: string } | null>(null);
  const notificationTimerRef = useRef<any>(null);

  // Realtime Presence & Typing State
  const [isPeerTyping, setIsPeerTyping] = useState(false);
  const [isPeerOnline, setIsPeerOnline] = useState(false);
  const typingTimeoutRef = useRef<any>(null);
  const peerTypingTimeoutRef = useRef<any>(null);
  const subscriptionHandleRef = useRef<{
    unsubscribe: () => void;
    sendTyping: (isTyping: boolean) => void;
    broadcastReadReceipt: (messageIds: string[], readAt: string) => void;
    broadcastDeliveredReceipt: (messageId: string, deliveredAt: string) => void;
  } | null>(null);

  // Loading States
  const [isLoadingChats, setIsLoadingChats] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [pendingMessageIds, setPendingMessageIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);
  const deleteNoticeTimerRef = useRef<any>(null);

  // Refs
  const chatRootRef = useRef<HTMLDivElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const soundRef = useRef<boolean>(soundEnabled);
  const readReceiptsRef = useRef<boolean>(readReceiptsEnabled);
  const scrollTimeoutRef = useRef<any>(null);
  const chatsRef = useRef<ChatSession[]>(chats);
  const prevMsgCountRef = useRef<number>(0);
  const prevChatIdForAnimRef = useRef<string | null>(null);
  const isNearBottomRef = useRef<boolean>(true);
  const maxViewportHeightRef = useRef<number>(typeof window !== 'undefined' ? window.innerHeight : 0);
  const isKeyboardOpenRef = useRef<boolean>(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  // Scammer Beware Safety State
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const [dismissedSafetyChatIds, setDismissedSafetyChatIds] = useState<Record<string, boolean>>({});
  const [scamModalOpen, setScamModalOpen] = useState(false);
  const [scamModalTab, setScamModalTab] = useState<ScammerBewareTab>('guide');
  const [scamModalTarget, setScamModalTarget] = useState<ScammerBewareTarget | null>(null);

  // Keep refs in sync
  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

  useEffect(() => {
    readReceiptsRef.current = readReceiptsEnabled;
  }, [readReceiptsEnabled]);

  // --- Initialization ---

  // --- Initialization ---

  // Stabilize mobile visualViewport height/offset without causing bounce loops
  useEffect(() => {
    const originalBodyBg = document.body.style.backgroundColor;
    const originalHtmlBg = document.documentElement.style.backgroundColor;
    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;

    const isDarkActive = document.documentElement.classList.contains('dark');
    document.body.style.backgroundColor = isDarkActive ? '#09090b' : '#F9FAFB';
    document.documentElement.style.backgroundColor = isDarkActive ? '#09090b' : '#F9FAFB';

    let rafId: number | null = null;
    let lastVh = window.visualViewport?.height ?? window.innerHeight;
    const desktopMq = window.matchMedia('(min-width: 768px)');

    const applyViewportMetrics = () => {
      rafId = null;
      const rootEl = chatRootRef.current;
      if (!rootEl) return;

      if (desktopMq.matches) {
        rootEl.style.height = '';
        rootEl.style.top = '';
        rootEl.style.bottom = '';
        document.body.style.overflow = originalBodyOverflow;
        document.documentElement.style.overflow = originalHtmlOverflow;
        if (isKeyboardOpenRef.current) {
          isKeyboardOpenRef.current = false;
          setIsKeyboardOpen(false);
        }
        return;
      }

      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';

      const vv = window.visualViewport;
      const currentHeight = Math.round(vv ? vv.height : window.innerHeight);
      const offsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;

      // Track baseline viewport height to distinguish real keyboard opening from small URL bar shifts
      if (currentHeight > maxViewportHeightRef.current) {
        maxViewportHeightRef.current = currentHeight;
      }
      const heightDrop = maxViewportHeightRef.current - currentHeight;
      const keyboardNowOpen = heightDrop > 120;

      // Direct style mutation avoids React re-render jank during keyboard animation
      rootEl.style.top = `${offsetTop}px`;
      rootEl.style.height = `${currentHeight}px`;
      rootEl.style.bottom = 'auto';

      const keyboardShrankSignificantly = keyboardNowOpen && lastVh - currentHeight > 40;
      const keyboardJustOpened = keyboardNowOpen && !isKeyboardOpenRef.current;

      if (keyboardNowOpen !== isKeyboardOpenRef.current) {
        isKeyboardOpenRef.current = keyboardNowOpen;
        setIsKeyboardOpen(keyboardNowOpen);
      }

      // Only pin messages to bottom when keyboard opens or grows while already near bottom
      if (
        (keyboardJustOpened || keyboardShrankSignificantly) &&
        isNearBottomRef.current &&
        messagesContainerRef.current
      ) {
        messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
      }

      lastVh = currentHeight;
    };

    const scheduleMetrics = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyViewportMetrics);
    };

    const handleOrientationChange = () => {
      maxViewportHeightRef.current = window.innerHeight;
      scheduleMetrics();
    };

    applyViewportMetrics();
    window.addEventListener('resize', scheduleMetrics, { passive: true });
    window.addEventListener('orientationchange', handleOrientationChange, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', scheduleMetrics, { passive: true });
      window.visualViewport.addEventListener('scroll', scheduleMetrics, { passive: true });
    }
    desktopMq.addEventListener?.('change', scheduleMetrics);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.body.style.backgroundColor = originalBodyBg;
      document.documentElement.style.backgroundColor = originalHtmlBg;
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;

      if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (peerTypingTimeoutRef.current) clearTimeout(peerTypingTimeoutRef.current);
      if (deleteNoticeTimerRef.current) clearTimeout(deleteNoticeTimerRef.current);

      window.removeEventListener('resize', scheduleMetrics);
      window.removeEventListener('orientationchange', handleOrientationChange);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', scheduleMetrics);
        window.visualViewport.removeEventListener('scroll', scheduleMetrics);
      }
      desktopMq.removeEventListener?.('change', scheduleMetrics);
    };
  }, []);

  // Keep ref in sync for callbacks
  useEffect(() => {
      soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const playNotificationSound = () => {
      if (!soundRef.current) return;
      playChatNotificationSound();
  };

  useEffect(() => {
    const init = async () => {
      // Use StorageService for safe mock handling
      const userId = await StorageService.getCurrentUserId();
      if (userId) {
        setCurrentUserId(userId);
        setBlockedUserIds(StorageService.getBlockedUsers(userId).map((u) => u.id));
        await loadChats();
      }
    };
    init();
  }, []);

  // Notify parent of state (for mobile nav hiding)
  useEffect(() => {
    onChatStateChange?.(!!selectedChatId);
  }, [selectedChatId, onChatStateChange]);

  // Handle Prop-based Match/Navigation
  useEffect(() => {
    const connectToStartup = async () => {
      if (activeStartupId) {
        const userId = await StorageService.getCurrentUserId();
        if (activeStartupId === userId) return;
        
        // If we are already selected this chat, do nothing
        const existing = chats.find(c => c.startupId === activeStartupId);
        if (existing && selectedChatId === existing.id) return;
        
        if (existing) {
          setSelectedChatId(existing.id);
        } else {
          // Create new connection if none exists
          const newId = await StorageService.ensureConnection(activeStartupId);
          if (newId) {
            await loadChats(); // Reload chats to include the new one
            setSelectedChatId(newId);
          }
        }
      }
    };

    if (activeStartupId) {
        connectToStartup();
    }
  }, [activeStartupId, chats]); // Re-run if chats change or prop changes

  // --- Data Loading ---

  const loadChats = async (silent = false) => {
    if (!silent) setIsLoadingChats(true);
    const data = await StorageService.getChats();
    setChats(data);
    if (!silent) setIsLoadingChats(false);
  };

  const loadMessages = async (chatId: string, showSpinner = false) => {
    if (showSpinner) setIsLoadingMessages(true);
    try {
      const activeChatData = chatsRef.current.find(c => c.id === chatId);
      const msgs = await StorageService.getMessages(chatId, activeChatData?.peerPublicKey);
      setMessages(msgs);
      scrollToBottom();
    } finally {
      if (showSpinner) setIsLoadingMessages(false);
    }
  };

  // --- Realtime Global Subscription for Chat List ---
  useEffect(() => {
    if (!currentUserId) return;

    const sub = StorageService.subscribeToGlobalMessages(async (msg) => {
        if (msg._table === 'chats') {
            await loadChats(true);
            return;
        }

        if (msg._eventType === 'DELETE') {
            if (msg.id && msg.chat_id === selectedChatId) {
                setMessages(prev => prev.filter(m => m.id !== msg.id));
                setConfirmDeleteId(prev => (prev === msg.id ? null : prev));
            }
            await loadChats(true);
            return;
        }

        // Handle message status/read-receipt updates in real time on the sidebar
        if (msg._eventType === 'UPDATE') {
            setChats(prev => prev.map(c => {
                if (c.id !== msg.chat_id) return c;
                const updated: ChatSession = { ...c };
                if (msg.sender_id === currentUserId) {
                    updated.lastMessageStatus = msg.status || updated.lastMessageStatus;
                    updated.lastMessageReadAt = msg.read_at || updated.lastMessageReadAt;
                }
                if (msg.status === 'read' && msg.sender_id !== currentUserId) {
                    updated.unread = 0;
                }
                return updated;
            }));
            await loadChats(true);
            return;
        }

        const isMe = msg.sender_id === currentUserId;
        const chatInList = chatsRef.current.find(c => c.id === msg.chat_id);

        if (!isMe && msg.id && msg.chat_id !== selectedChatId) {
            StorageService.markMessageAsDelivered(msg.id).catch(() => {});
        }

        if (!chatInList) {
            if (!isMe) {
                await loadChats(true);
                const newChats = await StorageService.getChats();
                const newChat = newChats.find(c => c.id === msg.chat_id);
                if (newChat) {
                    const senderName = newChat.startupName;
                    setNotification({
                        id: Date.now().toString(),
                        name: senderName,
                        message: newChat.lastMessage || (
                            msg.type === 'image' ? 'Sent an image' : 
                            msg.type === 'audio' ? 'Audio Message' : 
                            msg.type === 'document' ? 'Attachment' : 'New message'
                        )
                    });
                    if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
                    notificationTimerRef.current = setTimeout(() => {
                        setNotification(null);
                    }, 3000);
                }
                if (soundEnabled) playNotificationSound();
            }
        } else {
            // Only play notification sound if the incoming message is NOT for the active selected chat
            if (!isMe && msg.chat_id !== selectedChatId) {
                if (soundEnabled) playNotificationSound();
            }
            await loadChats(true);
        }
    });

    return () => {
        sub.unsubscribe();
    };
  }, [currentUserId, selectedChatId, soundEnabled]);

  // --- Realtime Subscription for Selected Chat ---
  useEffect(() => {
    if (!selectedChatId || !currentUserId) {
      setIsPeerTyping(false);
      setIsPeerOnline(false);
      return;
    }

    setIsPeerTyping(false);
    setIsPeerOnline(false);
    setConfirmDeleteId(null);
    setDeleteNotice(null);

    const markActiveChatRead = async () => {
      // Clear local unread badge immediately when viewing the chat
      setChats(prev => prev.map(c => c.id === selectedChatId ? { ...c, unread: 0 } : c));
      if (!readReceiptsRef.current || document.visibilityState !== 'visible') return;
      const result = await StorageService.markAllMessagesAsRead(selectedChatId);
      if (result && result.messageIds.length > 0) {
        subscriptionHandleRef.current?.broadcastReadReceipt(result.messageIds, result.readAt);
      }
    };

    loadMessages(selectedChatId, true).then(() => {
      markActiveChatRead();
    });

    const subscription = StorageService.subscribeToMessages(selectedChatId, async (payload) => {
      if (payload.type === 'INSERT') {
        const raw = payload.message;
        
        // Defensive check: Ensure this message actually belongs to the active selected chat
        if (raw.chat_id !== selectedChatId) return;
        
        let plainText = raw.content;
        if (raw.type === 'text' && plainText && plainText.startsWith('E2EE::')) {
            const activeChatData = chatsRef.current.find(c => c.id === selectedChatId);
            let peerKey = activeChatData?.peerPublicKey || null;
            if (!peerKey) {
                peerKey = await StorageService.getPeerPublicKeyForChat(selectedChatId);
            }
            plainText = await EncryptionService.decryptMessage(plainText, peerKey);
        }

        if (raw.sender_id !== currentUserId) {
            setIsPeerTyping(false);
            playNotificationSound();
            if (readReceiptsRef.current && document.visibilityState === 'visible') {
                const readAt = await StorageService.markMessageAsRead(raw.id, selectedChatId);
                if (readAt) {
                    subscription.broadcastReadReceipt([raw.id], readAt);
                }
            } else {
                const delivered = await StorageService.markMessageAsDelivered(raw.id);
                if (delivered) {
                    subscription.broadcastDeliveredReceipt(raw.id, new Date().toISOString());
                }
            }
        }

        setMessages(prev => {
          const existingIdx = prev.findIndex(m => m.id === raw.id);
          if (existingIdx !== -1) {
            return prev.map(m => m.id === raw.id ? {
              ...m,
              status: raw.status || m.status,
              deliveredAt: raw.delivered_at || m.deliveredAt,
              readAt: raw.read_at || m.readAt
            } : m);
          }
          const withoutTemp = prev.filter(m => !(m.id.startsWith('temp-') && m.text === plainText));
          
          return [...withoutTemp, {
            id: raw.id,
            senderId: raw.sender_id,
            text: plainText,
            type: raw.type,
            timestamp: raw.created_at,
            isMe: raw.sender_id === currentUserId,
            fileName: raw.file_name,
            fileSize: raw.file_size,
            duration: raw.duration,
            reactions: raw.reactions || [],
            status: raw.status || 'sent',
            deliveredAt: raw.delivered_at || null,
            readAt: raw.read_at || null
          }];
        });
        scrollToBottom({ smooth: true, force: raw.sender_id === currentUserId });
      } else if (payload.type === 'UPDATE') {
        const raw = payload.message;
        if (raw.chat_id !== selectedChatId) return;
        if (raw.status === 'read' || raw.read_at) {
          setConfirmDeleteId(prev => (prev === raw.id ? null : prev));
        }
        setMessages(prev => prev.map(m => m.id === raw.id ? {
          ...m,
          status: raw.status || m.status,
          deliveredAt: raw.delivered_at || m.deliveredAt,
          readAt: raw.read_at || m.readAt,
          reactions: raw.reactions || m.reactions || []
        } : m));
      } else if (payload.type === 'DELETE') {
        if (!payload.id) return;
        setMessages(prev => prev.filter(m => m.id !== payload.id));
        setConfirmDeleteId(prev => (prev === payload.id ? null : prev));
        loadChats(true);
      } else if (payload.type === 'READ_RECEIPT') {
        const ids = new Set(payload.messageIds || []);
        const readAt = payload.readAt || new Date().toISOString();
        setConfirmDeleteId(prev => {
          if (!prev) return null;
          if (ids.has(prev) || payload.readerId) return null;
          return prev;
        });
        setMessages(prev => prev.map(m => {
          if (m.isMe && (ids.has(m.id) || (payload.readerId && m.status !== 'read'))) {
            return { ...m, status: 'read', deliveredAt: m.deliveredAt || readAt, readAt: m.readAt || readAt };
          }
          return m;
        }));
      } else if (payload.type === 'DELIVERED_RECEIPT') {
        const deliveredAt = payload.deliveredAt || new Date().toISOString();
        setMessages(prev => prev.map(m => {
          if (m.id === payload.messageId && m.status === 'sent') {
            return { ...m, status: 'delivered', deliveredAt };
          }
          return m;
        }));
      } else if (payload.type === 'TYPING') {
        setIsPeerTyping(!!payload.isTyping);
        if (peerTypingTimeoutRef.current) clearTimeout(peerTypingTimeoutRef.current);
        if (payload.isTyping) {
          peerTypingTimeoutRef.current = setTimeout(() => setIsPeerTyping(false), 3500);
          scrollToBottom({ smooth: true, force: false });
        }
      } else if (payload.type === 'PRESENCE') {
        const activeChatData = chatsRef.current.find(c => c.id === selectedChatId);
        const partnerId = activeChatData?.startupId;
        const onlineIds: string[] = payload.onlineUserIds || [];
        setIsPeerOnline(partnerId ? onlineIds.includes(partnerId) : onlineIds.some(id => id !== currentUserId));
      }
    }, currentUserId);

    subscriptionHandleRef.current = subscription;

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        markActiveChatRead();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    // Fallback sync every 25s in case websocket momentarily drops
    const pollInterval = setInterval(() => {
      loadMessages(selectedChatId);
    }, 25000);

    return () => {
      subscription.sendTyping(false);
      subscription.unsubscribe();
      subscriptionHandleRef.current = null;
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      clearInterval(pollInterval);
    };
  }, [selectedChatId, currentUserId, readReceiptsEnabled]);

  const scrollToBottom = (options?: { smooth?: boolean; force?: boolean }) => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const force = options?.force ?? true;
    if (!force && !isNearBottomRef.current) return;

    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    const shouldSmooth = Boolean(options?.smooth && !isKeyboardOpenRef.current && !prefersReducedMotion());

    window.requestAnimationFrame(() => {
      const target = messagesContainerRef.current;
      if (!target) return;
      if (shouldSmooth) {
        target.scrollTo({ top: target.scrollHeight, behavior: 'smooth' });
      } else {
        target.scrollTop = target.scrollHeight;
      }
      isNearBottomRef.current = true;
    });
  };

  // --- Actions ---

  const generateClientUuid = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  };

  const handleInputChange = (value: string) => {
    setInput(value);
    if (!selectedChatId) return;
    if (value.trim().length > 0) {
      subscriptionHandleRef.current?.sendTyping(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        subscriptionHandleRef.current?.sendTyping(false);
      }, 2000);
    } else {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      subscriptionHandleRef.current?.sendTyping(false);
    }
  };

  const handleSendMessage = async (overrideContent?: string, overrideType: 'text' | 'image' | 'audio' = 'text', additionalData?: any) => {
    if ((!input.trim() && !overrideContent) || !selectedChatId || !currentUserId) return;

    const clientUuid = generateClientUuid();
    const content = overrideContent || input.trim();
    
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    subscriptionHandleRef.current?.sendTyping(false);

    const optimisticMsg: Message = {
      id: clientUuid,
      senderId: currentUserId,
      text: content,
      type: overrideType as any,
      timestamp: new Date().toISOString(),
      isMe: true,
      status: 'sent',
      ...additionalData
    };

    setMessages(prev => [...prev, optimisticMsg]);
    setPendingMessageIds(prev => (prev.includes(clientUuid) ? prev : [...prev, clientUuid]));
    setInput('');
    scrollToBottom({ smooth: true, force: true });
    setIsSending(true);

    try {
      const activeChatData = chats.find(c => c.id === selectedChatId);
      const saved = await StorageService.addMessage(optimisticMsg, selectedChatId, activeChatData?.peerPublicKey);
      if (saved) {
        setMessages(prev => prev.map(m => m.id === clientUuid ? { ...saved, isMe: true, status: saved.status || m.status } : m));
        loadChats(true);
      } else {
        console.error("Failed to save message to DB");
        setMessages(prev => prev.map(m => m.id === clientUuid ? { ...m, text: "Failed to send: " + m.text } : m));
      }
    } catch (e) {
      console.error("Send failed", e);
    } finally {
      setPendingMessageIds(prev => prev.filter(id => id !== clientUuid));
      setIsSending(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedChatId || !currentUserId) return;

    // Actual file upload to storage bucket
    const fileUrl = await StorageService.uploadFile(file, 'images');
    
    const clientUuid = generateClientUuid();
    const optimisticMsg: Message = {
      id: clientUuid,
      senderId: currentUserId,
      text: fileUrl || file.name,
      type: 'document',
      fileName: file.name,
      fileSize: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
      timestamp: new Date().toISOString(),
      isMe: true,
      status: 'sent'
    };

    setMessages(prev => [...prev, optimisticMsg]);
    setPendingMessageIds(prev => (prev.includes(clientUuid) ? prev : [...prev, clientUuid]));
    scrollToBottom();

    try {
      // Save message with the uploaded file URL
      const saved = await StorageService.addMessage({
          ...optimisticMsg,
          text: fileUrl || file.name // Use URL if upload succeeded
      }, selectedChatId);
      if (saved) {
         setMessages(prev => prev.map(m => m.id === clientUuid ? { ...saved, isMe: true, status: saved.status || m.status } : m));
         loadChats(true);
      }
    } finally {
      setPendingMessageIds(prev => prev.filter(id => id !== clientUuid));
    }
  };

  const showDeleteNotice = (msgText: string) => {
    setDeleteNotice(msgText);
    if (deleteNoticeTimerRef.current) clearTimeout(deleteNoticeTimerRef.current);
    deleteNoticeTimerRef.current = setTimeout(() => {
      setDeleteNotice(null);
    }, 4500);
  };

  const formatLastMessagePreview = (msg?: Message | null): string => {
    if (!msg) return 'Matched! Say hello.';
    if (msg.type === 'audio') return 'Audio';
    if (msg.type === 'document') return msg.text || msg.fileName || 'Attachment';
    if (msg.type === 'image') return msg.text || 'Image';
    return msg.text || 'Message';
  };

  const handleDeleteUnreadMessage = async (msg: Message) => {
    if (!msg?.id || !selectedChatId) return;
    if (!msg.isMe || msg.id.startsWith('temp-') || pendingMessageIds.includes(msg.id)) return;
    if (msg.status === 'read' || Boolean(msg.readAt)) {
      setConfirmDeleteId(null);
      showDeleteNotice('This message has already been read and cannot be deleted.');
      return;
    }

    setDeletingMessageId(msg.id);
    try {
      const res = await StorageService.deleteUnreadMessage(msg.id);
      if (res.ok) {
        setConfirmDeleteId(null);
        setMessages(prev => {
          const remaining = prev.filter(m => m.id !== msg.id);
          const newest = remaining[remaining.length - 1];
          setChats(prevChats =>
            prevChats.map(c =>
              c.id === selectedChatId
                ? {
                    ...c,
                    lastMessage: formatLastMessagePreview(newest),
                    lastMessageSenderId: newest?.senderId,
                    lastMessageStatus: newest?.status || 'sent',
                    lastMessageReadAt: newest?.readAt ? String(newest.readAt) : null,
                    timestamp: newest?.timestamp || c.timestamp
                  }
                : c
            )
          );
          return remaining;
        });
        loadChats(true);
      } else if (res.alreadyRead) {
        setConfirmDeleteId(null);
        const readAtVal = res.readAt || new Date().toISOString();
        setMessages(prev =>
          prev.map(m =>
            m.id === msg.id
              ? { ...m, status: 'read', deliveredAt: m.deliveredAt || readAtVal, readAt: m.readAt || readAtVal }
              : m
          )
        );
        loadChats(true);
        showDeleteNotice(res.error || 'This message was just read and can no longer be deleted.');
      } else {
        setConfirmDeleteId(null);
        showDeleteNotice(res.error || 'Could not delete this message.');
      }
    } finally {
      setDeletingMessageId(null);
    }
  };

  const handleVideoCall = () => {
      // Open Google Meet in a new tab safely without opener access
      window.open('https://meet.google.com/new', '_blank', 'noopener,noreferrer');
  };

  // --- Render Components ---

  const blockedSet = React.useMemo(() => new Set(blockedUserIds), [blockedUserIds]);
  const visibleChats = React.useMemo(
    () => chats.filter((c) => !c.startupId || !blockedSet.has(c.startupId)),
    [chats, blockedSet]
  );

  const unreadChatsCount = visibleChats.filter(c => c.unread > 0).length;

  const filteredChats = visibleChats.filter(c => {
    const matchesSearch = c.startupName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = chatFilter === 'all' || c.unread > 0;
    return matchesSearch && matchesFilter;
  });

  useEffect(() => {
    const btn = filterBtnRefs.current[chatFilter];
    glideIndicator(filterIndicatorRef.current, btn, 'x', !filterMountedRef.current);
    filterMountedRef.current = true;
  }, [chatFilter, chats.length]);

  useEffect(() => {
    const listEl = chatListRef.current;
    if (!listEl || isLoadingChats || filteredChats.length === 0) return;
    const ctx = gsap.context(() => {
      runStaggerEntrance(listEl, '[data-chat-row]', { y: 8, duration: 0.3, stagger: 0.025 });
    }, listEl);
    return () => ctx.revert();
  }, [isLoadingChats, chatFilter]);

  useEffect(() => {
    if (!selectedChatId) return;
    const pane = conversationPaneRef.current;
    if (!pane) return;
    const ctx = gsap.context(() => {
      runPanelSwap(pane, { y: 8, duration: 0.24 });
    }, pane);
    return () => ctx.revert();
  }, [selectedChatId]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !selectedChatId) return;
    if (prevChatIdForAnimRef.current !== selectedChatId) {
      prevChatIdForAnimRef.current = selectedChatId;
      prevMsgCountRef.current = messages.length;
      return;
    }
    const prevCount = prevMsgCountRef.current;
    prevMsgCountRef.current = messages.length;
    if (messages.length <= prevCount || prefersReducedMotion()) return;
    const rows = container.querySelectorAll<HTMLElement>('[data-chat-msg]');
    const last = rows[rows.length - 1];
    if (!last) return;
    gsap.fromTo(
      last,
      { opacity: 0, y: 10, scale: 0.985 },
      { opacity: 1, y: 0, scale: 1, duration: 0.26, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  }, [messages.length, selectedChatId]);

  const activeChat = chats.find(c => c.id === selectedChatId);
  
  // Robust derivation of name/avatar for the header
  let headerName = 'Loading...';
  let headerAvatar = undefined;
  let headerSubtitle = 'Active now';
  let headerLastSeen = null;

  if (activeChat) {
    // Priority: Person Name (investorName) > Display Name (startupName)
    headerName = activeChat.investorName || activeChat.startupName || 'User';
    headerAvatar = activeChat.avatarUrl || activeChat.founderAvatarUrl;
    headerSubtitle = activeChat.subtitle || 'Active now';
    headerLastSeen = activeChat.lastSeen || null;

    // If the main name is the same as the subtitle (startup name), adjust subtitle
    if (headerName === activeChat.subtitle) {
      headerSubtitle = 'Active now';
    }
  }

  const conversationRisk = React.useMemo(() => analyzeConversationSafety(messages), [messages]);
  const flaggedMessageSnippet = React.useMemo(() => getFlaggedMessageSnippet(messages), [messages]);
  const isSafetyNoticeDismissed = Boolean(selectedChatId && dismissedSafetyChatIds[selectedChatId]);

  const openScammerBeware = (tab: ScammerBewareTab, evidence?: string) => {
    setScamModalTab(tab);
    setScamModalTarget(
      activeChat
        ? {
            userId: activeChat.startupId || null,
            targetId: activeChat.id,
            targetType: 'chat',
            name: headerName,
            evidenceSnippet: evidence || '',
          }
        : null
    );
    setScamModalOpen(true);
  };

  // Time formatter
  const formatTime = (dateStr: string | Date) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div 
      ref={chatRootRef}
      className="flex font-sans text-zinc-900 dark:text-zinc-100 bg-[#FFFFFF] dark:bg-[#0E0E11] fixed md:relative inset-x-0 top-0 md:inset-auto h-[100dvh] md:h-screen w-full overflow-hidden select-none select-text-for-messages touch-pan-y transition-colors"
      style={{ overscrollBehaviorY: 'none' }}
    >
      
      {/* --- LEFT SIDEBAR (CHAT LIST) --- */}
      <div className={`
        absolute inset-0 md:relative md:inset-auto md:w-[360px] lg:w-[380px] bg-[#FAFAFB] dark:bg-[#0B0B0E] border-r border-zinc-200/80 dark:border-zinc-800/80 flex flex-col z-20 transition-transform duration-300 md:h-[100dvh] overscroll-contain shrink-0
        ${selectedChatId ? '-translate-x-full md:translate-x-0' : 'translate-x-0'}
      `}>
        {/* Header */}
        <div 
          className="px-4 py-3.5 border-b border-zinc-200/70 dark:border-zinc-800/80 bg-[#FAFAFB]/95 dark:bg-[#0B0B0E]/95 backdrop-blur-md sticky top-0 z-30 shrink-0 space-y-3"
          style={{ paddingTop: 'calc(14px + env(safe-area-inset-top, 0px))' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-[19px] font-bold tracking-[-0.025em] text-zinc-950 dark:text-white" id="chat-messages-header">Messages</h1>
              {visibleChats.length > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                  {visibleChats.length}
                </span>
              )}
            </div>

            {/* GSAP Gliding Filter Switch */}
            <div
              ref={filterTrackRef}
              className="relative inline-flex items-center p-0.5 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shrink-0"
              role="tablist"
              aria-label="Filter conversations"
            >
              <span
                ref={filterIndicatorRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-md bg-white dark:bg-zinc-800 shadow-xs opacity-0"
              />
              {(['all', 'unread'] as const).map((key) => {
                const isActive = chatFilter === key;
                return (
                  <button
                    key={key}
                    ref={(el) => { filterBtnRefs.current[key] = el; }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setChatFilter(key)}
                    className={`relative z-10 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                      isActive ? 'text-zinc-950 dark:text-white' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    <span>{key === 'all' ? 'All' : 'Unread'}</span>
                    {key === 'unread' && unreadChatsCount > 0 && (
                      <span className="font-mono tabular-nums text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                        {unreadChatsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500 group-focus-within:text-zinc-700 dark:group-focus-within:text-zinc-300 transition-colors" size={14} />
            <input 
              type="text" 
              placeholder="Search conversations..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800 rounded-lg py-2 pl-9 pr-3 text-[16px] md:text-[13px] font-medium text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors font-sans"
            />
          </div>
        </div>

        {/* List */}
        <div ref={chatListRef} className="flex-1 overflow-y-auto bg-[#FAFAFB] dark:bg-[#0B0B0E] transition-colors px-2 py-2">
          {isLoadingChats ? (
            <div className="space-y-2 p-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl animate-pulse">
                  <div className="w-10 h-10 rounded-full bg-zinc-200/70 dark:bg-zinc-800 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-2/5 rounded bg-zinc-200/70 dark:bg-zinc-800" />
                    <div className="h-2.5 w-3/4 rounded bg-zinc-200/50 dark:bg-zinc-800/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredChats.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-1.5">
              <p className="text-[13px] font-medium text-zinc-700 dark:text-zinc-300">
                {chatFilter === 'unread' ? 'All caught up' : searchQuery ? 'No matching chats' : 'No messages yet'}
              </p>
              <p className="text-xs text-zinc-400 dark:text-zinc-500">
                {chatFilter === 'unread' ? 'Every conversation has been read.' : 'Matches and new threads will appear here.'}
              </p>
            </div>
          ) : (
            <div className="space-y-0.5 pb-20 sm:pb-4">
              {filteredChats.map(chat => {
                const isSelected = selectedChatId === chat.id;
                return (
                  <button
                    key={chat.id}
                    data-chat-row
                    onClick={() => setSelectedChatId(chat.id)}
                    className={`relative w-full p-2.5 rounded-xl flex items-center gap-3 transition-colors text-left group cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800'
                        : 'border border-transparent hover:bg-zinc-200/45 dark:hover:bg-zinc-900/60'
                    }`}
                  >
                    <div className="relative shrink-0">
                      {chat.avatarUrl ? <img 
                        src={chat.avatarUrl} 
                        alt={chat.startupName} 
                        className="w-10 h-10 rounded-full object-cover border border-zinc-200/80 dark:border-zinc-700/80"
                      /> : (
                        <div className="w-10 h-10 rounded-full bg-zinc-200/70 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/80 flex items-center justify-center text-zinc-500 dark:text-zinc-400">
                          <User size={17} />
                        </div>
                      )}
                      <div className="absolute -bottom-0.5 -right-0.5 z-10 border-2 border-[#FAFAFB] dark:border-[#0B0B0E] rounded-full bg-white dark:bg-zinc-950">
                         <StatusIndicator lastSeen={chat.lastSeen || ''} size="sm" variant="dot" />
                      </div>
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline gap-2 mb-0.5">
                        <h3 className={`text-[13.5px] truncate tracking-[-0.01em] transition-colors ${
                          isSelected || chat.unread > 0
                            ? 'font-semibold text-zinc-950 dark:text-white'
                            : 'font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-zinc-950 dark:group-hover:text-white'
                        }`}>{chat.startupName}</h3>
                        <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono tabular-nums whitespace-nowrap shrink-0">
                          {new Date(chat.timestamp).toLocaleDateString() === new Date().toLocaleDateString() 
                             ? formatTime(chat.timestamp)
                             : new Date(chat.timestamp).toLocaleDateString(undefined, {month:'short', day:'numeric'})}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-1 min-w-0">
                          {chat.lastMessageSenderId === currentUserId && readReceiptsEnabled && (
                            <span className="shrink-0 flex items-center" title={chat.lastMessageStatus === 'read' ? 'Read' : chat.lastMessageStatus === 'delivered' ? 'Delivered' : 'Sent'}>
                              {chat.lastMessageStatus === 'read' ? (
                                <CheckCheck size={13} className="text-sky-500" />
                              ) : chat.lastMessageStatus === 'delivered' ? (
                                <CheckCheck size={13} className="text-zinc-400 dark:text-zinc-500" />
                              ) : (
                                <Check size={13} className="text-zinc-400 dark:text-zinc-500" />
                              )}
                            </span>
                          )}
                          <p className={`text-[12.5px] leading-snug truncate ${chat.unread > 0 ? 'font-medium text-zinc-900 dark:text-zinc-100' : 'text-zinc-500 dark:text-zinc-400'}`}>
                            {(() => {
                               if (!chat.lastMessage) return '';
                               if (chat.lastMessage.startsWith('http') && (chat.lastMessage.includes('giphy') || chat.lastMessage.includes('gif'))) {
                                 return 'GIF';
                               }
                               if (chat.lastMessage.startsWith('http://') || chat.lastMessage.startsWith('https://') || chat.lastMessage.startsWith('blob:') || chat.lastMessage.startsWith('data:')) {
                                 const details = getFileDetails(chat.lastMessage);
                                 return `${details.typeLabel} attachment`;
                               }
                               return chat.lastMessage;
                             })()}
                          </p>
                        </div>

                        {chat.unread > 0 && (
                          <span className="shrink-0 min-w-[18px] h-[18px] px-1 bg-[#EAB308] text-zinc-950 rounded-full flex items-center justify-center text-[10px] font-bold font-mono tabular-nums">
                            {chat.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* --- RIGHT SIDE (CONVERSATION) --- */}
      <div className={`
        absolute inset-0 md:relative md:inset-auto flex flex-col bg-white dark:bg-[#0E0E11] z-30 transition-transform duration-300 md:h-[100dvh] md:flex-1 overflow-hidden
        ${selectedChatId ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}
      `}>
        {selectedChatId ? (
          <div ref={conversationPaneRef} className="flex flex-col flex-1 min-h-0 h-full">
            {/* Chat Header */}
            <div 
              className="bg-white/95 dark:bg-[#0E0E11]/95 backdrop-blur-md border-b border-zinc-200/70 dark:border-zinc-800/80 px-3.5 py-2.5 sm:px-6 sm:py-3.5 flex items-center justify-between shrink-0 z-40"
              style={{ paddingTop: 'calc(10px + env(safe-area-inset-top, 0px))' }}
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button 
                  onClick={() => setSelectedChatId(null)}
                  className="p-1.5 -ml-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 active:scale-95 transition-colors w-9 h-9 flex items-center justify-center cursor-pointer md:hidden"
                  aria-label="Back to chat list"
                >
                  <ChevronLeft size={20} className="text-zinc-700 dark:text-zinc-300" />
                </button>
                
                <div 
                  className="flex items-center gap-3 cursor-pointer group min-w-0"
                  onClick={() => activeChat?.startupId && onViewProfile?.(activeChat.startupId)}
                  title="View Profile"
                >
                  <div className="relative shrink-0">
                    {headerAvatar ? (
                      <img src={headerAvatar} className="w-9 h-9 rounded-full object-cover border border-zinc-200/80 dark:border-zinc-700/80" alt={headerName} />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 dark:text-zinc-400 border border-zinc-200/80 dark:border-zinc-700/80">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                    <div className="absolute -bottom-0.5 -right-0.5 z-10 border-2 border-white dark:border-[#0E0E11] rounded-full bg-white dark:bg-zinc-950">
                      <StatusIndicator lastSeen={headerLastSeen || ''} size="sm" variant="dot" />
                    </div>
                  </div>
                  
                  <div className="flex flex-col min-w-0">
                    {activeChat ? (
                      <>
                        <h2 className="font-semibold text-[14px] text-zinc-950 dark:text-white tracking-[-0.015em] leading-snug truncate group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors">{headerName}</h2>
                        <span className={`text-[11px] font-medium flex items-center gap-1.5 select-none truncate ${
                          isPeerTyping || isPeerOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500 dark:text-zinc-400'
                        }`}>
                          {(isPeerTyping || isPeerOnline) && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                          )}
                          {isPeerTyping ? 'Typing...' : isPeerOnline ? 'Online now' : headerSubtitle}
                        </span>
                      </>
                    ) : (
                      <div className="h-4 w-24 bg-zinc-100 dark:bg-zinc-800 rounded animate-pulse" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button 
                    onClick={handleVideoCall}
                    className="inline-flex items-center gap-1.5 h-9 px-3 hover:bg-zinc-100 dark:hover:bg-zinc-800/90 rounded-lg text-zinc-700 dark:text-zinc-200 transition-colors active:scale-[0.98] border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 cursor-pointer shrink-0 whitespace-nowrap text-xs font-medium"
                    title="Start Google Meet"
                >
                    <Video size={15} className="shrink-0" />
                    <span className="hidden sm:inline">Meet</span>
                </button>
              </div>
            </div>

            {/* Scammer Beware Live Thread Alert / Advisory Bar */}
            {conversationRisk.level !== 'safe' ? (
              <div
                role="alert"
                className={`px-4 py-2.5 sm:px-6 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shrink-0 ${
                  conversationRisk.level === 'high'
                    ? 'bg-red-50/95 dark:bg-red-950/35 border-red-200/90 dark:border-red-900/60 text-red-950 dark:text-red-200'
                    : 'bg-amber-50/95 dark:bg-amber-950/25 border-amber-200/90 dark:border-amber-800/50 text-amber-950 dark:text-amber-200'
                }`}
              >
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <AlertTriangle
                    size={15}
                    className={`shrink-0 mt-0.5 sm:mt-0 ${
                      conversationRisk.level === 'high'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="font-semibold">Scammer Beware: </span>
                    <span className="opacity-90">
                      {conversationRisk.signals[0]?.title || conversationRisk.summary}
                      {conversationRisk.signals.length > 1 ? ` (+${conversationRisk.signals.length - 1} more)` : ''}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => openScammerBeware('guide')}
                    className="px-3 py-1.5 rounded-lg border border-current/25 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Safety guide
                  </button>
                  <button
                    type="button"
                    onClick={() => openScammerBeware('report', flaggedMessageSnippet || conversationRisk.signals[0]?.matchedText)}
                    className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Report &amp; Block
                  </button>
                </div>
              </div>
            ) : !isSafetyNoticeDismissed ? (
              <div className="px-4 py-2 sm:px-6 border-b border-zinc-200/70 dark:border-zinc-800/70 bg-[#FAFAFB] dark:bg-[#131317] flex items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-400 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck size={14} className="text-amber-600 dark:text-[#EAB308] shrink-0" />
                  <p className="truncate">
                    <strong className="font-semibold text-zinc-800 dark:text-zinc-200">Scammer Beware:</strong>{' '}
                    Never pay upfront fees, share OTPs, or send crypto before verified diligence.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openScammerBeware('guide')}
                    className="px-2 py-1 rounded text-xs font-medium text-amber-700 dark:text-[#EAB308] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Safety guide
                  </button>
                  <button
                    type="button"
                    onClick={() => selectedChatId && setDismissedSafetyChatIds((prev) => ({ ...prev, [selectedChatId]: true }))}
                    aria-label="Dismiss Scammer Beware tip"
                    className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer shrink-0"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ) : null}

            {deleteNotice && (
              <div
                role="status"
                className="px-4 py-2 sm:px-6 border-b border-amber-200/80 dark:border-amber-800/50 bg-amber-50/90 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200 text-xs flex items-center justify-between gap-2 shrink-0"
              >
                <span>{deleteNotice}</span>
                <button
                  type="button"
                  onClick={() => setDeleteNotice(null)}
                  aria-label="Dismiss notice"
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {/* Messages Area */}
            <div 
              ref={messagesContainerRef}
              onScroll={() => {
                const el = messagesContainerRef.current;
                if (!el) return;
                isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
              }}
              className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-8 space-y-1 bg-[#FCFCFD] dark:bg-[#0E0E11] overscroll-contain transition-colors"
              style={{ WebkitOverflowScrolling: 'touch', overflowAnchor: 'auto' }}
            >
               {isLoadingMessages ? (
                  <div className="h-full flex flex-col items-center justify-center p-8 text-center select-none">
                      <p className="text-xs text-zinc-400 dark:text-zinc-500">Loading messages...</p>
                  </div>
               ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-500 dark:text-zinc-400 p-8 text-center select-none space-y-1">
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No messages yet</p>
                      <p className="text-xs text-zinc-400 dark:text-zinc-500">Send a quick intro or share your deck to get started.</p>
                  </div>
               ) : (
                  messages.map((msg, idx) => {
                    const isMe = msg.isMe;
                    const isConsecutive = idx > 0 && messages[idx - 1].senderId === msg.senderId;
                    
                    // Parse date headers
                    const currentMsgDate = new Date(msg.timestamp).toLocaleDateString();
                    const prevMsgDate = idx > 0 ? new Date(messages[idx - 1].timestamp).toLocaleDateString() : null;
                    const isNewDay = currentMsgDate !== prevMsgDate;
                    
                    const isConsecutiveSameDay = isConsecutive && !isNewDay;
                    const showAvatar = !isMe && (!isConsecutiveSameDay);

                    const bubbleCorners = isMe 
                      ? (isConsecutiveSameDay ? 'rounded-2xl rounded-tr-md' : 'rounded-2xl rounded-tr-none') 
                      : (isConsecutiveSameDay ? 'rounded-2xl rounded-tl-md' : 'rounded-2xl rounded-tl-none');

                    const canDeleteUnread = Boolean(
                      isMe &&
                      !msg.id.startsWith('temp-') &&
                      !pendingMessageIds.includes(msg.id) &&
                      msg.status !== 'read' &&
                      !msg.readAt
                    );

                    return (
                      <React.Fragment key={msg.id}>
                        {isNewDay && (
                          <div className="flex items-center gap-3 py-4 select-none">
                            <span className="flex-1 h-px bg-zinc-200/70 dark:bg-zinc-800/80" aria-hidden="true" />
                            <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 tabular-nums whitespace-nowrap">
                              {new Date(msg.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                            <span className="flex-1 h-px bg-zinc-200/70 dark:bg-zinc-800/80" aria-hidden="true" />
                          </div>
                        )}

                        <div data-chat-msg className={`group/msg flex w-full ${isMe ? 'justify-end' : 'justify-start'} ${isConsecutiveSameDay ? 'mt-0.5' : 'mt-3'}`}>
                          <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[85%] sm:max-w-[70%]`}>
                            
                            {showAvatar && !isMe && (
                              <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 mb-0.5 ml-9 select-none">
                                  {headerName}
                              </span>
                            )}

                            <div className={`flex items-end gap-2 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                              {/* Left Avatar for Them */}
                              {!isMe && (
                                <div className="w-7 h-7 shrink-0 mb-0.5">
                                  {showAvatar && (
                                    headerAvatar ? (
                                      <img src={headerAvatar} className="w-7 h-7 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 shadow-xs" alt="" />
                                    ) : (
                                      <div className="w-7 h-7 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center text-zinc-400 dark:text-zinc-500 border border-zinc-200 dark:border-zinc-700 shadow-xs">
                                        <User className="w-3.5 h-3.5" />
                                      </div>
                                    )
                                  )}
                                </div>
                              )}

                              {/* Bubble */}
                              <div className={`relative px-3.5 py-2.5 ${bubbleCorners} text-[14px] leading-relaxed break-words group transition-colors select-text ${isMe ? 'bg-[#EAB308] text-zinc-950 font-medium' : 'bg-zinc-100/90 dark:bg-[#17171B] text-zinc-900 dark:text-zinc-100 border border-zinc-200/70 dark:border-zinc-800/80'}`}>
                                {msg.type === 'text' && (
                                  <p className="whitespace-pre-wrap">{msg.text}</p>
                                )}

                              {/* Audio Content */}
                              {msg.type === 'audio' && (
                                  <div className="flex items-center gap-3 min-w-[150px]">
                                      <div className={`w-9 h-9 rounded-full flex items-center justify-center ${isMe ? 'bg-zinc-950/10 text-zinc-950' : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}`}>
                                          <MessageCircle size={17} />
                                      </div>
                                      <div className="flex flex-col">
                                          <span className="text-xs font-semibold">Audio</span>
                                          <span className={`text-[11px] font-mono tabular-nums ${isMe ? 'text-zinc-900/70' : 'text-zinc-500 dark:text-zinc-400'}`}>{msg.duration ? `${msg.duration}s` : '0s'}</span>
                                      </div>
                                  </div>
                              )}

                              {/* Document Content */}
                              {msg.type === 'document' && (() => {
                                const details = getFileDetails(msg.text, msg.fileName);
                                
                                let FileIcon = FileText;
                                if (details.iconName === 'image') FileIcon = FileImage;
                                else if (details.iconName === 'spreadsheet') FileIcon = FileSpreadsheet;
                                else if (details.iconName === 'video') FileIcon = FileVideo;
                                else if (details.iconName === 'audio') FileIcon = FileAudio;
                                else if (details.iconName === 'archive') FileIcon = FileArchive;
                                else if (details.iconName === 'generic') FileIcon = File;

                                const iconContainerBg = isMe 
                                  ? 'bg-zinc-950/10 text-zinc-950' 
                                  : (details.iconName === 'image' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                                     details.iconName === 'spreadsheet' ? 'bg-teal-500/10 text-teal-600 dark:text-teal-400' :
                                     details.iconName === 'pdf' ? 'bg-red-500/10 text-red-600 dark:text-red-400' :
                                     'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300');

                                const safeDocHref = safeMediaUrl(msg.text);
                                return (
                                  <a 
                                    href={safeDocHref || '#'} 
                                    download={safeDocHref ? details.name : undefined} 
                                    target={safeDocHref ? '_blank' : undefined} 
                                    rel="noopener noreferrer"
                                    className={`flex items-center gap-3 pr-1.5 cursor-pointer no-underline focus:outline-none rounded-xl p-1 -m-1 transition-colors ${isMe ? 'hover:bg-zinc-950/5' : 'hover:bg-zinc-200/40 dark:hover:bg-zinc-800/70'}`}
                                    onClick={(e) => {
                                      if (!safeDocHref) {
                                        e.preventDefault();
                                      }
                                    }}
                                  >
                                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${iconContainerBg}`}>
                                      <FileIcon size={18} />
                                    </div>
                                    <div className="flex flex-col overflow-hidden flex-1 text-left min-w-0 pr-1">
                                      <span className={`font-semibold text-[13px] truncate max-w-[200px] block ${isMe ? 'text-zinc-950' : 'text-zinc-900 dark:text-zinc-100'}`}>{details.name}</span>
                                      <div className={`flex items-center gap-1.5 mt-0.5 text-[11px] font-mono tabular-nums ${isMe ? 'text-zinc-900/70' : 'text-zinc-500 dark:text-zinc-400'}`}>
                                        <span className="uppercase">{details.typeLabel}</span>
                                        <span aria-hidden="true">·</span>
                                        <span className="truncate">{msg.fileSize || 'Unknown size'}</span>
                                      </div>
                                    </div>
                                    <div className={`p-1.5 rounded-lg shrink-0 ${isMe ? 'text-zinc-900/80' : 'text-zinc-400'}`}>
                                      <Download size={15} />
                                    </div>
                                  </a>
                                );
                              })()}
                              
                                <div className={`flex items-center justify-end gap-1 mt-1 select-none font-mono tabular-nums ${isMe ? 'text-zinc-900/65' : 'text-zinc-400 dark:text-zinc-500'}`}>
                                  <span className="text-[10px] leading-none">{formatTime(msg.timestamp)}</span>
                                  {isMe && readReceiptsEnabled && (
                                    <div
                                      className="flex items-center leading-none"
                                      title={
                                        msg.status === 'read'
                                          ? `Read${msg.readAt ? ` at ${formatTime(msg.readAt)}` : ''}`
                                          : msg.status === 'delivered'
                                            ? `Delivered${msg.deliveredAt ? ` at ${formatTime(msg.deliveredAt)}` : ''}`
                                            : 'Sent'
                                      }
                                    >
                                      {msg.id.startsWith('temp-') ? (
                                        <Clock size={11} className="text-zinc-900/50" />
                                      ) : msg.status === 'read' ? (
                                        <CheckCheck size={13} className="text-zinc-950" />
                                      ) : msg.status === 'delivered' ? (
                                        <CheckCheck size={12} className="text-zinc-900/60" />
                                      ) : (
                                        <Check size={12} className="text-zinc-900/55" />
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {canDeleteUnread && (
                                confirmDeleteId === msg.id ? (
                                  <div className="flex items-center gap-1 mb-0.5 shrink-0 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg px-1.5 py-1 shadow-xs">
                                    <button
                                      type="button"
                                      disabled={deletingMessageId === msg.id}
                                      onClick={() => handleDeleteUnreadMessage(msg)}
                                      className="px-2 py-0.5 rounded text-[11px] font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-60 transition-colors cursor-pointer flex items-center gap-1"
                                      aria-label="Confirm delete unread message"
                                    >
                                      {deletingMessageId === msg.id ? <Loader2 size={11} className="animate-spin" /> : null}
                                      <span>{deletingMessageId === msg.id ? 'Deleting' : 'Delete'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingMessageId === msg.id}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="p-1 rounded text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
                                      aria-label="Cancel delete"
                                      title="Cancel"
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(msg.id)}
                                    aria-label="Delete unread message"
                                    title="Delete unread message"
                                    className="mb-1 p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:text-zinc-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all cursor-pointer shrink-0 opacity-70 md:opacity-0 md:group-hover/msg:opacity-100 focus-visible:opacity-100"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )
                              )}
                            </div>
                            {isMe && readReceiptsEnabled && idx === messages.length - 1 && !msg.id.startsWith('temp-') && (
                              <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500 mt-1 mr-1 select-none flex items-center gap-1">
                                {msg.status === 'read' ? (
                                  <>
                                    <CheckCheck size={12} className="text-sky-500" />
                                    <span className="text-zinc-500 dark:text-zinc-300 font-semibold">
                                      Read{msg.readAt ? ` · ${formatTime(msg.readAt)}` : ''}
                                    </span>
                                  </>
                                ) : msg.status === 'delivered' ? (
                                  <>
                                    <CheckCheck size={12} className="text-zinc-400 dark:text-zinc-500" />
                                    <span>Delivered</span>
                                  </>
                                ) : (
                                  <>
                                    <Check size={12} className="text-zinc-400 dark:text-zinc-500" />
                                    <span>Sent</span>
                                  </>
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
               )}
               {isPeerTyping && (
                 <div className="flex justify-start mt-2">
                   <div className="ml-9 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 rounded-2xl rounded-tl-none flex items-center gap-1.5 shadow-xs">
                     <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                     <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                     <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                   </div>
                 </div>
               )}
               <div className="h-3 w-full shrink-0" />
               <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div 
              className="px-3 pt-2.5 sm:px-6 sm:py-3.5 bg-white dark:bg-[#0E0E11] border-t border-zinc-200/70 dark:border-zinc-800/80 shrink-0 w-full z-40 relative transition-colors"
              style={{
                paddingBottom: isKeyboardOpen
                  ? '10px'
                  : 'calc(12px + env(safe-area-inset-bottom, 0px))',
              }}
            >
              <div className="max-w-4xl mx-auto flex items-center gap-2">
                <button 
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-10 h-10 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white flex items-center justify-center transition-colors shrink-0 active:scale-[0.97] cursor-pointer touch-manipulation"
                  title="Attach file"
                  aria-label="Attach file"
                >
                  <Paperclip size={17} />
                </button>
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />

                <div className="flex-1 min-w-0 bg-zinc-50/80 dark:bg-[#141418] border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3.5 py-1.5 md:py-2 flex items-center gap-2 focus-within:bg-white dark:focus-within:bg-[#141418] focus-within:border-zinc-400 dark:focus-within:border-[#EAB308]/60 transition-colors">
                  <input 
                    ref={composerInputRef}
                    type="text" 
                    value={input}
                    enterKeyHint="send"
                    autoComplete="off"
                    autoCapitalize="sentences"
                    onChange={(e) => handleInputChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    onFocus={() => {
                      if (isNearBottomRef.current) {
                        scrollToBottom({ smooth: false, force: true });
                      }
                    }}
                    placeholder="Write a message..."
                    className="flex-1 min-w-0 bg-transparent text-[16px] md:text-[14.5px] leading-snug text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none py-1 touch-manipulation"
                  />
                  {isSending && (
                    <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-zinc-200 dark:border-zinc-700 border-t-zinc-500 dark:border-t-[#EAB308] shrink-0" />
                  )}
                </div>

                <button 
                  type="button"
                  onMouseDown={(e) => {
                    if (input.trim()) e.preventDefault();
                  }}
                  onClick={() => {
                    handleSendMessage();
                    composerInputRef.current?.focus({ preventScroll: true });
                  }}
                  disabled={!input.trim()}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 active:scale-[0.97] cursor-pointer touch-manipulation
                    ${input.trim() 
                      ? 'bg-[#EAB308] text-zinc-950 hover:bg-amber-400' 
                      : 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-400 dark:text-zinc-600 cursor-not-allowed'}`}
                  aria-label="Send message"
                >
                  <SendHorizontal size={17} strokeWidth={2.2} className={input.trim() ? "translate-x-[0.5px]" : ""} />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Empty State (Desktop) */
          <div className="hidden md:flex flex-1 items-center justify-center flex-col text-center p-8 bg-[#FCFCFD] dark:bg-[#0E0E11] transition-colors">
             <div className="w-14 h-14 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center mb-5 text-zinc-900 dark:text-[#EAB308]">
                <MessageCircle size={24} strokeWidth={1.75} />
             </div>
             <h2 className="text-lg font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white mb-1.5">Your Conversations</h2>
             <p className="text-zinc-500 dark:text-zinc-400 max-w-xs leading-relaxed text-[13px]">
               Select a thread on the left to review messages, start a Google Meet, or exchange pitch files.
             </p>
          </div>
        )}
      </div>

      {/* Notification Toast */}
      {notification && (
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            onDragEnd={(_, info) => {
                if (info.offset.y < -50) {
                    setNotification(null);
                }
            }}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#111114]/95 backdrop-blur-md text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-3 max-w-[90%] sm:max-w-sm border border-zinc-800/90 cursor-grab active:cursor-grabbing"
        >
           <div className="w-8 h-8 rounded-lg bg-[#EAB308]/15 flex items-center justify-center shrink-0">
             <MessageCircle size={15} className="text-[#EAB308]" />
           </div>
           <div className="flex flex-col min-w-0">
             <span className="text-xs font-semibold text-white truncate">{notification.name}</span>
             <span className="text-xs text-zinc-300 truncate">{notification.message}</span>
           </div>
        </motion.div>
      )}

      <ScammerBewareModal
        isOpen={scamModalOpen}
        onClose={() => setScamModalOpen(false)}
        initialTab={scamModalTab}
        initialTarget={scamModalTarget}
        defaultRole={role === UserRole.INVESTOR ? 'investor' : 'founder'}
        currentUserId={currentUserId}
        onUserBlocked={(blockedId) => {
          setBlockedUserIds((prev) => (prev.includes(blockedId) ? prev : [...prev, blockedId]));
          if (activeChat?.startupId === blockedId) {
            setSelectedChatId(null);
          }
          setScamModalOpen(false);
        }}
        onUserUnblocked={(unblockedId) => {
          setBlockedUserIds((prev) => prev.filter((id) => id !== unblockedId));
        }}
      />
    </div>

  );
});

export default ChatInterface;
