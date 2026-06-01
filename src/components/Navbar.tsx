import React from 'react';
import { useTranslation } from 'react-i18next';
import { Compass, User, LogOut, Menu, Globe, Home as HomeIcon, Settings, LayoutDashboard, Bell, CheckCheck } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface NavbarProps {
  user: any;
  onLogin: () => void;
  onLogout: () => void;
  notifications?: any[];
  unreadCount?: number;
  onMarkRead?: (id: string) => void;
  onMarkAllRead?: () => void;
  isNotificationsOpen?: boolean;
  setIsNotificationsOpen?: (open: boolean) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ 
  user, 
  onLogin, 
  onLogout,
  notifications = [],
  unreadCount = 0,
  onMarkRead,
  onMarkAllRead,
  isNotificationsOpen = false,
  setIsNotificationsOpen
}) => {
  const { t, i18n } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);

  const toggleLanguage = () => {
    const nextLng = i18n.language === 'vi' ? 'en' : 'vi';
    i18n.changeLanguage(nextLng);
  };

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-black/10 bg-editorial-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-editorial-accent">
            {t('travelers_journal')}
          </span>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-serif font-black tracking-tight text-black">{t('app_name')}.</h1>
          </div>
        </div>

        {/* Desktop Menu */}
        <div className="hidden md:flex md:items-center md:gap-8 text-[12px] font-bold uppercase tracking-widest text-black/60">
          <button className="hover:text-black transition-colors py-1">
            {t('home')}
          </button>
          
          <button 
            onClick={toggleLanguage}
            className="flex items-center gap-2 font-bold transition-opacity px-3 py-1 border border-black/10 rounded-full bg-editorial-stone/20 hover:bg-editorial-stone/40 cursor-pointer"
          >
            <span className={cn(i18n.language === 'en' ? "text-editorial-accent" : "text-black/40")}>EN</span>
            <span className="text-black/10">|</span>
            <span className={cn(i18n.language === 'vi' ? "text-editorial-accent" : "text-black/40")}>VN</span>
          </button>

          {user ? (
            <div className="flex items-center gap-6">
              {/* Notification Bell */}
              <div className="relative">
                <button 
                  onClick={() => setIsNotificationsOpen?.(!isNotificationsOpen)}
                  className="relative p-2 text-black/50 hover:text-black transition-colors rounded-full hover:bg-black/5 cursor-pointer flex items-center justify-center"
                  title="Notifications"
                >
                  <Bell className={cn("h-5 w-5", unreadCount > 0 && "animate-[pulse_2s_infinite] text-editorial-accent")} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 flex items-center justify-center text-[8px] font-black font-mono text-white bg-editorial-accent border border-white rounded-full">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {/* Notifications Dropdown Panel */}
                <AnimatePresence>
                  {isNotificationsOpen && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 mt-3 w-80 bg-white border border-black/10 rounded-xl shadow-lg z-50 overflow-hidden"
                    >
                      <div className="p-4 border-b border-black/5 flex items-center justify-between bg-editorial-stone/10">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-black/60">Notifications</span>
                        {unreadCount > 0 && (
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              onMarkAllRead?.();
                            }}
                            className="text-[9px] font-bold uppercase text-editorial-accent hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCheck className="h-3 w-3" /> Mark all read
                          </button>
                        )}
                      </div>
                      
                      <div className="max-h-64 overflow-y-auto divide-y divide-black/5">
                        {notifications.length === 0 ? (
                          <div className="p-8 text-center text-xs text-black/30 italic">
                            No notifications yet
                          </div>
                        ) : (
                          notifications.map((notif: any) => (
                            <div 
                              key={notif._id || notif.id} 
                              onClick={() => onMarkRead?.(notif._id || notif.id)}
                              className={cn(
                                "p-3.5 text-left transition-colors cursor-pointer text-xs flex gap-3 items-start",
                                notif.isRead ? "bg-white text-black/50" : "bg-editorial-stone/30 font-semibold text-black border-l-2 border-editorial-accent"
                              )}
                            >
                              <div className="relative shrink-0 mt-0.5">
                                <img 
                                  src={notif.sender?.photoURL || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&h=100&q=80"} 
                                  alt={notif.sender?.displayName || "System"} 
                                  referrerPolicy="no-referrer"
                                  className="h-9 w-9 rounded-full object-cover border border-black/10 bg-editorial-stone/20"
                                />
                                {notif.type === 'like' && (
                                  <div className="absolute -bottom-1 -right-1 h-4.5 w-4.5 rounded-full bg-rose-500 flex items-center justify-center text-white border border-white shadow-sm">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-2.5 w-2.5">
                                      <path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752 0 01-.704 0l-.003-.001z" />
                                    </svg>
                                  </div>
                                )}
                                {notif.type === 'comment' && (
                                  <div className="absolute -bottom-1 -right-1 h-4.5 w-4.5 rounded-full bg-blue-500 flex items-center justify-center text-white border border-white shadow-sm">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-2.5 w-2.5">
                                      <path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 3.558-9.75 7.95 0 2.21 1.11 4.21 2.89 5.61a.75.75 0 01.27.76c-.14.73-.56 1.95-1.12 2.76a.75.75 0 00.91 1.15c1.68-.61 3.32-1.37 4.14-1.78a.75.75 0 01.52-.06C10.74 18.91 11.36 19 12 19c5.385 0 9.75-3.558 9.75-7.95S17.385 2.25 12 2.25z" clipRule="evenodd" />
                                    </svg>
                                  </div>
                                )}
                                {notif.type === 'approve' && (
                                  <div className="absolute -bottom-1 -right-1 h-4.5 w-4.5 rounded-full bg-emerald-500 flex items-center justify-center text-white border border-white shadow-sm">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-3 w-3">
                                      <path fillRule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.5 2.5a.75.75 0 001.137-.089l4-5.6z" clipRule="evenodd" />
                                    </svg>
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="mb-0.5 leading-snug text-black">{notif.content}</div>
                                <div className="text-[9px] font-mono text-black/30">
                                  {notif.createdAt ? new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ""}
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {user.isAdmin && (
                <button className="text-red-500/70 hover:text-red-500 transition-colors text-[10px]">
                  {t('admin')}
                </button>
              )}
              <div className="h-10 w-10 bg-editorial-dark rounded-full overflow-hidden border border-black/10 shadow-sm transition-transform hover:scale-105 cursor-pointer">
                <img src={user.photoURL} alt={user.displayName} className="h-full w-full object-cover" />
              </div>
              <button 
                onClick={onLogout}
                className="hover:text-black transition-all text-black/40 cursor-pointer"
              >
                {t('logout')}
              </button>
            </div>
          ) : (
            <button 
              onClick={onLogin}
              className="bg-black text-white px-6 py-2 rounded-full hover:bg-editorial-accent transition-all text-[11px] cursor-pointer"
            >
              {t('loginOrSignUp')}
            </button>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button 
          className="md:hidden p-2 text-gray-600 cursor-pointer"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="md:hidden border-t bg-white px-4 py-4 space-y-4"
        >
          <button className="flex w-full items-center gap-2 text-sm font-medium text-gray-600">
            <HomeIcon className="h-4 w-4" />
            {t('home')}
          </button>
          <button 
            onClick={toggleLanguage}
            className="flex w-full items-center gap-2 text-sm font-medium text-gray-600 cursor-pointer"
          >
            <Globe className="h-4 w-4" />
            {i18n.language === 'vi' ? t('english') : t('vietnamese')}
          </button>

          {user ? (
            <div className="pt-2 border-t border-editorial-text/10 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 bg-editorial-dark rounded-sm overflow-hidden">
                  <img src={user.photoURL} className="h-full w-full object-cover" alt="" />
                </div>
                <span className="font-serif italic font-bold">{user.displayName}</span>
              </div>

              {/* Mobile Notification Alert Status */}
              {notifications.length > 0 && (
                <div className="px-1 py-2 border-t border-b border-black/5 space-y-2">
                  <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-widest text-black/40">
                    <span>Recent Notifications ({unreadCount} unread)</span>
                    {unreadCount > 0 && (
                      <button 
                        onClick={onMarkAllRead} 
                        className="text-editorial-accent font-black normal-case cursor-pointer"
                      >
                        ReadAll
                      </button>
                    )}
                  </div>
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {notifications.slice(0, 5).map((notif: any) => (
                      <div 
                        key={notif._id || notif.id}
                        onClick={() => onMarkRead?.(notif._id || notif.id)}
                        className={cn(
                          "p-2.5 rounded text-[11px] leading-snug cursor-pointer flex gap-3.5 items-start transition-colors",
                          notif.isRead ? "bg-black/5 text-black/50" : "bg-editorial-stone/30 font-bold text-black border-l-2 border-editorial-accent"
                        )}
                      >
                        <div className="relative shrink-0 mt-0.5">
                          <img 
                            src={notif.sender?.photoURL || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&h=100&q=80"} 
                            alt={notif.sender?.displayName || "System"} 
                            referrerPolicy="no-referrer"
                            className="h-8 w-8 rounded-full object-cover border border-black/10 bg-editorial-stone/20"
                          />
                          {notif.type === 'like' && (
                            <div className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-rose-500 flex items-center justify-center text-white border border-white">
                              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-2 w-2">
                                <path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752 0 01-.704 0l-.003-.001z" />
                              </svg>
                            </div>
                          )}
                          {notif.type === 'comment' && (
                            <div className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-blue-500 flex items-center justify-center text-white border border-white">
                              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-2 w-2">
                                <path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 3.558-9.75 7.95 0 2.21 1.11 4.21 2.89 5.61a.75.75 0 01.27.76c-.14.73-.56 1.95-1.12 2.76a.75.75 0 00.91 1.15c1.68-.61 3.32-1.37 4.14-1.78a.75.75 0 01.52-.06C10.74 18.91 11.36 19 12 19c5.385 0 9.75-3.558 9.75-7.95S17.385 2.25 12 2.25z" clipRule="evenodd" />
                              </svg>
                            </div>
                          )}
                          {notif.type === 'approve' && (
                            <div className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-emerald-500 flex items-center justify-center text-white border border-white">
                              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-2.5 w-2.5">
                                <path fillRule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.5 2.5a.75.75 0 001.137-.089l4-5.6z" clipRule="evenodd" />
                              </svg>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 text-left">
                          <div className="mb-0.5 text-black">{notif.content}</div>
                          <div className="text-[9px] font-mono text-black/40">
                            {notif.createdAt ? new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ""}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button 
                onClick={onLogout}
                className="flex w-full items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-red-600 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                {t('logout')}
              </button>
            </div>
          ) : (
            <button 
              onClick={onLogin}
              className="w-full py-3 bg-editorial-text text-white text-[11px] font-bold uppercase tracking-widest hover:bg-editorial-accent transition-colors cursor-pointer"
            >
              {t('loginOrSignUp')}
            </button>
          )}
        </motion.div>
      )}
    </nav>
  );
};
