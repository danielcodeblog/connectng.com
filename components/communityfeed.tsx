import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { StorageService } from '../services/storageService';
import { CommunityPost, UserRole } from '../types';
import { safeMediaUrl } from '../lib/urlSafety';
import { 
  Heart, MessageCircle, Send, Bookmark, MoreHorizontal, 
  PlusSquare, Play, Volume2, VolumeX, Loader2, 
  UserPlus, UserCheck, Trash2, ChevronLeft, ChevronRight, X,
  Image as ImageIcon, Plus, Check, RotateCcw,
  Settings, BarChart2, Smile, Share2, Repeat2,
  Shield, Globe, Target, Quote, Hash,
  HeartHandshake, Radio, Users,
  ArrowRight, ShieldCheck, Zap, Compass, Filter, Building2, Briefcase,
  Pencil, Camera, Palette, Maximize2, ExternalLink, ZoomIn
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { glideIndicator, runPanelSwap, runScrollBatch } from '../lib/gsapMotion';
import { VentureConnections } from './VentureConnections';
import { CreatePostModal } from './CreatePostModal';
import { CommunityCharterModal } from './community/CommunityCharterModal';
import { CommunityExchange } from './community/CommunityExchange';
import { CommunityTownHall } from './community/CommunityTownHall';
import { CommunityMilestones } from './community/CommunityMilestones';
import { CommunitySpotlight } from './community/CommunitySpotlight';
import { CustomizeBannerModal, BannerConfig } from './community/CustomizeBannerModal';
import { ThemePickerModal } from './community/ThemePickerModal';
import { ProCommunityGate } from './ProCommunityGate';
import { 
  COMMUNITY_THEMES, 
  getStoredCommunityTheme, 
  saveCommunityTheme, 
  CommunityThemeConfig, 
  CommunityThemeId 
} from './community/communityTheme';

import pavilionHeroImg from '../src/assets/images/community_pavilion_hero_1791197922330.jpg';

interface CommunityFeedProps {
  userProfile: any;
  onMessage?: (authorId: string) => void;
  onViewProfile?: (userId: string) => void;
  refreshTrigger?: number;
  onAddPost?: () => void;
  onQuotePost?: (post: CommunityPost) => void;
  initialTab?: 'for-you' | 'following' | 'bookmarks' | 'profile';
  onModalStateChange?: (isOpen: boolean) => void;
  onUpgradeToPro?: () => void;
  onStartFreeTrial?: () => void;
  hasUsedTrial?: boolean;
  isProcessing?: boolean;
}

type CommunityMode = 'dispatches' | 'exchange' | 'townhall' | 'milestones';

let communityPostsCache: { userKey: string; posts: CommunityPost[]; hasMore: boolean } | null = null;
let communityTopicsCache: string[] | null = null;

const CommunityFeed: React.FC<CommunityFeedProps> = ({ 
  userProfile, 
  onMessage, 
  onViewProfile,
  refreshTrigger = 0,
  onAddPost,
  onQuotePost,
  initialTab = 'for-you',
  onModalStateChange,
  onUpgradeToPro,
  onStartFreeTrial,
  hasUsedTrial = false,
  isProcessing = false,
}) => {
  const isProMember = userProfile?.plan === 'pro' || String(userProfile?.role || '').toUpperCase() === 'ADMIN';
  const [communityMode, setCommunityMode] = useState<CommunityMode>('dispatches');
  const [feedSubTab, setFeedSubTab] = useState<'for-you' | 'following' | 'bookmarks'>('for-you');
  const [isExchangeModalOpen, setIsExchangeModalOpen] = useState(false);
  const [isMilestoneModalOpen, setIsMilestoneModalOpen] = useState(false);

  const modeIndicatorRef = useRef<HTMLSpanElement>(null);
  const modeBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const modeMountedRef = useRef(false);

  const subTabIndicatorRef = useRef<HTMLSpanElement>(null);
  const subTabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const subTabMountedRef = useRef(false);

  const feedListRef = useRef<HTMLDivElement>(null);
  const modeContentRef = useRef<HTMLDivElement>(null);

  // User Customizable Banner State
  const DEFAULT_BANNER: BannerConfig = {
    imageUrl: pavilionHeroImg,
    tag: 'ConnectUp Ecosystem',
    title: 'Where Visionaries Exchange Conviction',
    subtitle: 'Share unvarnished war stories, trade customer intros, and build authentic founder & investor relationships with zero gatekeeping.',
  };

  const [bannerConfig, setBannerConfig] = useState<BannerConfig>(() => {
    try {
      const saved = localStorage.getItem('connectup_custom_community_banner');
      if (saved) {
        return { ...DEFAULT_BANNER, ...JSON.parse(saved) };
      }
    } catch {}
    return DEFAULT_BANNER;
  });

  const [isCustomizeBannerOpen, setIsCustomizeBannerOpen] = useState(false);

  // Community Theme State (Defaults to Stealth Slate - strictly non-purple)
  const [currentTheme, setCurrentTheme] = useState<CommunityThemeConfig>(() => getStoredCommunityTheme());
  const [isThemePickerOpen, setIsThemePickerOpen] = useState(false);

  const handleSelectTheme = (themeId: CommunityThemeId) => {
    const newTheme = COMMUNITY_THEMES[themeId] || COMMUNITY_THEMES.slate;
    setCurrentTheme(newTheme);
    saveCommunityTheme(themeId);
  };

  const handleSaveBanner = (newConfig: BannerConfig) => {
    setBannerConfig(newConfig);
    try {
      localStorage.setItem('connectup_custom_community_banner', JSON.stringify(newConfig));
    } catch {}
  };

  const handleResetBanner = () => {
    setBannerConfig(DEFAULT_BANNER);
    try {
      localStorage.removeItem('connectup_custom_community_banner');
    } catch {}
  };

  // Pledge state
  const [isCharterOpen, setIsCharterOpen] = useState(false);
  const [isPledged, setIsPledged] = useState<boolean>(() => {
    try {
      return localStorage.getItem('connectup_community_pledge_signed') === 'true';
    } catch {
      return false;
    }
  });

  const userCacheKey = (userProfile?.id || userProfile?.email || '').toString().trim().toLowerCase() || '__default__';
  const hasCachedPosts = Boolean(
    userCacheKey !== '__default__' &&
    communityPostsCache &&
    communityPostsCache.userKey === userCacheKey
  );
  const [posts, setPosts] = useState<CommunityPost[]>(() =>
    hasCachedPosts && communityPostsCache ? communityPostsCache.posts : []
  );
  const [loading, setLoading] = useState(() => !hasCachedPosts);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Pull to refresh
  const [pullDistance, setPullDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const startTouchY = useRef(0);
  const PULL_THRESHOLD = 80;

  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [postToDelete, setPostToDelete] = useState<string | null>(null);
  const [commentToDelete, setCommentToDelete] = useState<{commentId: string, postId: string} | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [isSubmittingComment, setIsSubmittingComment] = useState<Record<string, boolean>>({});
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [postMenuOpen, setPostMenuOpen] = useState<string | null>(null);

  // Quick Composer
  const [quickPostContent, setQuickPostContent] = useState('');
  const [quickSelectedImage, setQuickSelectedImage] = useState<File | null>(null);
  const [quickImagePreview, setQuickImagePreview] = useState<string | null>(null);
  const [isQuickPosting, setIsQuickPosting] = useState(false);
  const quickFileInputRef = useRef<HTMLInputElement>(null);

  // Reports
  const [reportPost, setReportPost] = useState<any | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Optimistic tracking
  const [reposts, setReposts] = useState<Record<string, number>>({});
  const [reposted, setReposted] = useState<Record<string, boolean>>({});
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});

  // Topics
  const [topics, setTopics] = useState<string[]>(() => communityTopicsCache || []);
  const [showAddTopicModal, setShowAddTopicModal] = useState(false);
  const [newTopicInput, setNewTopicInput] = useState('');
  const [activeTopicModal, setActiveTopicModal] = useState<string | null>(null);
  const [showPavilionHero, setShowPavilionHero] = useState<boolean>(() => {
    try {
      return localStorage.getItem('connectup_hide_pavilion_hero') !== 'true';
    } catch {
      return true;
    }
  });

  // Wide Image Lightbox Modal State
  const [viewingImage, setViewingImage] = useState<{
    url: string;
    caption?: string;
    author?: string;
  } | null>(null);

  // Keyboard listener for Escape key to close image modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewingImage(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Check if any popup or modal is open to hide mobile navigation temporarily
  const isAnyModalOpen = Boolean(
    isCustomizeBannerOpen ||
    isThemePickerOpen ||
    isCharterOpen ||
    viewingImage ||
    reportPost ||
    postToDelete ||
    commentToDelete ||
    showAddTopicModal ||
    activeTopicModal ||
    isExchangeModalOpen ||
    isMilestoneModalOpen
  );

  useEffect(() => {
    onModalStateChange?.(isAnyModalOpen);
  }, [isAnyModalOpen, onModalStateChange]);

  useEffect(() => {
    return () => {
      onModalStateChange?.(false);
    };
  }, [onModalStateChange]);

  // Load user & topics
  useEffect(() => {
    if (!isProMember) return;
    StorageService.getCurrentUserId().then(id => setCurrentUserId(id));
    StorageService.getCommunityTopics().then(dbTopics => {
      communityTopicsCache = dbTopics;
      setTopics(dbTopics);
    });
  }, [isProMember]);

  // Handle initial tab
  useEffect(() => {
    if (initialTab === 'bookmarks') {
      setCommunityMode('dispatches');
      setFeedSubTab('bookmarks');
    }
  }, [initialTab]);

  const loadPosts = useCallback(async (pageNum: number = 0, isRefresh: boolean = false) => {
    if (!isProMember) {
      setLoading(false);
      setIsRefreshing(false);
      setLoadingMore(false);
      return;
    }
    const cacheHit =
      pageNum === 0 &&
      !isRefresh &&
      Boolean(communityPostsCache && communityPostsCache.userKey === userCacheKey && communityPostsCache.posts.length > 0);
    if (isRefresh) {
      setIsRefreshing(true);
    } else if (pageNum === 0) {
      if (!cacheHit) setLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const fetched = await StorageService.getCommunityPosts(pageNum, 15);
      const nextHasMore = fetched.length === 15;
      if (pageNum === 0) {
        setPosts(fetched);
        communityPostsCache = { userKey: userCacheKey, posts: fetched, hasMore: nextHasMore };
      } else {
        setPosts(prev => {
          const seen = new Set(prev.map(p => p.id));
          const merged = [...prev, ...fetched.filter(p => !seen.has(p.id))];
          communityPostsCache = { userKey: userCacheKey, posts: merged, hasMore: nextHasMore };
          return merged;
        });
      }
      setHasMore(nextHasMore);
    } catch (err) {
      console.error('Error loading community posts:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
      setLoadingMore(false);
    }
  }, [isProMember, userCacheKey]);

  // Keep in-memory cache synced with optimistic mutations (likes, comments, follows, new posts, deletes)
  useEffect(() => {
    if (posts.length > 0 && isProMember) {
      communityPostsCache = {
        userKey: userCacheKey,
        posts,
        hasMore,
      };
    }
  }, [posts, hasMore, userCacheKey, isProMember]);

  useEffect(() => {
    if (!isProMember) return;
    setPage(0);
    loadPosts(0);
  }, [isProMember, refreshTrigger, loadPosts]);

  const handleRefresh = useCallback(() => {
    setPage(0);
    loadPosts(0, true);
  }, [loadPosts]);

  // Touch handlers for pull to refresh
  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY === 0) {
      startTouchY.current = e.touches[0].clientY;
      setIsPulling(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isPulling) return;
    const currentY = e.touches[0].clientY;
    const diff = currentY - startTouchY.current;
    if (diff > 0) {
      setPullDistance(Math.min(diff * 0.4, 120));
    }
  };

  const handleTouchEnd = () => {
    if (!isPulling) return;
    setIsPulling(false);
    if (pullDistance >= PULL_THRESHOLD) {
      handleRefresh();
    }
    setPullDistance(0);
  };

  // Add / Remove topics
  const handleAddTopic = async (topicName: string) => {
    const clean = topicName.trim().replace(/^#/, '');
    if (!clean) return;
    const updated = await StorageService.addCommunityTopic(clean);
    setTopics(updated);
    setSelectedTag(clean);
    setShowAddTopicModal(false);
    setNewTopicInput('');
  };

  const handleRemoveTopic = async (e: React.MouseEvent, topicToRemove: string) => {
    e.stopPropagation();
    const updated = await StorageService.deleteCommunityTopic(topicToRemove);
    setTopics(updated);
    if (selectedTag?.toLowerCase() === topicToRemove.toLowerCase()) {
      setSelectedTag(null);
    }
  };

  // Like / Applaud
  const handleLike = async (postId: string, currentLiked: boolean, currentCount: number) => {
    const nextLiked = !currentLiked;
    const nextCount = nextLiked ? currentCount + 1 : Math.max(0, currentCount - 1);

    // Optimistic UI
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        return { ...p, isLiked: nextLiked, likes: nextCount };
      }
      return p;
    }));

    try {
      await StorageService.likePost(postId, nextLiked);
    } catch (err) {
      // Revert if error
      setPosts(prev => prev.map(p => {
        if (p.id === postId) {
          return { ...p, isLiked: currentLiked, likes: currentCount };
        }
        return p;
      }));
    }
  };

  // Follow author
  const handleFollow = async (authorId: string, currentFollowing: boolean = false) => {
    const nextState = !currentFollowing;
    setPosts(prev => prev.map(p => {
      if (p.authorId === authorId) {
        return { ...p, isFollowingAuthor: nextState };
      }
      return p;
    }));

    try {
      if (nextState) {
        await StorageService.followUser(authorId);
      } else {
        await StorageService.unfollowUser(authorId);
      }
    } catch (err) {
      setPosts(prev => prev.map(p => {
        if (p.authorId === authorId) {
          return { ...p, isFollowingAuthor: currentFollowing };
        }
        return p;
      }));
    }
  };

  // Bookmark
  const handleBookmark = (postId: string) => {
    setBookmarked(prev => {
      const next = !prev[postId];
      return { ...prev, [postId]: next };
    });
  };

  // Repost
  const handleRepost = (post: CommunityPost) => {
    setReposted(prev => ({ ...prev, [post.id]: !prev[post.id] }));
    setReposts(prev => ({
      ...prev,
      [post.id]: (prev[post.id] || post.reposts || 0) + (reposted[post.id] ? -1 : 1)
    }));
  };

  // Delete Post
  const handleDeletePost = async () => {
    if (!postToDelete) return;
    setIsDeleting(true);
    try {
      const success = await StorageService.deleteCommunityPost(postToDelete);
      if (success) {
        setPosts(prev => prev.filter(p => p.id !== postToDelete));
      }
    } catch (err) {
      console.error('Error deleting post:', err);
    } finally {
      setIsDeleting(false);
      setPostToDelete(null);
    }
  };

  // Comments
  const toggleComments = (postId: string) => {
    setExpandedComments(prev => ({ ...prev, [postId]: !prev[postId] }));
  };

  const handleCommentSubmit = async (postId: string) => {
    const content = commentInputs[postId];
    if (!content || !content.trim()) return;

    setIsSubmittingComment(prev => ({ ...prev, [postId]: true }));
    try {
      const result = await StorageService.addCommentToPost(postId, content, userProfile);
      if (result.success && result.comment) {
        setPosts(prev => prev.map(p => {
          if (p.id === postId) {
            return {
              ...p,
              comments: p.comments + 1,
              commentsList: [result.comment!, ...(p.commentsList || [])]
            };
          }
          return p;
        }));
        setCommentInputs(prev => ({ ...prev, [postId]: '' }));
      }
    } catch (err) {
      console.error('Error submitting comment:', err);
    } finally {
      setIsSubmittingComment(prev => ({ ...prev, [postId]: false }));
    }
  };

  const handleDeleteComment = async () => {
    if (!commentToDelete) return;
    setIsDeleting(true);
    try {
      const { commentId, postId } = commentToDelete;
      const success = await StorageService.deleteCommunityComment(commentId);
      if (success) {
        setPosts(prev => prev.map(p => {
          if (p.id === postId) {
            return {
              ...p,
              comments: Math.max(0, p.comments - 1),
              commentsList: (p.commentsList || []).filter(c => c.id !== commentId)
            };
          }
          return p;
        }));
      }
    } catch (err) {
      console.error('Error deleting comment:', err);
    } finally {
      setIsDeleting(false);
      setCommentToDelete(null);
    }
  };

  // Quick Post Creation
  const handleQuickImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setQuickSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setQuickImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateQuickPost = async () => {
    if (!quickPostContent.trim() && !quickSelectedImage) return;
    setIsQuickPosting(true);
    try {
      const extractedTags = Array.from(quickPostContent.matchAll(/#([\w-]+)/g)).map(m => m[1]);
      if (selectedTag && !extractedTags.includes(selectedTag)) {
        extractedTags.push(selectedTag);
      }

      const { success, post } = await StorageService.createCommunityPost(
        quickPostContent,
        extractedTags,
        {
          name: userProfile?.name || 'Fellow',
          title: userProfile?.title || 'Ecosystem Member',
          avatarUrl: userProfile?.avatarUrl,
        },
        quickSelectedImage || undefined
      );

      if (success && post) {
        setPosts(prev => [post, ...prev]);
        setQuickPostContent('');
        setQuickSelectedImage(null);
        setQuickImagePreview(null);
      }
    } catch (err) {
      console.error('Error creating quick post:', err);
    } finally {
      setIsQuickPosting(false);
    }
  };

  // Filtered Posts
  const filteredPosts = useMemo(() => {
    return posts.filter(p => {
      if (feedSubTab === 'following' && !p.isFollowingAuthor) return false;
      if (feedSubTab === 'bookmarks' && !bookmarked[p.id] && !p.isBookmarked) return false;

      if (selectedTag) {
        const tagLower = selectedTag.toLowerCase();
        const hasTagInArray = p.tags?.some(t => t.toLowerCase() === tagLower);
        const hasTagInContent = p.content?.toLowerCase().includes(`#${tagLower}`);
        return hasTagInArray || hasTagInContent;
      }
      return true;
    });
  }, [posts, feedSubTab, selectedTag, bookmarked]);

  useEffect(() => {
    const btn = modeBtnRefs.current[communityMode];
    glideIndicator(modeIndicatorRef.current, btn, 'x', !modeMountedRef.current);
    modeMountedRef.current = true;
    if (modeContentRef.current) {
      const ctx = gsap.context(() => {
        runPanelSwap(modeContentRef.current, { y: 8, duration: 0.25 });
      }, modeContentRef);
      return () => ctx.revert();
    }
  }, [communityMode]);

  useEffect(() => {
    if (communityMode !== 'dispatches') return;
    const btn = subTabBtnRefs.current[feedSubTab];
    glideIndicator(subTabIndicatorRef.current, btn, 'x', !subTabMountedRef.current);
    subTabMountedRef.current = true;
  }, [feedSubTab, communityMode]);

  useEffect(() => {
    if (communityMode !== 'dispatches' || loading || filteredPosts.length === 0) return;
    const listEl = feedListRef.current;
    if (!listEl) return;
    let triggers: ScrollTrigger[] = [];
    const ctx = gsap.context(() => {
      triggers = runScrollBatch(listEl, '[data-community-post]');
    }, listEl);
    return () => {
      triggers.forEach((t) => t.kill());
      ctx.revert();
    };
  }, [communityMode, feedSubTab, selectedTag, loading, filteredPosts.length]);

  if (!isProMember) {
    return (
      <ProCommunityGate
        onUpgradeToPro={onUpgradeToPro}
        onStartFreeTrial={onStartFreeTrial}
        hasUsedTrial={hasUsedTrial}
        isProcessing={isProcessing}
      />
    );
  }

  return (
    <div className="flex justify-center items-start w-full max-w-full min-h-screen gap-x-6 lg:gap-x-8 bg-[#F7F7F8] dark:bg-[#09090B] font-sans text-zinc-950 dark:text-zinc-100 selection:bg-zinc-900 selection:text-white dark:selection:bg-zinc-100 dark:selection:text-zinc-900 px-0 sm:px-4 relative transition-colors duration-300">

      {/* ========================================================
          LEFT SIDEBAR: Curated Topics & Fellowship Directory
         ======================================================== */}
      <div className="hidden lg:flex flex-col w-[264px] xl:w-[280px] shrink-0 sticky top-5 self-start h-fit max-h-[calc(100vh-40px)] overflow-y-auto no-scrollbar order-1 space-y-4 z-30">
        
        {/* Collective Identity */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3 transition-colors duration-300">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-[0.06em] font-medium text-zinc-500 dark:text-zinc-400">
              The Collective
            </span>
            {isPledged && (
              <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Pledged</span>
              </span>
            )}
          </div>
          <h3 className="font-semibold text-[16px] tracking-[-0.02em] text-zinc-950 dark:text-white leading-snug">
            ConnectUp Fellowship
          </h3>
          <p className="text-[12.5px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            A high-conviction alliance of 4,280+ founders, angels, and operators building together.
          </p>

          <button
            onClick={() => setIsCharterOpen(true)}
            className="w-full py-2 px-3 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/80 dark:hover:bg-zinc-700/80 text-zinc-900 dark:text-zinc-100 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#EAB308]" />
            <span>{isPledged ? 'Review Covenant' : 'Sign Founder Covenant'}</span>
          </button>
        </div>

        {/* Discussion Topics — clean vertical list */}
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 space-y-2.5 transition-colors duration-300">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-zinc-400" />
              <h4 className="font-semibold text-xs uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400">Topics</h4>
            </div>
            <button
              onClick={() => setShowAddTopicModal(true)}
              className="p-1 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title="Add a discussion topic"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-0.5">
            <button
              onClick={() => setSelectedTag(null)}
              className={`w-full px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer flex items-center justify-between ${
                !selectedTag
                  ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 font-medium'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              <span>All Topics</span>
              <span className="text-[11px] font-mono tabular-nums opacity-60">{posts.length}</span>
            </button>

            {topics.map(topic => {
              const isSelected = selectedTag?.toLowerCase() === topic.toLowerCase();
              return (
                <div
                  key={topic}
                  onClick={() => setSelectedTag(isSelected ? null : topic)}
                  className={`group w-full px-2.5 py-1.5 rounded-lg text-[13px] transition-colors flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-[#EAB308]/15 text-zinc-950 dark:text-amber-300 font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  <span className="truncate">
                    <span className={isSelected ? 'text-amber-600 dark:text-amber-400 mr-1' : 'text-zinc-400 mr-1'}>#</span>
                    {topic}
                  </span>
                  <button
                    onClick={(e) => handleRemoveTopic(e, topic)}
                    className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-red-500 transition-opacity p-0.5 cursor-pointer"
                    title={`Remove #${topic}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* ========================================================
          MAIN LANE: Top Bar Contract + Pavilion + Dynamic Feed
         ======================================================== */}
      <div 
        className="w-full max-w-[700px] xl:max-w-[740px] flex flex-col bg-white dark:bg-[#111114] min-h-screen relative border-x border-zinc-200/80 dark:border-zinc-800/80 order-2 z-10 transition-colors duration-300"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Sticky Top Bar */}
        <div className="sticky top-0 z-40 bg-white/95 dark:bg-[#111114]/95 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0 w-full transition-colors duration-300">
          
          <div className="px-5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="text-[19px] font-bold tracking-[-0.025em] text-zinc-950 dark:text-white select-none">
                Community
              </h1>
            </div>
          </div>

          {/* GSAP Gliding Mode & Sub-tab Bar */}
          <div className="px-5 py-2 border-t border-zinc-200/60 dark:border-zinc-800/60 flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
            <div className="relative inline-flex items-center p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 shrink-0">
              <span
                ref={modeIndicatorRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-md bg-white dark:bg-zinc-800 shadow-xs opacity-0"
              />
              {([
                { id: 'dispatches', label: 'Posts', icon: Compass },
                { id: 'townhall', label: 'Town Hall Boards', icon: Radio },
              ] as const).map((item) => {
                const Icon = item.icon;
                const isActive = communityMode === item.id;
                return (
                  <button
                    key={item.id}
                    ref={(el) => { modeBtnRefs.current[item.id] = el; }}
                    onClick={() => setCommunityMode(item.id)}
                    className={`relative z-10 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                      isActive ? 'text-zinc-950 dark:text-white' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {communityMode === 'dispatches' && (
              <div className="relative inline-flex items-center gap-1 shrink-0 pb-0.5">
                <span
                  ref={subTabIndicatorRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-[#EAB308] opacity-0"
                />
                {([
                  { id: 'for-you', label: 'All' },
                  { id: 'following', label: 'Following' },
                  { id: 'bookmarks', label: 'Saved' },
                ] as const).map((sub) => {
                  const isActive = feedSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      ref={(el) => { subTabBtnRefs.current[sub.id] = el; }}
                      onClick={() => setFeedSubTab(sub.id)}
                      className={`px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'text-zinc-950 dark:text-white'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Main Pavilion Body Content */}
        <div 
          className="flex flex-col w-full h-full pb-32"
          style={{ 
            transform: isPulling ? `translateY(${pullDistance}px)` : (isRefreshing ? `translateY(${PULL_THRESHOLD}px)` : 'none'), 
            transition: isPulling ? 'none' : 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)'
          }}
        >
          {/* Pull to refresh spinner */}
          <div className="absolute top-0 left-0 w-full h-[80px] -translate-y-full flex items-center justify-center pointer-events-none">
            {isRefreshing ? (
              <RotateCcw className="w-5 h-5 text-amber-500 animate-spin" />
            ) : (
              <div 
                className="w-8 h-8 rounded-full bg-zinc-50 border border-zinc-200 flex items-center justify-center shadow-sm text-zinc-400"
                style={{ transform: `rotate(${Math.min(pullDistance * 3, 180)}deg)` }}
              >
                <RotateCcw className="w-4 h-4" />
              </div>
            )}
          </div>

          {/* DYNAMIC MODE RENDERING */}
          <div ref={modeContentRef}>
          <AnimatePresence mode="wait">
            {communityMode === 'exchange' && (
              <motion.div
                key="exchange"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="p-4 sm:p-6"
              >
                <CommunityExchange 
                  userProfile={userProfile}
                  theme={currentTheme}
                  onMessage={onMessage}
                  onViewProfile={onViewProfile}
                  onModalStateChange={setIsExchangeModalOpen}
                />
              </motion.div>
            )}

            {communityMode === 'townhall' && (
              <motion.div
                key="townhall"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="p-4 sm:p-6"
              >
                <CommunityTownHall 
                  userProfile={userProfile} 
                  theme={currentTheme}
                />
              </motion.div>
            )}

            {communityMode === 'milestones' && (
              <motion.div
                key="milestones"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="p-4 sm:p-6"
              >
                <CommunityMilestones 
                  userProfile={userProfile}
                  theme={currentTheme}
                  onMessage={onMessage}
                  onViewProfile={onViewProfile}
                  onModalStateChange={setIsMilestoneModalOpen}
                />
              </motion.div>
            )}

            {communityMode === 'dispatches' && (
              <motion.div
                key="dispatches"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* Inline Quick Dispatch Composer */}
              <div className="p-5 border-b border-zinc-200/70 dark:border-zinc-800/80 bg-[#FAFAFB]/70 dark:bg-[#0D0D10]/60 transition-colors duration-300">
                <div className="flex gap-3">
                  <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden shrink-0 border border-zinc-200/80 dark:border-zinc-700">
                    {userProfile?.avatarUrl ? (
                      <img src={userProfile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-semibold text-xs text-zinc-600 dark:text-zinc-300">
                        {userProfile?.name?.[0] || 'U'}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-3">
                    <textarea
                      id="quick-post-textarea"
                      rows={2}
                      value={quickPostContent}
                      onChange={(e) => setQuickPostContent(e.target.value)}
                      placeholder="Share a milestone, request an intro, or post an update..."
                      className="w-full bg-transparent text-[14px] text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none resize-none font-sans leading-relaxed"
                    />

                    {quickImagePreview && (
                      <div 
                        onClick={() => setViewingImage({
                          url: quickImagePreview,
                          caption: quickPostContent ? (quickPostContent.length > 80 ? quickPostContent.substring(0, 80) + '...' : quickPostContent) : 'Attachment Preview',
                          author: userProfile?.name || 'Your Dispatch Draft'
                        })}
                        className="group relative rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 max-h-56 w-fit cursor-pointer"
                        title="Click picture to view wide"
                      >
                        <img src={quickImagePreview} alt="Preview" className="h-44 w-auto object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                          <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 text-white text-[11px] font-medium px-2.5 py-1 rounded-full backdrop-blur-md flex items-center gap-1 border border-white/20">
                            <Maximize2 className="w-3 h-3 text-amber-400" />
                            <span>View Wide</span>
                          </span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setQuickSelectedImage(null);
                            setQuickImagePreview(null);
                          }}
                          className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black/90 cursor-pointer z-10 transition-colors"
                          title="Remove attached image"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2.5 border-t border-zinc-200/60 dark:border-zinc-800/60">
                      <div className="flex items-center gap-2">
                        <input
                          type="file"
                          ref={quickFileInputRef}
                          onChange={handleQuickImageSelect}
                          accept="image/*"
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => quickFileInputRef.current?.click()}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer font-medium text-xs active:scale-95"
                          title="Attach Photo"
                        >
                          <ImageIcon className="w-4 h-4 text-[#EAB308] shrink-0" />
                          <span>{quickSelectedImage ? 'Photo Attached' : 'Photo'}</span>
                        </button>

                        {selectedTag && (
                          <span className="text-xs font-mono font-medium px-2 py-1 rounded-md flex items-center gap-1 shrink-0 bg-[#EAB308]/15 text-zinc-900 dark:text-amber-300">
                            <span>#{selectedTag}</span>
                            <button 
                              onClick={() => setSelectedTag(null)}
                              className="hover:opacity-70 cursor-pointer ml-0.5"
                              title="Clear tag filter"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        )}
                      </div>

                      <button
                        onClick={handleCreateQuickPost}
                        disabled={isQuickPosting || (!quickPostContent.trim() && !quickSelectedImage)}
                        className="px-4 py-1.5 rounded-lg font-semibold text-xs disabled:opacity-40 transition-colors cursor-pointer active:scale-95 flex items-center gap-1.5 bg-[#EAB308] hover:bg-amber-400 text-zinc-950"
                      >
                        {isQuickPosting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <>
                            <span>Post</span>
                            <Send className="w-3 h-3" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Loading State */}
              {loading && posts.length === 0 && (
                <div className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="p-5 sm:p-6 flex gap-3.5 animate-pulse">
                      <div className="w-10 h-10 rounded-full bg-zinc-200/70 dark:bg-zinc-800 shrink-0" />
                      <div className="flex-1 space-y-2.5 pt-0.5">
                        <div className="h-3 w-1/3 rounded bg-zinc-200/70 dark:bg-zinc-800" />
                        <div className="h-3 w-full rounded bg-zinc-200/50 dark:bg-zinc-800/70" />
                        <div className="h-3 w-4/5 rounded bg-zinc-200/50 dark:bg-zinc-800/70" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Timeline of Posts (GSAP ScrollTrigger.batch) */}
              <div ref={feedListRef} className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {filteredPosts.length > 0 ? (
                  filteredPosts.map(post => {
                    const isLiked = !!post.isLiked;
                    const isBookmarked = !!bookmarked[post.id] || !!post.isBookmarked;

                    return (
                      <article
                        key={post.id}
                        data-community-post
                        className="p-5 sm:p-6 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/35 transition-colors flex gap-3.5"
                      >
                        {/* Left column: Avatar */}
                        <div className="flex flex-col items-center shrink-0">
                          <div
                            onClick={() => onViewProfile && onViewProfile(post.authorId)}
                            className="w-11 h-11 rounded-full overflow-hidden cursor-pointer relative bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/80 shadow-xs ring-2 ring-zinc-100 dark:ring-zinc-800/60"
                          >
                            {post.avatar ? (
                              <img src={post.avatar} alt={post.author} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-zinc-500 font-bold text-sm">
                                {post.author?.[0] || 'U'}
                              </div>
                            )}
                          </div>
                          {post.authorVerified && (
                            <div className="mt-1.5" title="Verified Pro">
                              <Check className="w-3.5 h-3.5 text-amber-500 stroke-[3.5]" />
                            </div>
                          )}
                        </div>

                        {/* Right column: Content + Actions */}
                        <div className="flex-1 min-w-0 space-y-2">
                          {/* Header unboxed metadata line */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 text-xs sm:text-sm">
                              <span
                                onClick={() => onViewProfile && onViewProfile(post.authorId)}
                                className="font-bold text-zinc-950 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 hover:underline cursor-pointer truncate"
                              >
                                {post.author || 'Ecosystem Member'}
                              </span>

                              <span className="text-zinc-300 dark:text-zinc-600" aria-hidden="true">·</span>

                              <span className="text-zinc-400 text-xs font-mono font-normal">
                                {post.time}
                              </span>

                              {currentUserId !== post.authorId && (
                                <>
                                  <span className="text-zinc-300 dark:text-zinc-600" aria-hidden="true">·</span>
                                  <button
                                    onClick={() => handleFollow(post.authorId, post.isFollowingAuthor)}
                                    className={`text-xs font-bold transition-colors cursor-pointer ${
                                      post.isFollowingAuthor
                                        ? 'text-zinc-400 hover:text-red-500'
                                        : 'text-amber-500 hover:text-amber-400'
                                    }`}
                                  >
                                    {post.isFollowingAuthor ? 'Following' : 'Follow'}
                                  </button>
                                </>
                              )}
                            </div>

                            {/* Post menu */}
                            <div className="relative">
                              <button
                                onClick={() => setPostMenuOpen(postMenuOpen === post.id ? null : post.id)}
                                className="w-7 h-7 rounded-lg text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors flex items-center justify-center cursor-pointer"
                              >
                                <MoreHorizontal size={16} />
                              </button>

                              {postMenuOpen === post.id && (
                                <div className="absolute right-0 mt-2 w-32 bg-white dark:bg-zinc-900 rounded-xl shadow-xl border border-zinc-200 dark:border-zinc-800 py-1 z-50">
                                  {currentUserId === post.authorId ? (
                                    <button
                                      onClick={() => {
                                        setPostToDelete(post.id);
                                        setPostMenuOpen(null);
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 flex items-center gap-2 cursor-pointer"
                                    >
                                      <Trash2 size={13} /> Delete
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => {
                                        setReportPost(post);
                                        setReportReason('');
                                        setPostMenuOpen(null);
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 flex items-center gap-2 cursor-pointer"
                                    >
                                      <Shield size={13} /> Report
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Post Content */}
                          <p className="text-xs sm:text-[14px] text-zinc-800 dark:text-zinc-200 leading-relaxed font-sans whitespace-pre-line">
                            {post.content}
                          </p>

                          {/* Image Attachment - Click to view wide */}
                          {post.imageUrl && (
                            <div 
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingImage({
                                  url: post.imageUrl!,
                                  caption: post.content ? (post.content.length > 90 ? post.content.substring(0, 90) + '...' : post.content) : 'Dispatch Attachment',
                                  author: post.author
                                });
                              }}
                              className="group relative rounded-2xl overflow-hidden border border-zinc-200/80 dark:border-zinc-800 max-h-80 w-fit mt-2 cursor-pointer shadow-2xs hover:shadow-md transition-all"
                              title="Click picture to view wide"
                            >
                              <img
                                src={post.imageUrl}
                                alt="Dispatch attachment"
                                className="w-full h-auto object-cover max-h-80 transition-transform duration-300 group-hover:scale-[1.02]"
                                referrerPolicy="no-referrer"
                              />
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                                <span className="opacity-0 group-hover:opacity-100 transition-all duration-200 bg-black/80 text-white text-xs font-bold px-3 py-1.5 rounded-full backdrop-blur-md flex items-center gap-1.5 border border-white/20 shadow-lg translate-y-1 group-hover:translate-y-0">
                                  <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                                  <span>View Wide</span>
                                </span>
                              </div>
                            </div>
                          )}

                          {/* Unboxed tags */}
                          {post.tags && post.tags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400 font-medium pt-1">
                              {post.tags.map(t => (
                                <span
                                  key={t}
                                  onClick={() => setSelectedTag(t)}
                                  className="hover:text-amber-500 cursor-pointer"
                                >
                                  #{t}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Action controls row */}
                          <div className="pt-2 flex items-center justify-between text-zinc-500 max-w-md">
                            {/* Applaud / Like */}
                            <button
                              onClick={() => handleLike(post.id, !!post.isLiked, post.likes)}
                              className={`flex items-center gap-1.5 text-xs transition-colors cursor-pointer group ${
                                isLiked ? 'text-rose-500 font-bold' : 'hover:text-rose-500'
                              }`}
                            >
                              <div className="p-1.5 rounded-lg group-hover:bg-rose-500/10">
                                <Heart size={16} className={isLiked ? 'fill-current' : ''} />
                              </div>
                              <span className="font-mono tabular-nums">{post.likes}</span>
                            </button>

                            {/* Replies */}
                            <button
                              onClick={() => toggleComments(post.id)}
                              className="flex items-center gap-1.5 text-xs transition-colors cursor-pointer group hover:text-amber-500"
                            >
                              <div className="p-1.5 rounded-lg group-hover:bg-amber-500/10">
                                <MessageCircle size={16} />
                              </div>
                              <span className="font-mono tabular-nums">{post.comments}</span>
                            </button>

                            {/* Repost / Quote */}
                            <button
                              onClick={() => onQuotePost ? onQuotePost(post) : handleRepost(post)}
                              className={`flex items-center gap-1.5 text-xs transition-colors cursor-pointer group ${
                                reposted[post.id] ? 'text-emerald-500 font-bold' : 'hover:text-emerald-500'
                              }`}
                            >
                              <div className="p-1.5 rounded-lg group-hover:bg-emerald-500/10">
                                <Repeat2 size={16} />
                              </div>
                              <span className="font-mono tabular-nums">{reposts[post.id] || post.reposts || 0}</span>
                            </button>

                            {/* Bookmark */}
                            <button
                              onClick={() => handleBookmark(post.id)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isBookmarked ? 'text-amber-500 bg-amber-400/10' : 'hover:text-amber-500'
                              }`}
                              title="Bookmark signal"
                            >
                              <Bookmark size={16} className={isBookmarked ? 'fill-current' : ''} />
                            </button>

                            {/* Direct Message Author */}
                            {currentUserId !== post.authorId && onMessage && (
                              <button
                                onClick={() => onMessage(post.authorId)}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                                title="Message Author Privately"
                              >
                                <Send size={15} />
                              </button>
                            )}
                          </div>

                          {/* Expanded Comments Thread */}
                          <AnimatePresence>
                            {expandedComments[post.id] && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden pt-3 space-y-3"
                              >
                                <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#151518] border border-zinc-200/80 dark:border-zinc-800 space-y-3">
                                  {post.commentsList && post.commentsList.length > 0 ? (
                                    <div className="space-y-3 max-h-64 overflow-y-auto no-scrollbar">
                                      {post.commentsList.map(comment => (
                                        <div key={comment.id} className="flex gap-2.5 text-left pt-2 first:pt-0">
                                          <div className="w-7 h-7 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden shrink-0">
                                            {comment.avatar ? (
                                              <img src={comment.avatar} alt={comment.author} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                                            ) : (
                                              <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-zinc-500">
                                                {comment.author?.[0] || 'U'}
                                              </div>
                                            )}
                                          </div>
                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between">
                                              <div className="flex items-center gap-1.5 text-[11px]">
                                                <span className="font-bold text-zinc-950 dark:text-white">{comment.author}</span>
                                                <span className="text-zinc-400">·</span>
                                                <span className="text-zinc-400 font-mono">{comment.time}</span>
                                              </div>
                                              {currentUserId === comment.authorId && (
                                                <button
                                                  onClick={() => setCommentToDelete({ commentId: comment.id, postId: post.id })}
                                                  className="text-zinc-400 hover:text-red-500 cursor-pointer p-0.5"
                                                >
                                                  <Trash2 size={11} />
                                                </button>
                                              )}
                                            </div>
                                            <p className="text-xs text-zinc-700 dark:text-zinc-300 mt-0.5 leading-relaxed">
                                              {comment.content}
                                            </p>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-zinc-400 text-center py-2 font-medium">
                                      No replies yet. Start the conversation.
                                    </p>
                                  )}

                                  {/* Reply input */}
                                  <div className="flex items-center gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                                    <input
                                      type="text"
                                      placeholder="Share your perspective..."
                                      value={commentInputs[post.id] || ''}
                                      onChange={(e) => setCommentInputs(prev => ({ ...prev, [post.id]: e.target.value }))}
                                      onKeyDown={(e) => e.key === 'Enter' && handleCommentSubmit(post.id)}
                                      className="flex-1 px-3 py-1.5 bg-white dark:bg-[#1C1C20] border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-none focus:border-amber-400 text-zinc-950 dark:text-white"
                                    />
                                    <button
                                      onClick={() => handleCommentSubmit(post.id)}
                                      disabled={isSubmittingComment[post.id] || !commentInputs[post.id]?.trim()}
                                      className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs disabled:opacity-40 cursor-pointer"
                                    >
                                      {isSubmittingComment[post.id] ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <span>Reply</span>
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                        </div>
                      </article>
                    );
                  })
                ) : (
                  <div className="py-20 text-center space-y-2 px-4">
                    <Compass className="w-8 h-8 text-zinc-400 mx-auto" strokeWidth={1.6} />
                    <h3 className="font-semibold text-[15px] tracking-[-0.015em] text-zinc-900 dark:text-white">
                      {feedSubTab === 'bookmarks' ? 'No Saved Signals' : 'No Dispatches in View'}
                    </h3>
                    <p className="text-xs text-zinc-500 max-w-sm mx-auto leading-relaxed">
                      {feedSubTab === 'bookmarks'
                        ? 'Bookmark valuable lessons, warm leads, and milestone signals to review them here.'
                        : 'Be the first to share an unvarnished lesson or request an intro from the fellowship.'}
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        </div>

        </div>
      </div>

      {/* ========================================================
          RIGHT SIDEBAR: Community Spotlight & Strategic Puzzles
         ======================================================== */}
      <div className="hidden lg:flex flex-col w-[320px] xl:w-[360px] shrink-0 sticky top-5 self-start h-fit max-h-[calc(100vh-40px)] overflow-y-auto no-scrollbar order-3 space-y-4 z-30">
        
        {/* Spotlight Component */}
        <CommunitySpotlight 
          onOpenCharter={() => setIsCharterOpen(true)}
          onAnswerDailyPrompt={(answer) => {
            setQuickPostContent(`[Daily Provocation] ${answer}\n\n#DailyProvocation `);
            const el = document.getElementById('quick-post-textarea');
            el?.focus();
          }}
          onMessageFellow={(id) => onMessage && onMessage(id)}
          isPledged={isPledged}
        />

        {/* Founder Mind Gym Interactive Puzzles */}
        <VentureConnections theme={currentTheme} />

      </div>

      {/* ========================================================
          MODALS & OVERLAYS
         ======================================================== */}

      {/* Covenant Modal */}
      <CommunityCharterModal
        isOpen={isCharterOpen}
        onClose={() => setIsCharterOpen(false)}
        onPledgeSigned={() => setIsPledged(true)}
        isPledged={isPledged}
      />

      {/* Add Topic Modal */}
      {showAddTopicModal && (
        <div className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="fixed inset-0" onClick={() => setShowAddTopicModal(false)} />
          <div className="bg-white dark:bg-[#111114] rounded-2xl p-6 w-full max-w-md shadow-xl border border-zinc-200 dark:border-zinc-800 relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold tracking-[-0.02em] text-base text-zinc-950 dark:text-white">
                Add Discussion Topic
              </h3>
              <button
                onClick={() => setShowAddTopicModal(false)}
                className="p-1.5 text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-500">
              Create a focused hashtag for founders and investors to organize dispatches around.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddTopic(newTopicInput);
              }}
              className="space-y-4"
            >
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">#</span>
                <input
                  type="text"
                  value={newTopicInput}
                  onChange={(e) => setNewTopicInput(e.target.value)}
                  placeholder="e.g. Bootstrapping, CleanTech, EnterpriseAI"
                  className="w-full pl-8 pr-4 py-2.5 bg-zinc-50 dark:bg-zinc-800 rounded-xl text-xs font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-amber-400 border border-zinc-200 dark:border-zinc-700"
                  autoFocus
                />
              </div>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddTopicModal(false)}
                  className="flex-1 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 font-bold text-xs uppercase tracking-wider text-zinc-700 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newTopicInput.trim()}
                  className="flex-1 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 font-bold text-xs uppercase tracking-wider text-zinc-950 disabled:opacity-50"
                >
                  Add Topic
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Post Modal */}
      {postToDelete && (
        <div className="fixed inset-0 z-[120] bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="fixed inset-0" onClick={() => !isDeleting && setPostToDelete(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-[#111114] rounded-2xl p-6 text-center space-y-4 border border-zinc-200/80 dark:border-zinc-800/80 shadow-xl z-10">
            <div className="w-11 h-11 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-base tracking-[-0.015em] text-zinc-950 dark:text-white">Delete Dispatch?</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">This action cannot be undone.</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPostToDelete(null)}
                disabled={isDeleting}
                className="flex-1 h-9 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/90 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeletePost}
                disabled={isDeleting}
                className="flex-1 h-9 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
              >
                {isDeleting ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Comment Modal */}
      {commentToDelete && (
        <div className="fixed inset-0 z-[120] bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="fixed inset-0" onClick={() => !isDeleting && setCommentToDelete(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-[#111114] rounded-2xl p-6 text-center space-y-4 border border-zinc-200/80 dark:border-zinc-800/80 shadow-xl z-10">
            <div>
              <h3 className="font-semibold text-base tracking-[-0.015em] text-zinc-950 dark:text-white">Delete Reply?</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Remove your reply from this discussion.</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCommentToDelete(null)}
                disabled={isDeleting}
                className="flex-1 h-9 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/90 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteComment}
                disabled={isDeleting}
                className="flex-1 h-9 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
              >
                {isDeleting ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      <AnimatePresence>
        {reportPost && (
          <div className="fixed inset-0 z-[120] bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="fixed inset-0" onClick={() => setReportPost(null)} />
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="relative w-full max-w-sm bg-white dark:bg-[#111114] rounded-2xl p-6 space-y-4 border border-zinc-200/80 dark:border-zinc-800/80 shadow-xl z-10"
            >
              <div>
                <h3 className="text-base font-semibold tracking-[-0.015em] text-zinc-950 dark:text-white">Report Dispatch</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Help protect the integrity of the collective ecosystem.</p>
              </div>
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Reason for reporting (e.g. spam, misconduct)..."
                className="w-full p-3 border border-zinc-200/80 dark:border-zinc-800 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-[#EAB308]/60"
                rows={3}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => setReportPost(null)}
                  className="flex-1 h-9 bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/90 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-lg font-medium text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    if (!reportReason.trim()) return;
                    setIsSubmittingReport(true);
                    await StorageService.submitPostReport(reportPost, reportReason);
                    setIsSubmittingReport(false);
                    setReportPost(null);
                  }}
                  disabled={isSubmittingReport || !reportReason.trim()}
                  className="flex-1 h-9 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold text-xs disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSubmittingReport ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Submit'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* User Customizable Banner Modal */}
      <CustomizeBannerModal
        isOpen={isCustomizeBannerOpen}
        onClose={() => setIsCustomizeBannerOpen(false)}
        currentConfig={bannerConfig}
        onSave={handleSaveBanner}
        onReset={handleResetBanner}
      />

      {/* Community Color Theme Picker Modal */}
      <ThemePickerModal
        isOpen={isThemePickerOpen}
        onClose={() => setIsThemePickerOpen(false)}
        currentThemeId={currentTheme.id}
        onSelectTheme={handleSelectTheme}
      />

      {/* Wide Image Lightbox Modal */}
      <AnimatePresence>
        {viewingImage && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6 bg-black/90 backdrop-blur-md animate-in fade-in duration-200">
            <div 
              className="fixed inset-0 cursor-pointer" 
              onClick={() => setViewingImage(null)} 
              title="Click background to close"
            />

            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative max-w-5xl w-full max-h-[92vh] flex flex-col bg-[#0E0E11] border border-zinc-800/90 rounded-2xl overflow-hidden shadow-xl z-10"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Lightbox Header Bar */}
              <div className="px-5 py-3.5 border-b border-zinc-800/80 flex items-center justify-between bg-[#111114]">
                <div className="flex items-center gap-2.5 min-w-0 pr-4">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[#EAB308]/12 text-[#EAB308] border border-[#EAB308]/20">
                    <Maximize2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-semibold text-white truncate">
                      {viewingImage.caption || 'Image Attachment'}
                    </h3>
                    {viewingImage.author && (
                      <p className="text-[11px] text-zinc-400 truncate">
                        Shared by {viewingImage.author}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {safeMediaUrl(viewingImage.url) && (
                    <a
                      href={safeMediaUrl(viewingImage.url) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 rounded-lg bg-zinc-800/90 hover:bg-zinc-700/90 text-zinc-200 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"
                      title="Open original resolution image in new tab"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#EAB308]" />
                      <span className="hidden sm:inline">Open Original</span>
                    </a>
                  )}

                  <button
                    onClick={() => setViewingImage(null)}
                    className="w-8 h-8 rounded-lg bg-zinc-800/90 hover:bg-zinc-700/90 text-zinc-300 hover:text-white transition-colors cursor-pointer flex items-center justify-center"
                    title="Close (Esc)"
                    aria-label="Close lightbox"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Lightbox Image Viewport */}
              <div className="p-3 sm:p-6 flex-1 flex items-center justify-center overflow-auto bg-[#09090B] min-h-[300px]">
                {safeMediaUrl(viewingImage.url) && (
                  <img
                    src={safeMediaUrl(viewingImage.url)!}
                    alt={viewingImage.caption || 'Wide Image View'}
                    className="max-h-[75vh] max-w-full w-auto h-auto object-contain rounded-xl ring-1 ring-white/10"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>

              {/* Lightbox Footer Bar */}
              <div className="px-5 py-2.5 border-t border-zinc-800/80 bg-[#111114] flex items-center justify-between text-[11px] text-zinc-500">
                <span>Click outside or press Esc to close</span>
                <span className="hidden sm:inline">Image Inspector</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default React.memo(CommunityFeed);
