import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/utils';
import { Navbar } from './Navbar';

interface LayoutProps {
  children: React.ReactNode;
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

export const Layout: React.FC<LayoutProps> = ({ 
  children, 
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
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-editorial-bg font-sans selection:bg-editorial-accent/20 selection:text-editorial-text selection:font-bold">
      <Navbar 
        user={user} 
        onLogin={onLogin} 
        onLogout={onLogout}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkRead={onMarkRead}
        onMarkAllRead={onMarkAllRead}
        isNotificationsOpen={isNotificationsOpen}
        setIsNotificationsOpen={setIsNotificationsOpen}
      />
      <main className="mx-auto max-w-7xl px-6 py-16 relative">
        {children}
      </main>
      <footer className="mt-40 border-t border-black/5 py-24 bg-white">
        <div className="mx-auto max-w-7xl px-6 flex flex-col md:flex-row justify-between items-start gap-12">
          <div className="flex flex-col">
            <h2 className="text-3xl font-serif font-black mb-1 text-black tracking-tight">{t('app_name')}.</h2>
            <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-editorial-accent">{t('travelers_journal')}</p>
          </div>
          <div className="flex flex-col items-end gap-6 text-right">
             <p className="text-[11px] font-medium uppercase tracking-widest text-black/30 max-w-xs leading-relaxed">
              {t('footer_copyright', { year: new Date().getFullYear() })}
              <span className="block mt-1 font-serif italic text-black/20">"A collection of memories, curated for the modern wanderer."</span>
            </p>
            <div className="flex gap-1">
               {[...Array(5)].map((_, i) => (
                 <div key={i} className={cn("h-1 w-8", i === 0 ? "bg-editorial-accent" : "bg-black/5")}></div>
               ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
