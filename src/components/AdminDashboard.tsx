import React from 'react';
import { useTranslation } from 'react-i18next';
import { Users as UsersIcon, FileText, AlertTriangle, Trash2, ShieldCheck, Mail, Calendar, UserPlus, Edit2, X, Check } from 'lucide-react';
import { getAdminUsers, getAdminPosts, getAdminReports, deleteAdminUser, deletePost, dismissAdminReport, updateUserRole, adminCreateUser, adminUpdateUser, approvePost } from '../services/api';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { format } from 'date-fns';
import { PostCard } from './PostCard';

interface AdminDashboardProps {
  currentUser?: any;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ currentUser }) => {
  const { t } = useTranslation();
  const isStaffOnly = currentUser?.isStaff && !currentUser?.isAdmin;
  const [tab, setTab] = React.useState<'users' | 'posts' | 'reports'>(isStaffOnly ? 'reports' : 'users');
  const [users, setUsers] = React.useState<any[]>([]);
  const [posts, setPosts] = React.useState<any[]>([]);
  const [reports, setReports] = React.useState<any[]>([]);
  const [selectedReport, setSelectedReport] = React.useState<any | null>(null);
  const [loading, setLoading] = React.useState(true);

  // Modals and form states for user management (Admin endpoints)
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [showEditModal, setShowEditModal] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<any | null>(null);

  const [newName, setNewName] = React.useState('');
  const [newEmail, setNewEmail] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [newRole, setNewRole] = React.useState<'user' | 'staff' | 'admin'>('user');

  const [editName, setEditName] = React.useState('');
  const [editEmail, setEditEmail] = React.useState('');
  const [editRole, setEditRole] = React.useState<'user' | 'staff' | 'admin'>('user');

  const [formError, setFormError] = React.useState('');

  const submitAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!newName || !newEmail || !newPassword) {
      setFormError('All fields are required.');
      return;
    }
    try {
      const created = await adminCreateUser({ displayName: newName, email: newEmail, password: newPassword, role: newRole });
      setUsers([created, ...users]);
      setShowAddModal(false);
      // Reset
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('user');
    } catch (err: any) {
      setFormError(err.message || 'Failed to create user');
    }
  };

  const handleEditClick = (u: any) => {
    setEditingUser(u);
    setEditName(u.displayName || '');
    setEditEmail(u.email || '');
    setEditRole(u.isAdmin ? 'admin' : (u.isStaff ? 'staff' : 'user'));
    setFormError('');
    setShowEditModal(true);
  };

  const submitEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!editingUser) return;
    try {
      const updated = await adminUpdateUser(editingUser._id, { displayName: editName, email: editEmail, role: editRole });
      setUsers(users.map(u => u._id === editingUser._id ? { ...u, displayName: updated.displayName, email: updated.email, isAdmin: updated.isAdmin, isStaff: updated.isStaff } : u));
      setShowEditModal(false);
      setEditingUser(null);
    } catch (err: any) {
      setFormError(err.message || 'Failed to update user');
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (tab === 'users' && !isStaffOnly) setUsers(await getAdminUsers());
      if (tab === 'posts') setPosts(await getAdminPosts());
      if (tab === 'reports') setReports(await getAdminReports());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    setSelectedReport(null);
    fetchData();
  }, [tab]);

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm("Are you sure? This will delete the user and all their posts.")) return;
    try {
      await deleteAdminUser(userId);
      setUsers(users.filter(u => u._id !== userId));
    } catch (err) { console.error(err); }
  };

  const handleDeletePost = async (postId: string, bypassConfirm = false) => {
    if (!bypassConfirm && !window.confirm("Delete this post?")) return;
    try {
      await deletePost(postId);
      setPosts(posts.filter(p => {
        const pId = p._id || p.id;
        return String(pId) !== String(postId);
      }));
      setReports(reports.filter(r => {
        const rPostId = r.post?._id || r.post?.id || (typeof r.post === 'string' ? r.post : '');
        return String(rPostId) !== String(postId);
      }));
    } catch (err) { console.error(err); }
  };

  const handleApprovePost = async (postId: string) => {
    try {
      await approvePost(postId);
      setPosts(posts.map(p => {
        const pId = p._id || p.id;
        if (String(pId) === String(postId)) {
          return { ...p, isApproved: true };
        }
        return p;
      }));
    } catch (err) {
      console.error("Failed to approve post", err);
    }
  };

  const handleDismissReport = async (reportId: string) => {
    try {
      await dismissAdminReport(reportId);
      setReports(reports.filter(r => r._id !== reportId));
    } catch (err) { console.error(err); }
  };

  return (
    <div className="bg-editorial-bg min-h-screen">
      <div className="max-w-7xl mx-auto px-6 py-12">
        <header className="mb-16 flex flex-col md:flex-row justify-between items-end gap-10">
          <div className="space-y-4">
            <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-editorial-accent">{isStaffOnly ? "Staff Desk" : t('system_control')}</span>
            <h1 className="text-5xl lg:text-7xl font-serif font-black tracking-tighter uppercase leading-none">{isStaffOnly ? "Moderation" : t('bureau')}</h1>
          </div>
          <div className="flex bg-gray-100 p-1 rounded-full flex-wrap gap-1 md:gap-0">
            {!isStaffOnly && (
              <TabButton active={tab === 'users'} onClick={() => setTab('users')} icon={<UsersIcon className="h-4 w-4" />} label={t('personnel')} />
            )}
            <TabButton active={tab === 'posts'} onClick={() => setTab('posts')} icon={<FileText className="h-4 w-4" />} label={t('archives')} />
            <TabButton active={tab === 'reports'} onClick={() => setTab('reports')} icon={<AlertTriangle className="h-4 w-4" />} label={t('grievances')} />
          </div>
        </header>

        <div className="bg-white rounded-3xl border border-black/5 shadow-2xl p-10 min-h-[600px]">
          {loading ? (
            <div className="py-40 text-center flex flex-col items-center gap-4">
              <div className="h-8 w-8 border-2 border-editorial-accent border-t-transparent rounded-full animate-spin"></div>
              <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-black/20 animate-pulse">{t('consulting_protocols')}</span>
            </div>
          ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="overflow-x-auto">
            {tab === 'users' && !isStaffOnly && (
              <div className="space-y-6">
                <div className="flex justify-between items-center pb-4 border-b border-black/5">
                  <span className="text-xs font-serif font-bold text-black/50 italic">{users.length} registered accounts</span>
                  {currentUser?.isAdmin && (
                    <button 
                      onClick={() => {
                        setFormError('');
                        setShowAddModal(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-black hover:bg-editorial-accent text-white font-mono text-[10px] font-bold uppercase tracking-widest rounded-full transition-all cursor-pointer shadow-md"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add Account (Thêm)
                    </button>
                  )}
                </div>
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-black/5">
                      <th className="pb-4 text-[10px] font-bold uppercase tracking-widest text-black/30">{t('user_profile')}</th>
                      <th className="pb-4 text-[10px] font-bold uppercase tracking-widest text-black/30">{t('credentials')}</th>
                      <th className="pb-4 text-[10px] font-bold uppercase tracking-widest text-black/30">Role</th>
                      <th className="pb-4 text-[10px] font-bold uppercase tracking-widest text-black/30">{t('joined')}</th>
                      <th className="pb-4 text-right text-[10px] font-bold uppercase tracking-widest text-black/30">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {users.map(u => (
                      <tr key={u._id} className="group hover:bg-gray-50/50 transition-colors">
                        <td className="py-5">
                          <div className="flex items-center gap-4">
                            <img src={u.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(u.displayName || 'User')}`} alt="" className="h-10 w-10 rounded-full border border-black/5 object-cover" />
                            <div>
                              <span className="block font-serif font-black text-black">{u.displayName}</span>
                              {u.isAdmin ? (
                                <span className="inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-widest text-editorial-accent">{t('admin_authority')}</span>
                              ) : u.isStaff ? (
                                <span className="inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-widest text-emerald-600 font-mono">Staff</span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-widest text-black/30">User</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-5">
                          <span className="text-xs text-black/50 font-mono">{u.email}</span>
                        </td>
                        <td className="py-5">
                          {currentUser?.isAdmin && u._id !== currentUser?.id ? (
                            <select 
                              value={u.isAdmin ? 'admin' : u.isStaff ? 'staff' : 'user'}
                              onChange={async (e) => {
                                try {
                                  const updated = await updateUserRole(u._id, e.target.value);
                                  setUsers(users.map(user => user._id === u._id ? { ...user, isAdmin: updated.isAdmin, isStaff: updated.isStaff } : user));
                                } catch (err) {
                                  console.error(err);
                                }
                              }}
                              className="bg-transparent border border-black/10 text-[10px] font-bold tracking-wider rounded px-2 py-1 uppercase outline-none focus:border-black transition-colors"
                            >
                              <option value="user">User</option>
                              <option value="staff">Staff</option>
                              <option value="admin">Admin</option>
                            </select>
                          ) : (
                            <span className="text-[10px] font-mono text-black/40 uppercase">Controlled</span>
                          )}
                        </td>
                        <td className="py-5">
                          <span className="text-[10px] text-black/40 uppercase font-bold tracking-widest">{format(new Date(u.createdAt), 'MMM dd, yyyy')}</span>
                        </td>
                        <td className="py-5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {currentUser?.isAdmin && u._id !== currentUser?.id && (
                              <button onClick={() => handleEditClick(u)} className="p-2 text-black/20 hover:text-black transition-colors" title="Edit account details">
                                <Edit2 className="h-4 w-4" />
                              </button>
                            )}
                            {!u.isAdmin && u._id !== currentUser?.id && (
                              <button onClick={() => handleDeleteUser(u._id)} className="p-2 text-red-500/20 hover:text-red-500 transition-colors" title="Delete account">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'posts' && (
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-black/5">
                    <th className="pb-4 text-[10px] font-bold uppercase tracking-widest text-black/30">{t('journal_entry')}</th>
                    <th className="pb-4 text-[10px] font-bold uppercase tracking-widest text-black/30">{t('author')}</th>
                    <th className="pb-4 text-[10px] font-bold uppercase tracking-widest text-black/30">{t('stats')}</th>
                    <th className="pb-4 text-[10px] font-bold uppercase tracking-widest text-black/30">Status</th>
                    <th className="pb-4 text-right text-[10px] font-bold uppercase tracking-widest text-black/30">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {posts.map(p => (
                    <tr key={p._id} className="group hover:bg-gray-50/50 transition-colors">
                      <td className="py-5 max-w-sm pr-4">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-serif font-black text-lg leading-tight group-hover:text-editorial-accent transition-colors">{p.title}</span>
                          {!p.isApproved && (
                            <span className="shrink-0 px-2.5 py-0.5 text-[8px] font-bold uppercase tracking-widest bg-amber-50 text-amber-600 border border-amber-200/50 rounded-full font-mono">Pending</span>
                          )}
                          {p.isApproved && (
                            <span className="shrink-0 px-2.5 py-0.5 text-[8px] font-bold uppercase tracking-widest bg-emerald-50 text-emerald-600 border border-emerald-200/50 rounded-full font-mono">Approved</span>
                          )}
                        </div>
                        <p className="text-xs text-black/20 line-clamp-1">{p.content?.replace(/<[^>]*>?/gm, '')}</p>
                      </td>
                      <td className="py-5">
                        <div className="flex items-center gap-2">
                          <img src={p.authorPhoto || p.author?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(p.authorName || p.author?.displayName || 'User')}`} alt="" className="h-6.5 w-6.5 rounded-full border border-black/10 object-cover" />
                          <span className="text-xs font-bold text-black/70">{p.authorName || p.author?.displayName || 'Unknown'}</span>
                        </div>
                      </td>
                      <td className="py-5">
                        <div className="flex gap-4 text-[10px] font-bold uppercase tracking-widest text-black/20">
                          <span>{p.likesCount} {t('like')}s</span>
                          <span>{p.commentsCount} {t('comment')}s</span>
                        </div>
                      </td>
                      <td className="py-5">
                        <span className="text-[10px] font-mono uppercase font-bold tracking-widest text-black/40">
                          {p.isApproved ? "Live" : "Queued"}
                        </span>
                      </td>
                      <td className="py-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!p.isApproved && (
                            <button
                              onClick={() => handleApprovePost(p._id || p.id)}
                              className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 border border-black text-white font-mono text-[9px] font-black uppercase tracking-wider rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all flex items-center gap-1 cursor-pointer"
                              title="Approve post and notify author"
                            >
                              <Check className="h-3 w-3" /> Approve
                            </button>
                          )}
                          <button onClick={() => handleDeletePost(p._id || p.id)} className="p-2 text-red-500/20 hover:text-red-500 transition-colors">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'reports' && (
              selectedReport ? (
                <div className="space-y-6">
                  <button
                    onClick={() => setSelectedReport(null)}
                    className="group mb-8 flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-black/50 hover:text-black transition-all cursor-pointer"
                  >
                    <span className="group-hover:-translate-x-1 transition-transform">←</span> {t('back_to_reports') || 'Back to reports list'}
                  </button>

                  <div className="mb-8 p-6 bg-red-50/50 border-2 border-red-200 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-red-500 block mb-1">{t('report_content_violation') || 'Violation Report'}</span>
                      <p className="text-lg font-serif italic text-black font-bold">"{selectedReport.reason}"</p>
                      <div className="flex gap-4 text-xs font-serif text-black/50 mt-1">
                        <span>{t('reporter') || 'Reporter'}: <strong>{selectedReport.reporter?.displayName || 'Unknown Reporter'}</strong></span>
                        <span>•</span>
                        <span>{t('time') || 'Time'}: {selectedReport.createdAt ? format(new Date(selectedReport.createdAt), 'dd/MM/yyyy HH:mm') : '...'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="border border-black/10 rounded-3xl overflow-hidden shadow-sm bg-white">
                    <PostCard
                      post={selectedReport.post}
                      currentUser={currentUser}
                      isDetail
                    />
                  </div>

                  <div className="mt-8 p-6 border-2 border-black rounded-3xl bg-white flex flex-col sm:flex-row gap-4 items-center justify-between shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                    <div>
                      <h4 className="font-serif font-black text-xl mb-1 text-black">{t('decide_post_action') || 'Decide action for this post?'}</h4>
                      <p className="text-xs text-black/50">{t('choose_action_desc') || 'Dismiss the report or permanently delete the reported post.'}</p>
                    </div>
                    <div className="flex gap-4 w-full sm:w-auto shrink-0">
                      <button 
                        onClick={async () => {
                          await handleDismissReport(selectedReport._id);
                          setSelectedReport(null);
                        }}
                        className="flex-1 sm:flex-none px-6 py-3 border-2 border-black bg-white text-black font-bold uppercase tracking-widest text-[11px] rounded-full hover:bg-black hover:text-white transition-all active:scale-95 text-center cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:shadow-none"
                      >
                        {t('dismiss_report') || 'Dismiss Report'}
                      </button>
                      <button 
                        onClick={async () => {
                          if (window.confirm(t('delete_confirm_permanent') || "Are you sure?")) {
                            await handleDeletePost(selectedReport.post?._id || selectedReport.post?.id, true);
                            setSelectedReport(null);
                          }
                        }}
                        className="flex-1 sm:flex-none px-6 py-3 bg-red-500 border-2 border-black text-white font-bold uppercase tracking-widest text-[11px] rounded-full hover:bg-black transition-all active:scale-95 text-center cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:shadow-none"
                      >
                        {t('delete_post_btn') || 'Delete Post'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {reports.length === 0 ? (
                    <div className="py-40 text-center text-black/10 italic font-serif text-2xl uppercase tracking-widest">{t('no_grievances')}</div>
                  ) : (
                    reports.map(r => (
                      <div 
                        key={r._id} 
                        onClick={() => { if (r.post) setSelectedReport(r); }}
                        className="p-8 rounded-2xl bg-gray-50 border border-black/5 flex flex-col md:flex-row justify-between items-start gap-6 group hover:border-black/20 hover:bg-gray-100/30 cursor-pointer transition-all"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-4">
                            <AlertTriangle className="h-4 w-4 text-editorial-accent" />
                            <span className="text-[9px] font-bold uppercase tracking-widest text-editorial-accent">{t('complaint_filed')}</span>
                          </div>
                          <p className="text-xl font-serif text-black italic mb-6">"{r.reason}"</p>
                          <div className="flex items-center gap-12 pt-6 border-t border-black/5">
                            <div>
                              <span className="text-[9px] font-bold uppercase tracking-widest text-black/20 block mb-1">{t('author')}</span>
                              <span className="text-sm font-serif font-black">{r.reporter?.displayName || 'Unknown Reporter'}</span>
                            </div>
                            <div>
                              <span className="text-[9px] font-bold uppercase tracking-widest text-black/20 block mb-1">{t('journal_entry')}</span>
                              <span className="text-sm font-serif font-black hover:text-editorial-accent transition-colors underline decoration-1 underline-offset-4">{r.post?.title || 'Unknown Post'}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3 self-center w-full md:w-auto" onClick={(e) => e.stopPropagation()}>
                          <button 
                            onClick={() => handleDismissReport(r._id)}
                            className="px-6 py-3 border border-black/15 bg-white text-black rounded-full text-[10px] font-black uppercase tracking-widest hover:border-black transition-all active:scale-95 text-center cursor-pointer"
                          >
                            Dismiss
                          </button>
                          <button 
                            onClick={() => r.post && handleDeletePost(r.post._id)}
                            className="px-6 py-3 bg-red-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest hover:bg-black transition-all shadow-xl shadow-red-500/10 active:scale-95 text-center cursor-pointer"
                          >
                            {t('execute_deletion')}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )
            )}
          </motion.div>
        )}
        </div>
      </div>

      {/* ADD USER MODAL */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white rounded-3xl border border-black/5 p-10 shadow-2xl relative"
            >
              <button onClick={() => setShowAddModal(false)} className="absolute top-6 right-6 text-black/20 hover:text-black cursor-pointer">
                <X className="h-6 w-6" />
              </button>
              <div className="mb-6">
                <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-editorial-accent block mb-1">Administrative Access</span>
                <h3 className="text-2xl font-serif font-black tracking-tight text-black">Thêm thành viên mới</h3>
              </div>
              <form onSubmit={submitAddUser} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-black/40 mb-1">Full Name</label>
                  <input 
                    type="text"
                    className="w-full px-4 py-3 border border-black/10 rounded-xl text-sm focus:border-black text-black outline-none transition-colors"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-black/40 mb-1">Email address</label>
                  <input 
                    type="email"
                    className="w-full px-4 py-3 border border-black/10 rounded-xl text-sm focus:border-black text-black outline-none transition-colors"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-black/40 mb-1">Passphrase / Password (min 6 chars)</label>
                  <input 
                    type="password"
                    className="w-full px-4 py-3 border border-black/10 rounded-xl text-sm focus:border-black text-black outline-none transition-colors"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-black/40 mb-1">Role authority</label>
                  <select 
                    className="w-full px-4 py-3 border border-black/10 rounded-xl text-sm bg-transparent text-black outline-none focus:border-black transition-colors"
                    value={newRole}
                    onChange={(e: any) => setNewRole(e.target.value)}
                  >
                    <option value="user">User</option>
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                {formError && <p className="text-red-500 text-[10px] font-bold uppercase tracking-widest leading-relaxed">{formError}</p>}

                <div className="flex gap-4 pt-4">
                  <button 
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 py-3 border-2 border-black bg-white text-black font-bold uppercase tracking-widest text-[10px] rounded-full hover:bg-gray-50 active:scale-95 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 py-3 bg-black text-white font-bold uppercase tracking-widest text-[10px] rounded-full hover:bg-editorial-accent active:scale-95 transition-all cursor-pointer"
                  >
                    Add User
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT USER MODAL */}
      <AnimatePresence>
        {showEditModal && editingUser && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white rounded-3xl border border-black/5 p-10 shadow-2xl relative"
            >
              <button onClick={() => { setShowEditModal(false); setEditingUser(null); }} className="absolute top-6 right-6 text-black/20 hover:text-black cursor-pointer">
                <X className="h-6 w-6" />
              </button>
              <div className="mb-6">
                <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-editorial-accent block mb-1">Administrative Access</span>
                <h3 className="text-2xl font-serif font-black tracking-tight text-black">Sửa thông tin thành viên</h3>
              </div>
              <form onSubmit={submitEditUser} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-black/40 mb-1">Full Name</label>
                  <input 
                    type="text"
                    className="w-full px-4 py-3 border border-black/10 rounded-xl text-sm focus:border-black text-black outline-none transition-colors"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-black/40 mb-1">Email address</label>
                  <input 
                    type="email"
                    className="w-full px-4 py-3 border border-black/10 rounded-xl text-sm focus:border-black text-black outline-none transition-colors"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-black/40 mb-1">Role authority</label>
                  <select 
                    className="w-full px-4 py-3 border border-black/10 rounded-xl text-sm bg-transparent text-black outline-none focus:border-black transition-colors"
                    value={editRole}
                    onChange={(e: any) => setEditRole(e.target.value)}
                  >
                    <option value="user">User</option>
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                {formError && <p className="text-red-500 text-[10px] font-bold uppercase tracking-widest leading-relaxed">{formError}</p>}

                <div className="flex gap-4 pt-4">
                  <button 
                    type="button"
                    onClick={() => { setShowEditModal(false); setEditingUser(null); }}
                    className="flex-1 py-3 border-2 border-black bg-white text-black font-bold uppercase tracking-widest text-[10px] rounded-full hover:bg-gray-50 active:scale-95 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 py-3 bg-black text-white font-bold uppercase tracking-widest text-[10px] rounded-full hover:bg-editorial-accent active:scale-95 transition-all cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const TabButton: React.FC<{ active: boolean; onClick: () => void; icon: React.ReactNode; label: string }> = ({ active, onClick, icon, label }) => (
  <button 
    onClick={onClick}
    className={cn(
      "flex items-center gap-2 px-6 py-3 text-[10px] font-bold uppercase tracking-widest transition-all rounded-full cursor-pointer",
      active ? "bg-white text-black shadow-md scale-105" : "text-black/30 hover:text-black"
    )}
  >
    {icon}
    <span>{label}</span>
  </button>
);
