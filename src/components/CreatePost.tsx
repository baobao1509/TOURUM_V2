import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image as ImageIcon, Send, X } from 'lucide-react';
import { UserProfile, Post } from '../types';
import { createPost, updatePost, uploadImage, getTrendingTags } from '../services/api';
import { motion, AnimatePresence } from 'motion/react';

interface CreatePostProps {
  currentUser: UserProfile;
  editPost?: Post | null;
  onClose?: () => void;
  onSuccess?: () => void;
}

import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

interface CreatePostProps {
  currentUser: UserProfile;
  editPost?: Post | null;
  onClose?: () => void;
  onSuccess?: () => void;
}

const QUILL_MODULES = {
  toolbar: [
    [{ 'header': [1, 2, false] }],
    ['bold', 'italic', 'underline', 'strike', 'blockquote'],
    [{ 'list': 'ordered' }, { 'list': 'bullet' }],
    ['link'],
    ['clean']
  ],
};

export const CreatePost: React.FC<CreatePostProps> = ({ currentUser, editPost, onClose, onSuccess }) => {
  const { t } = useTranslation();
  const [title, setTitle] = React.useState(editPost?.title || '');
  const [content, setContent] = React.useState(editPost?.content || '');
  const [imageUrl, setImageUrl] = React.useState(editPost?.imageUrl || '');
  const [tags, setTags] = React.useState<string[]>(editPost?.tags || []);
  const [tagInputValue, setTagInputValue] = React.useState('');
  const [trendingTags, setTrendingTags] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    getTrendingTags().then(setTrendingTags).catch(console.error);
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const { url } = await uploadImage(file);
      setImageUrl(url);
    } catch (err) {
      console.error("Upload failed", err);
    } finally {
      setUploading(false);
    }
  };

  const handleTagInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value.endsWith(' ')) {
      const newTag = value.trim().replace(/^#/, '').toLowerCase();
      if (newTag) {
        if (!tags.includes(newTag)) {
          setTags([...tags, newTag]);
        }
        setTagInputValue('');
      } else {
        setTagInputValue('');
      }
    } else {
      setTagInputValue(value);
    }
  };

  const handleTagInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const newTag = tagInputValue.trim().replace(/^#/, '').toLowerCase();
      if (newTag) {
        if (!tags.includes(newTag)) {
          setTags([...tags, newTag]);
        }
        setTagInputValue('');
      }
    } else if (e.key === 'Backspace' && !tagInputValue && tags.length > 0) {
      setTags(tags.slice(0, -1));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !title.trim() || loading) return;

    setLoading(true);
    const finalTags = [...tags];
    if (tagInputValue.trim()) {
      const extraTag = tagInputValue.trim().replace(/^#/, '').toLowerCase();
      if (extraTag && !finalTags.includes(extraTag)) {
        finalTags.push(extraTag);
      }
    }
    
    try {
      if (editPost) {
        await updatePost(editPost.id, title, content, imageUrl, finalTags);
      } else {
        await createPost(title, content, imageUrl, finalTags);
      }
      setTitle('');
      setContent('');
      setImageUrl('');
      setTags([]);
      setTagInputValue('');
      onSuccess?.();
      onClose?.();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-black/5 p-10 rounded-3xl shadow-2xl relative">
      <div className="absolute top-6 right-6">
        {onClose && (
          <button onClick={onClose} className="p-2 text-black/20 hover:text-black transition-colors rounded-full hover:bg-gray-100">
            <X className="h-6 w-6" />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-8">
        <header className="border-b border-black/5 pb-6">
          <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-editorial-accent mb-2 block">{t('system_control')}</span>
          <h2 className="text-3xl font-serif font-black tracking-tight uppercase">{editPost ? t('editPost') : t('createPost')}</h2>
        </header>

        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-black/30">Headline</label>
            <input 
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your memory a title..."
              className="w-full bg-transparent border-b border-black/10 p-0 py-2 text-2xl font-serif font-bold focus:border-editorial-accent outline-none placeholder:text-black/5"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-black/30">{t('posts')}</label>
            <div className="rich-editor-modern">
               <ReactQuill 
                theme="snow"
                value={content}
                onChange={setContent}
                modules={QUILL_MODULES}
                className="bg-gray-50/50 rounded-2xl overflow-hidden border border-black/5 min-h-[200px]"
              />
            </div>
          </div>

          <div className="space-y-4">
            <label className="text-[10px] font-bold uppercase tracking-widest text-black/30">Visual Capture</label>
            <div className="flex flex-wrap gap-4 items-center">
              <input type="file" hidden ref={fileInputRef} onChange={handleFileChange} accept="image/*" />
              <button 
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-6 py-2 bg-gray-50 border border-black/5 rounded-full text-[10px] font-bold uppercase tracking-widest hover:border-black transition-all disabled:opacity-50"
              >
                <ImageIcon className="h-4 w-4 text-black/30" />
                {uploading ? 'Capturing...' : 'Attach Image'}
              </button>
              
              <AnimatePresence>
                {imageUrl && (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }} 
                    animate={{ opacity: 1, x: 0 }} 
                    className="flex items-center gap-2 bg-black text-white px-4 py-2 rounded-full text-[10px] font-bold"
                  >
                    Image Linked <button type="button" onClick={() => setImageUrl('')} className="ml-2 hover:text-editorial-accent"><X className="h-3 w-3" /></button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="space-y-4">
            <label className="text-[10px] font-bold uppercase tracking-widest text-black/30">Index Tags (separated by space)</label>
            <div className="flex flex-wrap gap-2 items-center p-3 bg-gray-50 border border-black/10 rounded-2xl min-h-[50px] transition-all focus-within:border-editorial-accent">
              {tags.map((tag, idx) => (
                <span key={idx} className="flex items-center gap-1.5 px-3 py-1 bg-black text-white text-[11px] font-bold rounded-full uppercase tracking-wider">
                  #{tag}
                  <button 
                    type="button" 
                    onClick={() => setTags(tags.filter((_, i) => i !== idx))}
                    className="text-white/60 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input 
                type="text"
                value={tagInputValue}
                onChange={handleTagInputChange}
                onKeyDown={handleTagInputKeyDown}
                placeholder={tags.length === 0 ? "Add tags (type word and press space)..." : "add more..."}
                className="flex-1 bg-transparent border-none p-1 text-sm font-serif italic outline-none placeholder:text-black/30 min-w-[150px]"
              />
            </div>
            {trendingTags.length > 0 && (
              <div className="flex flex-wrap gap-2 items-center pt-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-black/30 mr-1">Trending:</span>
                {trendingTags.map(tag => (
                  <button 
                    key={tag}
                    type="button"
                    onClick={() => {
                      const tagClean = tag.toLowerCase();
                      if (!tags.includes(tagClean)) {
                        setTags([...tags, tagClean]);
                      }
                    }}
                    className="text-[9px] font-bold uppercase tracking-widest bg-gray-50 border border-black/5 hover:border-editorial-accent hover:text-editorial-accent px-2.5 py-1 rounded-full text-black/50 transition-all cursor-pointer"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-10 items-center pt-10 border-t border-black/5">
             {onClose && (
               <button type="button" onClick={onClose} className="text-[10px] font-bold uppercase tracking-widest text-black/30 hover:text-black transition-colors">{t('cancel')}</button>
             )}
             <button 
              type="submit"
              disabled={!content.trim() || !title.trim() || loading}
              className="bg-black text-white px-10 py-3 rounded-full text-[11px] font-bold uppercase tracking-widest hover:bg-editorial-accent transition-all shadow-xl disabled:opacity-10"
            >
              {loading ? '...' : (editPost ? t('save') : 'Publish to Archives')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
