import React from 'react';
import { useTranslation } from 'react-i18next';
import './i18n/config';
import { Layout } from './components/Layout';
import { PostCard } from './components/PostCard';
import { CreatePost } from './components/CreatePost';
import { ProfileView } from './components/ProfileView';
import { AuthModal } from './components/AuthModal';
import { AdminDashboard } from './components/AdminDashboard';
import { Post, UserProfile } from './types';
import { getPosts, getMe, getUserProfile, explainText, createPaymentLink, verifyPayment, logout, clickPost, getNotifications, markNotificationRead, markAllNotificationsRead } from './services/api';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Plus, Filter, LayoutGrid, Compass, X } from 'lucide-react';
import Markdown from 'react-markdown';
import { cn } from './lib/utils';

type ViewMode = 'feed' | 'profile' | 'admin' | 'author' | 'detail';

export default function App() {
  const { t, i18n } = useTranslation();
  const [user, setUser] = React.useState<UserProfile | null>(null);
  const [posts, setPosts] = React.useState<Post[]>([]);
  const [viewMode, setViewMode] = React.useState<ViewMode>('feed');
  const [selectedPost, setSelectedPost] = React.useState<Post | null>(null);
  const [selectedAuthorId, setSelectedAuthorId] = React.useState<string | null>(null);
  const [authorProfile, setAuthorProfile] = React.useState<UserProfile | null>(null);
  const [searchTerm, setSearchTerm] = React.useState('');
  const [selectedTag, setSelectedTag] = React.useState<string | null>(null);
  const [trendingTags, setTrendingTags] = React.useState<string[]>([]);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingPost, setEditingPost] = React.useState<Post | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [aiResult, setAiResult] = React.useState<string | null>(null);
  const [aiLoading, setAiLoading] = React.useState(false);
  const [isAuthOpen, setIsAuthOpen] = React.useState(false);
  const [paymentMsg, setPaymentMsg] = React.useState<{ type: 'success' | 'error', text: string } | null>(null);

  const [notifications, setNotifications] = React.useState<any[]>([]);
  const [isNotificationsOpen, setIsNotificationsOpen] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }

    // Initial fetch of user's notifications
    getNotifications().then((res: any) => {
      setNotifications(Array.isArray(res) ? res : []);
    }).catch(console.error);

    // Initialize real-time WebSocket connection
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      console.log('[WS] Handshake established.');
      socket.send(JSON.stringify({ 
        type: 'identify', 
        userId: user.id || (user as any)._id 
      }));
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'notification' && data.notification) {
          console.log('[WS] New server push alert:', data.notification);
          setNotifications(prev => [data.notification, ...prev]);
          setToast(data.notification.content);
          setTimeout(() => setToast(prev => prev === data.notification.content ? null : prev), 5000);
          
          // Re-fetch posts list in background to hot-reload approval status or counters
          getPosts(selectedAuthorId || undefined, selectedTag || undefined)
            .then(setPosts)
            .catch(console.error);
        }
      } catch (err) {
        console.error('[WS] Fail to parse message:', err);
      }
    };

    socket.onclose = () => {
      console.log('[WS] Live flight closed.');
    };

    return () => {
      socket.close();
    };
  }, [user, selectedAuthorId, selectedTag]);

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationRead(id);
      setNotifications(prev => prev.map(notif => {
        const notifId = notif._id || notif.id;
        if (String(notifId) === String(id)) {
          return { ...notif, isRead: true };
        }
        return notif;
      }));
    } catch (err) {
      console.error("Failed to mark notification active:", err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications(prev => prev.map(notif => ({ ...notif, isRead: true })));
    } catch (err) {
      console.error("Failed to mark all active:", err);
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const [selectionRect, setSelectionRect] = React.useState<{ top: number; left: number } | null>(null);
  const [selectedText, setSelectedText] = React.useState('');

  // AI Trigger Logic
  React.useEffect(() => {
    const handleMouseUp = (e: MouseEvent) => {
      if (!user?.isAdmin && !user?.isVIP) return;
      
      const selection = window.getSelection();
      const text = selection?.toString().trim();
      
      if (text && text.length > 3 && text.length < 500) {
        const range = selection?.getRangeAt(0);
        const rect = range?.getBoundingClientRect();
        if (rect) {
          setSelectionRect({ 
            top: rect.top + window.scrollY, 
            left: rect.left + window.scrollX + (rect.width / 2) 
          });
          setSelectedText(text);
        }
      } else {
        // Only clear if we aren't currently loading or showing a result
        // Or if clicking outside the oracle area
        const oracleEl = document.getElementById('oracle-floating-panel');
        if (oracleEl && oracleEl.contains(e.target as Node)) return;

        setSelectionRect(null);
        setSelectedText('');
        setAiResult(null);
      }
    };
    document.addEventListener('mouseup', handleMouseUp);
    return () => document.removeEventListener('mouseup', handleMouseUp);
  }, [user]);

  const handleExplain = async (text: string) => {
    setAiResult(null);
    setAiLoading(true);
    try {
      const res = await explainText(text, i18n.language);
      setAiResult(res.result);
    } catch (err: any) {
      console.error(err);
      setAiResult(`**Error:** ${err.error || "Could not reach the Oracle."}`);
    } finally {
      setAiLoading(false);
    }
  };

  // Sync Auth State
  React.useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setViewMode('feed');
    };
    window.addEventListener('unauthorized', handleUnauthorized);

    const token = localStorage.getItem('token');
    if (token) {
      getMe().then(setUser).catch(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        setUser(null);
      }).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    return () => {
      window.removeEventListener('unauthorized', handleUnauthorized);
    };

    // Check for payment status in URL
    const urlParams = new URLSearchParams(window.location.search);
    const paymentStatus = urlParams.get('payment');
    if (paymentStatus === 'success') {
      const orderCodeStr = urlParams.get('orderCode');
      if (orderCodeStr) {
        verifyPayment(Number(orderCodeStr)).then(res => {
          if (res.success) {
            setPaymentMsg({ type: 'success', text: t('payment_success') });
            // Refresh user data to show VIP status
            getMe().then(setUser);
          } else {
            setPaymentMsg({ type: 'error', text: `${t('payment_fail')}: ${res.status}` });
          }
        }).catch(err => {
          setPaymentMsg({ type: 'error', text: t('payment_fail') });
        });
      }
      // Remove params
      window.history.replaceState({}, '', window.location.pathname);
    } else if (paymentStatus === 'cancel') {
      setPaymentMsg({ type: 'error', text: t('payment_fail') });
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [t]);

  // Fetch Posts
  const fetchPosts = React.useCallback(() => {
    let authorId = undefined;
    if (viewMode === 'author' && selectedAuthorId) {
      authorId = selectedAuthorId;
    } else if (viewMode === 'profile' && user) {
      authorId = user.id;
    }

    getPosts(authorId, selectedTag || undefined).then(setPosts).catch(console.error);
  }, [viewMode, selectedAuthorId, user, selectedTag]);

  const fetchTrending = React.useCallback(() => {
    import('./services/api').then(api => {
      api.getTrendingTags().then(setTrendingTags).catch(console.error);
    });
  }, []);

  const handlePostUpdate = React.useCallback((postId: string, update: Partial<Post>) => {
    setPosts(prevPosts => 
      prevPosts.map(p => {
        const id = p.id || (p as any)._id;
        if (id === postId) {
          return { ...p, ...update };
        }
        return p;
      })
    );

    setSelectedPost(prev => {
      if (!prev) return null;
      const id = prev.id || (prev as any)._id;
      if (id === postId) {
        return { ...prev, ...update };
      }
      return prev;
    });
  }, []);

  React.useEffect(() => {
    fetchPosts();
    fetchTrending();
  }, [fetchPosts, fetchTrending]);

  const handleAuthorClick = async (authorId: string) => {
    if (user && authorId === user.id) {
      setViewMode('profile');
    } else {
      const profile = await getUserProfile(authorId);
      setAuthorProfile(profile);
      setSelectedAuthorId(authorId);
      setViewMode('author');
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error('Failed to blacklist session in Redis:', err);
    }
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    setUser(null);
    setViewMode('feed');
  };

  const handleBuyVIP = async () => {
    if (!user) {
      setIsAuthOpen(true);
      return;
    }
    try {
      const { checkoutUrl } = await createPaymentLink();
      window.location.href = checkoutUrl;
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to initiate payment');
    }
  };

  const filteredPosts = posts.filter(post => {
    if (!post) return false;
    const term = (searchTerm || '').toLowerCase();
    const content = (post.content || '').toLowerCase();
    const authorName = (post.authorName || post.author?.displayName || '').toLowerCase();
    const title = (post.title || '').toLowerCase();
    return content.includes(term) || authorName.includes(term) || title.includes(term);
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <motion.div 
          animate={{ scale: [1, 1.2, 1], rotate: [0, 180, 360] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="h-12 w-12 border-4 border-blue-600 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  return (
    <Layout 
      user={user} 
      onLogin={() => setIsAuthOpen(true)} 
      onLogout={handleLogout}
      notifications={notifications}
      unreadCount={unreadCount}
      onMarkRead={handleMarkRead}
      onMarkAllRead={handleMarkAllRead}
      isNotificationsOpen={isNotificationsOpen}
      setIsNotificationsOpen={setIsNotificationsOpen}
    >
      {/* Real-time Dynamic Toast Push Alerts */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-6 right-6 z-[100] max-w-sm p-4 bg-black text-white font-mono text-[11px] font-black uppercase tracking-wider rounded-2xl border-2 border-white shadow-[8px_8px_0px_0px_rgba(0,0,0,0.15)] flex items-center gap-3"
          >
            <div className="h-2 w-2 rounded-full bg-editorial-accent animate-ping" />
            <div className="flex-1 text-left">{toast}</div>
            <button onClick={() => setToast(null)} className="text-white/40 hover:text-white ml-2 cursor-pointer">
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative">
        <AnimatePresence>
          {isAuthOpen && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}>
                <AuthModal onClose={() => setIsAuthOpen(false)} onSuccess={setUser} />
              </motion.div>
            </div>
          )}
        </AnimatePresence>
        
        {paymentMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "mb-8 p-4 border-2 border-black font-serif font-black italic shadow-[8px_8px_0px_0px_rgba(0,0,0,0.1)] flex justify-between items-center",
              paymentMsg.type === 'success' ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"
            )}
          >
            <span>{paymentMsg.text}</span>
            <button onClick={() => setPaymentMsg(null)}><X className="h-4 w-4" /></button>
          </motion.div>
        )}

        {/* Search & Actions Bar */}
        <div className="mb-16 flex flex-col md:flex-row gap-8 items-end justify-between border-b border-black/5 pb-8">
          <div className="w-full md:w-1/2 flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-editorial-accent">{t('archive_search')}</span>
            <div className="relative">
              <Search className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-5 text-black/20" />
              <input 
                type="text"
                placeholder={t('search')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 py-2 bg-transparent border-b border-black/10 text-2xl font-serif font-black focus:border-editorial-accent outline-none transition-all placeholder:text-black/10"
              />
            </div>
          </div>
          
          <div className="flex flex-wrap gap-6 w-full md:w-auto text-[11px] font-bold uppercase tracking-widest">
            <button 
              onClick={() => { setViewMode('feed'); setAuthorProfile(null); }}
              className={cn(
                "transition-all pb-1 border-b-2",
                viewMode === 'feed' ? "text-editorial-accent border-editorial-accent" : "text-black/40 border-transparent hover:text-black"
              )}
            >
              {t('home')}
            </button>
            {user && (
              <button 
                onClick={() => { setViewMode('profile'); setAuthorProfile(null); }}
                className={cn(
                  "transition-all pb-1 border-b-2",
                  viewMode === 'profile' ? "text-editorial-accent border-editorial-accent" : "text-black/40 border-transparent hover:text-black"
                )}
              >
                {t('profile')}
              </button>
            )}
            {(user?.isAdmin || user?.isStaff) && (
               <button 
                onClick={() => { setViewMode('admin'); setAuthorProfile(null); }}
                className={cn(
                  "transition-all pb-1 border-b-2",
                  viewMode === 'admin' ? "text-editorial-accent border-editorial-accent" : "text-black/40 border-transparent hover:text-black"
                )}
              >
                {user?.isStaff && !user?.isAdmin ? "Moderation" : t('dashboard')}
              </button>
             )}
             {user && (
              <button 
                onClick={() => setIsCreateOpen(true)}
                className="bg-black text-white px-6 py-2 rounded-full hover:bg-editorial-accent transition-all shadow-sm hover:shadow-md active:scale-95 flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                {t('createPost')}
              </button>
             )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-20">
          {/* Main Content */}
          <div className="flex-1 lg:w-[68%]">
            <AnimatePresence mode="wait">
              {viewMode === 'feed' && filteredPosts.length === 0 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-40 bg-white border border-black/5 rounded-2xl shadow-sm">
                  <h3 className="font-serif font-black italic text-5xl text-black mb-4 tracking-tight">{t('no_posts')}</h3>
                  <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-editorial-accent italic">
                    "The archives remain silent"
                  </p>
                </motion.div>
              )}
              {viewMode === 'admin' && (user?.isAdmin || user?.isStaff) && (
                <motion.div key="admin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <AdminDashboard currentUser={user} />
                </motion.div>
              )}
              {viewMode === 'profile' && user && (
                <motion.div key="profile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <ProfileView profile={user} currentUser={user} onUpdate={() => getUserProfile(user.id || user._id!).then(setUser)} />
                </motion.div>
              )}
              {viewMode === 'author' && authorProfile && (
                <motion.div key="author" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <ProfileView profile={authorProfile} currentUser={user} onUpdate={() => getUserProfile(selectedAuthorId!).then(setAuthorProfile)} />
                </motion.div>
              )}
              {viewMode === 'detail' && selectedPost && (
                <motion.div key="detail" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                  <button 
                    onClick={() => { setViewMode('feed'); setSelectedPost(null); }}
                    className="mb-10 group flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-black/40 hover:text-black transition-all"
                  >
                    <span className="group-hover:-translate-x-1 transition-transform">←</span>
                    {t('return_to_archive')}
                  </button>
                  <PostCard 
                    post={selectedPost} 
                    currentUser={user} 
                    isDetail 
                    onEdit={(p) => { setEditingPost(p); setIsCreateOpen(true); }}
                    onAuthorClick={handleAuthorClick}
                    onTagClick={(tag) => { setSelectedTag(tag); setViewMode('feed'); }}
                    onPostUpdate={handlePostUpdate}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-col gap-12">
              {(viewMode === 'feed' || viewMode === 'author') && filteredPosts.map(post => (
                <PostCard 
                  key={post.id} 
                  post={post} 
                  currentUser={user} 
                  onEdit={(p) => { setEditingPost(p); setIsCreateOpen(true); }}
                  onAuthorClick={handleAuthorClick}
                  onPostClick={(p) => { 
                    clickPost(p.id || (p as any)._id).then(() => fetchTrending()).catch(console.error); 
                    setSelectedPost(p); 
                    setViewMode('detail'); 
                  }}
                  onTagClick={(tag) => { setSelectedTag(tag); setViewMode('feed'); }}
                  onPostUpdate={handlePostUpdate}
                />
              ))}
            </div>
          </div>

          {/* Sidebar */}
          <aside className="lg:w-[32%] space-y-16">
            <div className="sticky top-32">
            <div className="mb-16">
                <div className="flex justify-between items-center mb-8 border-b border-black/5 pb-2">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-black/30">
                    {t('trending_tags')}
                  </h3>
                  {selectedTag && (
                    <button 
                      onClick={() => setSelectedTag(null)}
                      className="text-[9px] font-bold uppercase tracking-widest text-editorial-accent hover:text-black transition-colors"
                    >
                      Clear Filter
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {trendingTags.length > 0 ? trendingTags.map(tag => (
                    <button 
                      key={tag} 
                      onClick={() => { setSelectedTag(tag); setViewMode('feed'); }}
                      className={cn(
                        "px-3 py-1.5 border rounded-full text-[10px] font-bold uppercase tracking-tight transition-all",
                        selectedTag === tag 
                          ? "bg-black text-white border-black" 
                          : "bg-white border-black/5 hover:border-black"
                      )}
                    >
                      #{tag}
                    </button>
                  )) : (
                    <span className="text-[10px] font-serif italic text-black/20">No tags archived yet...</span>
                  )}
                </div>
              </div>
              
              <div className="bg-editorial-dark p-8 text-white rounded-3xl shadow-xl border border-white/5 relative overflow-hidden group">
                <div className="relative z-10">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-editorial-accent block mb-2">{t('editorial_club')}</span>
                  <h3 className="text-3xl font-serif font-black italic mb-4 leading-tight">{user?.isVIP ? t('vip_status') : t('join_plus')}</h3>
                  <p className="text-sm text-white/60 mb-8 leading-relaxed font-serif italic">{user?.isVIP ? t('vip_desc') : t('club_description')}</p>
                  {!user?.isVIP && (
                    <button 
                      onClick={handleBuyVIP}
                      className="w-full py-3 bg-white text-editorial-dark rounded-full text-[11px] font-bold uppercase tracking-widest hover:bg-editorial-accent hover:text-white transition-all shadow-lg active:scale-95"
                    >
                      {t('become_vip')}
                    </button>
                  )}
                  {user?.isVIP && (
                     <div className="py-2 border border-white/20 rounded-full text-center text-[10px] uppercase font-bold tracking-[0.2em] text-editorial-accent bg-white/5">
                       Oracle Protocols Active
                     </div>
                  )}
                </div>
                <Compass className="absolute -bottom-4 -right-4 h-32 w-32 text-white/5 rotate-12 transition-transform group-hover:scale-110 group-hover:rotate-0 duration-700" />
              </div>

              {user?.isAdmin && (
                <div className="mt-8 p-6 rounded-3xl border border-editorial-accent/20 bg-editorial-accent/5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-editorial-accent block mb-2">{t('admin_dashboard')}</span>
                  <p className="text-sm text-black/60 leading-relaxed italic font-serif">
                    "{t('admin_description')}"
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Floating AI Insight Panel */}
      <AnimatePresence>
        {selectionRect && (
          <motion.div 
            id="oracle-floating-panel"
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            style={{ 
              position: 'absolute',
              top: selectionRect.top - 10,
              left: selectionRect.left,
              transform: 'translate(-50%, -100%)'
            }}
            className="z-[100] flex flex-col items-center gap-2"
          >
            {(user?.isAdmin || user?.isVIP) ? (
              <>
                {!aiResult && !aiLoading && (
                  <button 
                    onClick={() => handleExplain(selectedText)}
                    className="bg-black text-white px-6 py-3 rounded-sm shadow-[10px_10px_0px_0px_rgba(0,0,0,0.2)] border-4 border-editorial-accent flex items-center gap-3 text-[12px] font-black uppercase tracking-[0.2em] hover:bg-editorial-accent transition-all group active:translate-y-1 active:shadow-none"
                  >
                    <Compass className="h-5 w-5 group-hover:rotate-180 transition-transform duration-700" />
                    Oracle Insight
                  </button>
                )}

                {(aiLoading || aiResult) && (
                  <div className="bg-white border-4 border-black p-6 shadow-[20px_20px_0px_0px_rgba(0,0,0,0.1)] max-w-[350px] min-w-[250px]">
                    <div className="flex justify-between items-center mb-4 pb-3 border-b-4 border-black">
                      <span className="text-[11px] font-black uppercase tracking-widest text-editorial-accent">{t('oracle_insight')}</span>
                      <button onClick={() => { setSelectionRect(null); setAiResult(null); }} className="hover:text-red-500"><X className="h-5 w-5 stroke-[3px]" /></button>
                    </div>
                    {aiLoading ? (
                      <div className="py-8 flex flex-col items-center gap-4">
                        <div className="h-8 w-8 border-4 border-editorial-accent border-t-transparent rounded-full animate-spin" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-black animate-pulse">{t('consulting_journals')}</span>
                      </div>
                    ) : (
                      <div className="prose prose-sm text-[13px] font-serif italic font-bold leading-relaxed max-h-[300px] overflow-y-auto custom-scrollbar text-black">
                        <Markdown>{aiResult || ''}</Markdown>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <button 
                onClick={handleBuyVIP}
                className="bg-editorial-accent text-white px-6 py-3 rounded-sm shadow-[10px_10px_0px_0px_rgba(0,0,0,0.2)] border-4 border-black flex flex-col items-center gap-1 hover:bg-black transition-all group active:translate-y-1 active:shadow-none"
              >
                <div className="flex items-center gap-2 text-[12px] font-black uppercase tracking-[0.2em]">
                   <Compass className="h-5 w-5 group-hover:rotate-45 transition-transform" />
                   Unlock Oracle AI
                </div>
                <span className="text-[9px] font-black uppercase opacity-60">Requires VIP Membership</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <AnimatePresence>
        {isCreateOpen && user && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-xl"
            >
              <CreatePost 
                currentUser={user} 
                editPost={editingPost}
                onClose={() => { setIsCreateOpen(false); setEditingPost(null); }}
                onSuccess={() => { setIsCreateOpen(false); fetchPosts(); fetchTrending(); }}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Layout>
  );
}
