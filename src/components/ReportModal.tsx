import React from 'react';
import { useTranslation } from 'react-i18next';
import { X, ShieldAlert, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  postTitle?: string;
}

export const ReportModal: React.FC<ReportModalProps> = ({ isOpen, onClose, onSubmit, postTitle }) => {
  const { t } = useTranslation();
  const [selectedReason, setSelectedReason] = React.useState('');
  const [detailReason, setDetailReason] = React.useState('');
  const [error, setError] = React.useState('');

  const PRESET_REASONS = [
    { id: 'offensive', label: t('reason_offensive') || 'Offensive / NSFW / Violence' },
    { id: 'spam', label: t('reason_spam') || 'Spam / Duplicate / Promo' },
    { id: 'harassment', label: t('reason_harassment') || 'Harassment / Hate Speech / Bullying' },
    { id: 'misinformation', label: t('reason_misinformation') || 'Misinformation / Scam' },
    { id: 'other', label: t('reason_other') || 'Other issues...' },
  ];

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedReason) {
      setError(t('select_reason_required') || 'Vui lòng chọn lý do báo cáo bài viết.');
      return;
    }

    let finalReason = '';
    const preset = PRESET_REASONS.find(r => r.id === selectedReason);
    if (selectedReason === 'other') {
      if (!detailReason.trim()) {
        setError(t('specify_reason_required') || 'Vui lòng ghi rõ lý do (Bắt buộc)');
        return;
      }
      finalReason = `${t('reason_other') || 'Lý do khác'}: ${detailReason.trim()}`;
    } else {
      finalReason = preset ? preset.label : selectedReason;
      if (detailReason.trim()) {
        finalReason += ` (${detailReason.trim()})`;
      }
    }

    onSubmit(finalReason);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          {/* Modal Content */}
          <motion.div
            initial={{ scale: 0.95, y: 15, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 15, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative w-full max-w-xl bg-white rounded-3xl border-2 border-black p-6 md:p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] z-10 overflow-hidden"
          >
            {/* Header branding */}
            <div className="absolute top-0 left-0 right-0 h-2 bg-red-500"></div>

            <div className="flex justify-between items-start mb-6 pt-2">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-red-50 rounded-full border border-red-200">
                  <ShieldAlert className="h-6 w-6 text-red-500" />
                </div>
                <div>
                  <h3 className="text-xl font-serif font-black tracking-tight text-black">{t('report_post') || 'Báo cáo bài viết'}</h3>
                  {postTitle && (
                    <p className="text-xs text-black/50 font-serif italic line-clamp-1 mt-0.5">{t('journal_entry') || 'Tiêu đề'}: {postTitle}</p>
                  )}
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-black/40 hover:text-black hover:bg-gray-100 rounded-full border border-transparent hover:border-black/10 transition-all cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-6">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-bold rounded-xl flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-black/30 block ml-1">{t('reason') || 'Lý do chính'}</span>
                <div className="space-y-2">
                  {PRESET_REASONS.map((reason) => (
                    <label
                      key={reason.id}
                      className={`flex items-center gap-3 p-3.5 bg-gray-50 border-2 rounded-2xl cursor-pointer transition-all ${
                        selectedReason === reason.id
                          ? 'border-red-500 bg-red-50/20 shadow-sm'
                          : 'border-black/10 hover:border-black'
                      }`}
                    >
                      <input
                        type="radio"
                        name="reportReason"
                        value={reason.id}
                        checked={selectedReason === reason.id}
                        onChange={() => {
                          setSelectedReason(reason.id);
                          setError('');
                        }}
                        className="accent-red-500 h-4.5 w-4.5 shrink-0"
                      />
                      <span className="text-sm font-serif text-black">{reason.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-black/30 block ml-1">
                  {selectedReason === 'other' ? (t('specify_reason_required') || 'Vui lòng ghi rõ lý do') : (t('additional_context') || 'Chi tiết bổ sung')}
                </span>
                <textarea
                  value={detailReason}
                  onChange={(e) => {
                    setDetailReason(e.target.value);
                    if (error && selectedReason === 'other') setError('');
                  }}
                  placeholder="Cung cấp thêm ngữ cảnh cho kiểm duyệt viên..."
                  className="w-full bg-gray-50 border-2 border-black/10 rounded-2xl px-4 py-3 text-sm font-serif focus:border-red-500 outline-none min-h-[100px] resize-none transition-all focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-4 pt-4 border-t border-black/5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-3 border-2 border-black text-black font-bold uppercase tracking-widest text-[10px] rounded-full hover:bg-gray-100 transition-all cursor-pointer"
                >
                  {t('cancel') || 'Hủy'}
                </button>
                <button
                  type="submit"
                  className="px-8 py-3 bg-red-500 border-2 border-black text-white font-bold uppercase tracking-widest text-[10px] rounded-full hover:bg-black transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-0.5 hover:translate-y-0.5 cursor-pointer"
                >
                  {t('report_post') || 'Gửi báo cáo'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
