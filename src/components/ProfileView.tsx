import React from 'react';
import { useTranslation } from 'react-i18next';
import { UserProfile, Post } from '../types';
import { updateProfile, toggleFollow, uploadImage, getIsFollowing } from '../services/api';
import { Edit, Camera, Link as LinkIcon, Calendar, Users, MapPin, X } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

interface ProfileViewProps {
  profile: UserProfile;
  currentUser: UserProfile | null;
  onUpdate?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({ profile, currentUser, onUpdate }) => {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = React.useState(false);
  const [editBio, setEditBio] = React.useState(profile.bio);
  const [editDisplayName, setEditDisplayName] = React.useState(profile.displayName);
  const [isFollowing, setIsFollowing] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const isOwnProfile = !!(
    currentUser &&
    profile &&
    (currentUser.id === profile.id ||
     currentUser.id === profile._id ||
     currentUser._id === profile.id ||
     currentUser._id === profile._id)
  );

  React.useEffect(() => {
    const checkFollowStatus = async () => {
      if (!currentUser || isOwnProfile || !profile) return;
      try {
        const uId = profile._id || profile.id || profile.uid;
        if (uId) {
          const res = await getIsFollowing(uId);
          setIsFollowing(res.following);
        }
      } catch (err) {
        console.error("Failed to check follow status:", err);
      }
    };
    checkFollowStatus();
  }, [profile, currentUser, isOwnProfile]);

  const handleSaveProfile = async () => {
    await updateProfile({ bio: editBio, displayName: editDisplayName });
    setIsEditing(false);
    onUpdate?.();
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const { url } = await uploadImage(file);
      await updateProfile({ photoURL: url });
      onUpdate?.();
    } catch (err) {
      console.error(err);
      alert("Profile picture upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleFollow = async () => {
    if (!currentUser || isOwnProfile) return;
    setIsFollowing(!isFollowing);
    await toggleFollow(profile._id || profile.id || profile.uid!);
    onUpdate?.();
  };

  return (
    <div className="bg-white rounded-3xl border border-black/5 overflow-hidden mb-12 shadow-2xl">
      <div className="h-48 bg-editorial-dark overflow-hidden relative">
        <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/asfalt-light.png')]"></div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
      </div>
      <div className="px-10 pb-16">
        <div className="flex flex-col items-center text-center -mt-24 mb-10 relative z-10">
          <div className="relative group">
            <div className="h-40 w-40 bg-white rounded-full p-2 flex items-center justify-center overflow-hidden mb-8 shadow-2xl border border-black/5">
              <img src={profile.photoURL} alt={profile.displayName} className="h-full w-full object-cover rounded-full transition-transform group-hover:scale-110 duration-500" />
              {uploading && (
                <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center">
                  <div className="h-6 w-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>
            {isOwnProfile && (
              <>
                <input 
                  type="file" 
                  hidden 
                  ref={fileInputRef} 
                  onChange={handleImageUpload} 
                  accept="image/*"
                />
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-10 right-2 bg-white text-black p-3 rounded-full border border-black/5 shadow-xl hover:bg-black hover:text-white transition-all transform hover:scale-110 active:scale-95"
                  title="Update portrait"
                >
                  <Camera className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
          
          <h1 className="text-4xl lg:text-6xl font-serif font-black tracking-tight text-black mb-2">{profile.displayName}</h1>
          <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-black/30 mb-8">{profile.email}</p>

          <div className="flex gap-16 mb-12">
            <div className="text-center group cursor-default">
              <span className="block text-3xl font-serif font-black text-black group-hover:text-editorial-accent transition-colors">{profile.followersCount || 0}</span>
              <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-black/20">{t('followers')}</span>
            </div>
            <div className="text-center group cursor-default">
              <span className="block text-3xl font-serif font-black text-black group-hover:text-editorial-accent transition-colors">{profile.followingCount || 0}</span>
              <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-black/20">{t('following')}</span>
            </div>
          </div>
          
          <div className="w-full max-w-lg space-y-6">
            <span className="text-[9px] font-bold uppercase tracking-[0.4em] text-editorial-accent">{t('bio')}</span>
            {isEditing ? (
              <div className="space-y-6 text-left">
                <div className="space-y-2">
                   <label className="text-[10px] font-bold uppercase tracking-widest text-black/30 block ml-1">Identity</label>
                   <input 
                    type="text"
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    className="w-full bg-gray-50 border border-black/5 rounded-2xl px-6 py-3 text-lg font-serif outline-none focus:border-editorial-accent transition-all shadow-sm"
                   />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-black/30 block ml-1">{t('bio')}</label>
                  <textarea 
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full bg-gray-50 border border-black/5 rounded-2xl px-6 py-4 text-lg font-serif focus:border-editorial-accent outline-none min-h-[140px] resize-none transition-all shadow-sm"
                  />
                </div>
                <div className="flex justify-center gap-8 pt-4">
                  <button onClick={() => setIsEditing(false)} className="text-[10px] font-bold uppercase tracking-widest text-black/30 hover:text-black transition-colors">{t('cancel')}</button>
                  <button onClick={handleSaveProfile} className="px-10 py-3 bg-black text-white rounded-full text-[11px] font-bold uppercase tracking-widest hover:bg-editorial-accent hover:scale-105 active:scale-95 transition-all shadow-xl">{t('save')}</button>
                </div>
              </div>
            ) : (
              <p className="text-black/80 font-serif italic text-xl leading-relaxed px-4">
                "{profile.bio}"
              </p>
            )}
            
            <div className="pt-10">
              {isOwnProfile ? (
                 <button 
                  onClick={() => setIsEditing(!isEditing)}
                  className="w-full max-w-xs py-3.5 bg-black text-white rounded-full text-[11px] font-bold uppercase tracking-widest hover:bg-editorial-accent hover:shadow-2xl transition-all active:scale-95 shadow-xl"
                >
                  Edit Identity
                </button>
              ) : (
                currentUser && (
                  <button 
                    onClick={handleFollow}
                    className={cn(
                      "w-full max-w-xs py-3.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all shadow-xl active:scale-95",
                      isFollowing 
                        ? "bg-gray-100 text-black/40" 
                        : "bg-black text-white hover:bg-editorial-accent"
                    )}
                  >
                    {isFollowing ? t('unfollow') : t('follow')}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
