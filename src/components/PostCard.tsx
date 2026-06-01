import React from 'react';
import { useTranslation } from 'react-i18next';
import { Heart, MessageCircle, MoreVertical, Trash2, ShieldAlert, Edit, User as UserIcon, Send } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { vi, enUS } from 'date-fns/locale';
import { Post, UserProfile, Comment as CommentType } from '../types';
import { toggleLike, deletePost, addComment, reportPost, toggleFollow, getComments, getIsFollowing } from '../services/api';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { ReportModal } from './ReportModal';

interface PostCardProps {
  post: Post;
  currentUser: UserProfile | null;
  isDetail?: boolean;
  onEdit?: (post: Post) => void;
  onAuthorClick?: (authorId: string) => void;
  onPostClick?: (post: Post) => void;
  onTagClick?: (tag: string) => void;
  onPostUpdate?: (postId: string, update: Partial<Post>) => void;
}

export const PostCard: React.FC<PostCardProps> = ({ post, currentUser, isDetail, onEdit, onAuthorClick, onPostClick, onTagClick, onPostUpdate }) => {
  const { t, i18n } = useTranslation();
  const [isLiked, setIsLiked] = React.useState(false);
  const [likesCount, setLikesCount] = React.useState(post.likesCount || 0);
  const [commentsCount, setCommentsCount] = React.useState(post.commentsCount || 0);
  const [isCommentsOpen, setIsCommentsOpen] = React.useState(isDetail);
  const [comments, setComments] = React.useState<CommentType[]>([]);
  const [newComment, setNewComment] = React.useState('');
  const [isOptionsOpen, setIsOptionsOpen] = React.useState(false);
  const [isFollowing, setIsFollowing] = React.useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = React.useState(false);

  const dateLocale = i18n.language === 'vi' ? vi : enUS;

  const authorId = post.author?._id || post.author?.id || (typeof post.author === 'string' ? post.author : '');
  const isOwnPost = !!(currentUser && (currentUser.id === authorId || currentUser._id === authorId));

  React.useEffect(() => {
    setLikesCount(post.likesCount || 0);
    setCommentsCount(post.commentsCount || 0);
    setIsLiked(!!post.isLiked);
  }, [post.likesCount, post.commentsCount, post.isLiked]);

  React.useEffect(() => {
    const checkFollowStatus = async () => {
      const authorId = post.author?._id || post.author?.id || (typeof post.author === 'string' ? post.author : '');
      if (!currentUser || !authorId || currentUser.id === authorId) return;
      try {
        const res = await getIsFollowing(authorId);
        setIsFollowing(res.following);
      } catch (err) {
        console.error("Failed to fetch author follow state:", err);
      }
    };
    if (isDetail) {
      checkFollowStatus();
    }
  }, [isDetail, currentUser, post.author]);

  React.useEffect(() => {
    const pId = post.id || (post as any)._id;
    if (!isCommentsOpen || !pId) return;
    getComments(pId).then(setComments).catch(console.error);
  }, [isCommentsOpen, post.id, (post as any)._id]);

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const pId = post.id || (post as any)._id;
    if (!currentUser || !pId) return;
    
    // Optimistic Update
    const wasLiked = isLiked;
    const nextLiked = !wasLiked;
    const nextCount = wasLiked ? Math.max(0, likesCount - 1) : likesCount + 1;
    
    setIsLiked(nextLiked);
    setLikesCount(nextCount);
    
    if (onPostUpdate) {
      onPostUpdate(pId, { isLiked: nextLiked, likesCount: nextCount });
    }

    try {
      const res = await toggleLike(pId);
      setIsLiked(res.liked);
      const confirmedCount = res.liked 
        ? (wasLiked ? likesCount : likesCount + 1) 
        : (wasLiked ? likesCount - 1 : likesCount);
      const safeConfirmedCount = Math.max(0, confirmedCount);
      setLikesCount(safeConfirmedCount);
      
      if (onPostUpdate) {
        onPostUpdate(pId, { isLiked: res.liked, likesCount: safeConfirmedCount });
      }
    } catch (err) { 
      console.error(err); 
      // Revert on error
      setIsLiked(wasLiked);
      setLikesCount(likesCount);
      if (onPostUpdate) {
        onPostUpdate(pId, { isLiked: wasLiked, likesCount: likesCount });
      }
    }
  };

  const handleFollow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser || currentUser.id === (post.author._id || post.author)) return;
    try {
      const res = await toggleFollow(post.author._id || post.author);
      setIsFollowing(res.following);
    } catch (err) { console.error(err); }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const pId = post.id || (post as any)._id;
    if (!pId) return;
    if (window.confirm(t('confirm_delete'))) {
      await deletePost(pId);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const pId = post.id || (post as any)._id;
    if (!currentUser || !newComment.trim() || !pId) return;
    try {
      await addComment(pId, newComment.trim());
      setNewComment('');
      const nextCommentsCount = commentsCount + 1;
      setCommentsCount(nextCommentsCount);
      if (onPostUpdate) {
        onPostUpdate(pId, { commentsCount: nextCommentsCount });
      }
      getComments(pId).then(setComments).catch(console.error);
    } catch (err) { console.error(err); }
  };

  const handleReport = (e: React.MouseEvent) => {
    e.stopPropagation();
    const pId = post.id || (post as any)._id;
    if (!currentUser || !pId) return;
    if (isOwnPost) {
      alert("Bạn không thể báo cáo bài viết của chính mình.");
      return;
    }
    setIsReportModalOpen(true);
  };

  const handleReportSubmit = async (reason: string) => {
    const pId = post.id || (post as any)._id;
    if (!pId) return;
    try {
      await reportPost(pId, reason);
      setIsReportModalOpen(false);
      alert(t('reported') || "Cảm ơn bạn đã báo cáo. Chúng tôi sẽ sớm xem xét bài xử lý.");
    } catch (err) {
      console.error(err);
      alert("Đã xảy ra lỗi khi gửi báo cáo.");
    }
  };

  if (!isDetail) {
    return (
      <>
      <motion.div 
        layout
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => onPostClick?.(post)}
        className="cursor-pointer group mb-12 bg-white border-2 border-black p-6 md:p-8 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,0.05)] hover:shadow-[12px_12px_0px_0px_rgba(0,0,0,0.08)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-2 h-full bg-editorial-accent opacity-0 group-hover:opacity-100 transition-opacity"></div>
        
        <div className="flex flex-col md:flex-row gap-8 items-stretch">
          {post.imageUrl && (
            <div className="w-full md:w-[240px] aspect-[4/3] md:aspect-[3/4] bg-editorial-stone rounded-2xl overflow-hidden shadow-md group-hover:shadow-lg transition-all duration-500 flex-shrink-0 border border-black/10">
              <img src={post.imageUrl} alt="" className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-750 group-hover:scale-105" />
            </div>
          )}
          <div className="flex-1 flex flex-col justify-between pt-1">
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className="px-2.5 py-0.5 bg-black text-white rounded text-[8px] font-black uppercase tracking-[0.15em]">Dispatch #{(post.id || (post as any)._id || "").slice(-4)}</span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-black/50">
                  {post.createdAt ? formatDistanceToNow(new Date(post.createdAt), { locale: dateLocale }) : '...'}
                </span>
                {post.reportsCount > 0 && (
                  <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-[8px] font-bold uppercase tracking-wider flex items-center gap-1">
                    <ShieldAlert className="h-2.5 w-2.5 text-red-700" />
                    {post.reportsCount} Violations
                  </span>
                )}
                {post.isApproved === false && (
                  <span className="px-2.5 py-0.5 bg-amber-50 text-amber-600 border border-amber-200/50 rounded text-[8px] font-bold uppercase tracking-widest font-mono">
                    Awaiting Review
                  </span>
                )}
              </div>
              <h3 className="text-2xl md:text-4xl font-serif font-black tracking-tight text-editorial-text leading-tight group-hover:text-editorial-accent transition-colors mb-4">
                {post.title}
              </h3>
              {post.tags && post.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-6">
                  {post.tags.map(tag => (
                    <button 
                      key={tag} 
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        onTagClick?.(tag); 
                      }}
                      className="text-[9px] font-bold uppercase tracking-wider bg-gray-100/80 hover:bg-black hover:text-white text-black/60 px-2 py-0.5 rounded transition-all"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            <div className="flex items-center justify-between pt-4 border-t border-black/5 mt-4">
              <div className="flex items-center gap-3">
                <img src={post.authorPhoto || post.author?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(post.authorName || post.author?.displayName || 'User')}`} alt="" className="h-7 w-7 object-cover rounded-full border border-black/10 filter grayscale" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-black/60 italic">By {post.authorName || post.author?.displayName}</span>
              </div>
              
              <div className="flex items-center gap-4 text-black/55 text-[10px] font-bold uppercase tracking-widest bg-gray-100/50 px-3 py-1.5 rounded-full border border-black/10 shadow-sm">
                <span className="flex items-center gap-1"><Heart className="h-3.5 w-3.5 fill-current text-editorial-accent/70" /> {likesCount}</span>
                <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5 text-black/40" /> {commentsCount}</span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
      <ReportModal 
        isOpen={isReportModalOpen} 
        onClose={() => setIsReportModalOpen(false)} 
        onSubmit={handleReportSubmit} 
        postTitle={post.title}
      />
      </>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-3xl border-2 border-black overflow-hidden mb-12 shadow-[8px_8px_0px_0px_rgba(0,0,0,0.08)]"
    >
      {/* Detail Header */}
      <div className="p-8 border-b-2 border-black flex justify-between items-center bg-editorial-bg/30">
        <div className="flex items-center gap-4">
          <button onClick={(e) => { e.stopPropagation(); onAuthorClick?.(post.author._id || post.author); }}>
            <img src={post.authorPhoto || post.author?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(post.authorName || post.author?.displayName || 'User')}`} className="h-12 w-12 rounded-full border border-black/20 object-cover" alt="" />
          </button>
          <div>
            <button onClick={(e) => { e.stopPropagation(); onAuthorClick?.(post.author._id || post.author); }} className="text-xl font-serif font-black hover:text-editorial-accent transition-colors">
              {post.authorName || post.author?.displayName}
            </button>
            <div className="flex items-center gap-4 text-[10px] uppercase font-bold tracking-widest text-black/40 flex-wrap">
               <span>{post.createdAt ? formatDistanceToNow(new Date(post.createdAt), { addSuffix: true, locale: dateLocale }) : '...'}</span>
               {currentUser && currentUser.id !== (post.author._id || post.author) && (
                <button onClick={handleFollow} className="text-editorial-accent hover:underline decoration-1 underline-offset-4">{isFollowing ? t('unfollow') : t('follow')}</button>
               )}
               {post.isApproved === false && (
                <span className="px-2 py-0.5 bg-amber-50 text-amber-600 border border-amber-200/50 rounded text-[8px] font-bold uppercase tracking-widest font-mono shrink-0">
                  Awaiting Staff Approval
                </span>
               )}
            </div>
          </div>
        </div>
        
        <div className="relative">
          <button onClick={() => setIsOptionsOpen(!isOptionsOpen)} className="p-2 text-black/40 hover:text-black transition-colors">
            <MoreVertical className="h-5 w-5" />
          </button>
          <AnimatePresence>
            {isOptionsOpen && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                exit={{ opacity: 0, y: 10 }}
                className="absolute right-0 mt-4 w-56 bg-white border-2 border-black shadow-xl rounded-2xl z-20 py-3"
              >
                {(currentUser?.id === (post.author._id || post.author)) && (
                  <button onClick={(e) => { e.stopPropagation(); onEdit?.(post); setIsOptionsOpen(false); }} className="w-full text-left px-5 py-3 text-[11px] font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-colors">{t('editPost')}</button>
                )}
                {(currentUser?.id === (post.author._id || post.author) || currentUser?.isAdmin || currentUser?.isStaff) && (
                  <button onClick={handleDelete} className="w-full text-left px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-red-500 hover:bg-red-500 hover:text-white transition-colors">{t('deletePost')}</button>
                )}
                {!isOwnPost && (
                  <button onClick={handleReport} className="w-full text-left px-5 py-3 text-[11px] font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-colors">{t('report')}</button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="p-8 lg:p-16 bg-white">
        <h1 className="text-4xl lg:text-7xl font-serif font-black tracking-tighter leading-none mb-12 text-black">{post.title}</h1>
        
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-4 mb-12 border-b-2 border-black/5 pb-8">
            {post.tags.map(tag => (
              <button 
                key={tag} 
                onClick={(e) => { 
                  e.stopPropagation(); 
                  onTagClick?.(tag); 
                }}
                className="text-[10px] font-black uppercase tracking-widest text-editorial-accent hover:text-black hover:bg-gray-100 px-3 py-1.5 border border-black/10 rounded-full transition-colors"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        {post.imageUrl && (
          <div className="mb-16 -mx-8 lg:-mx-16 border-t-2 border-b-2 border-black shadow-lg">
            <img src={post.imageUrl} className="w-full max-h-[800px] object-cover" alt="" />
          </div>
        )}

        <div 
          className="prose prose-xl max-w-none font-serif text-black/80 leading-relaxed selection:bg-editorial-accent/20"
          dangerouslySetInnerHTML={{ __html: post.content }}
        />
        
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-6 mt-20 pt-10 border-t-2 border-black/5">
          <button 
            onClick={handleLike}
            className={cn(
              "flex items-center justify-center gap-4 text-[11px] font-bold uppercase tracking-widest transition-all py-4 px-10 rounded-full border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-1 hover:translate-y-1",
              isLiked ? "bg-editorial-accent text-white" : "bg-white text-black hover:bg-black hover:text-white"
            )}
          >
            <Heart className={cn("h-4 w-4", isLiked && "fill-current")} />
            <span>{likesCount} Appreciations</span>
          </button>

          {currentUser && !isOwnPost && (
            <button 
              onClick={handleReport}
              className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest bg-red-50 hover:bg-red-500 hover:text-white text-red-600 transition-all py-4 px-8 rounded-full border-2 border-red-200 shadow-[4px_4px_0px_0px_rgba(239,68,68,0.2)] hover:shadow-none"
            >
              <ShieldAlert className="h-4 w-4 text-red-500 group-hover:text-white" />
              <span>{t('report') || 'Report Post'}</span>
            </button>
          )}
        </div>
      </div>
      
      {/* Post Stats & Actions */}
      <div className="px-8 py-6 bg-editorial-stone/10 border-t-2 border-black/10 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-10">
          <button 
            onClick={handleLike}
            className={cn(
              "flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest transition-colors py-1 px-3 border border-black/10 rounded-full bg-white hover:border-editorial-accent",
              isLiked ? "text-editorial-accent border-editorial-accent/20 bg-editorial-accent/5" : "text-black/50 hover:text-black"
            )}
          >
            <Heart className={cn("h-4.5 w-4.5", isLiked && "fill-current text-editorial-accent")} />
            <span className="font-bold">{likesCount}</span>
          </button>
          
          <button 
            onClick={() => setIsCommentsOpen(!isCommentsOpen)}
            className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-black/50 hover:text-black transition-colors py-1 px-3 border border-black/10 rounded-full bg-white"
          >
            <MessageCircle className="h-4.5 w-4.5" />
            <span className="font-bold">{commentsCount} Responses</span>
          </button>
        </div>

        {currentUser && !isOwnPost && (
          <button 
            onClick={handleReport}
            className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-red-500 hover:text-red-700 bg-red-50 border border-red-100 transition-all py-1.5 px-4 rounded-full cursor-pointer"
          >
            <ShieldAlert className="h-4 w-4 text-red-500" />
            <span>{t('report') || 'Report'}</span>
          </button>
        )}
      </div>

      {/* Comments Section */}
      <AnimatePresence>
        {isCommentsOpen && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-black/5 bg-gray-50/30"
          >
            <div className="p-8 space-y-8">
              {currentUser && (
                <form onSubmit={handleAddComment} className="flex gap-4 mb-4">
                  <div className="h-10 w-10 rounded-full overflow-hidden flex-shrink-0 border border-black/10">
                    <img src={currentUser.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(currentUser.displayName || 'User')}`} alt="" className="h-full w-full object-cover" />
                  </div>
                  <div className="relative flex-1">
                    <input 
                      type="text"
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder={t('comment')}
                      className="w-full bg-white border border-black/5 rounded-2xl px-5 py-2.5 text-sm font-serif focus:outline-none focus:border-editorial-accent pr-12 shadow-sm"
                    />
                    <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-black/20 hover:text-editorial-accent transition-colors">
                      <Send className="h-5 w-5" />
                    </button>
                  </div>
                </form>
              )}
              
              <div className="space-y-6 max-h-[500px] overflow-y-auto pr-4 custom-scrollbar">
                {comments.map((comment) => (
                  <div key={comment.id} className="flex gap-4 group">
                    <div className="h-8 w-8 rounded-full overflow-hidden flex-shrink-0 bg-editorial-stone border border-black/5">
                      <img src={(comment as any).author?.photoURL || comment.authorPhoto || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent((comment as any).author?.displayName || comment.authorName || 'User')}`} alt="" className="h-full w-full object-cover grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all" />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-baseline mb-1">
                        <span className="font-serif font-black text-sm text-black">{(comment as any).author?.displayName || comment.authorName}</span>
                        <span className="text-[9px] font-medium uppercase tracking-widest text-black/20">
                          {comment.createdAt ? formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true, locale: dateLocale }) : '...'}
                        </span>
                      </div>
                      <p className="text-sm font-serif text-black/60 leading-relaxed">{comment.content}</p>
                    </div>
                  </div>
                ))}
                {comments.length === 0 && (
                  <p className="text-center text-[10px] uppercase font-bold tracking-widest text-black/20 py-8 italic">Silence in the archives</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <ReportModal 
        isOpen={isReportModalOpen} 
        onClose={() => setIsReportModalOpen(false)} 
        onSubmit={handleReportSubmit} 
        postTitle={post.title}
      />
    </motion.div>
  );
};

