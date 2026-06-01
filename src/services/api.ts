// API helper to handle requests with JWT
const API_BASE = '/api';

const getHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
  };
};

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  let response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      ...getHeaders(),
      ...options.headers,
    },
  });
  
  if (response.status === 401 && endpoint !== '/auth/login' && endpoint !== '/auth/refresh') {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      try {
        console.log('[Auth] Access token expired. Attempting automatic refresh...');
        const refreshResponse = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        
        if (refreshResponse.ok) {
          const refreshData = await refreshResponse.json();
          localStorage.setItem('token', refreshData.accessToken);
          console.log('[Auth] Token refreshed successfully! Retrying original request.');
          
          // Retry original request
          response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            headers: {
              ...getHeaders(),
              ...options.headers,
            },
          });
        } else {
          console.warn('[Auth] Refresh token is invalid/expired. Logging out...');
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          window.dispatchEvent(new Event('unauthorized'));
        }
      } catch (err) {
        console.error('[Auth] Failed to auto-refresh token:', err);
      }
    }
  }
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Request failed with status ${response.status}`);
  }
  
  return response.json();
};

// Export services
export const login = async (credentials: any) => {
  const data = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
  localStorage.setItem('token', data.accessToken);
  localStorage.setItem('refreshToken', data.refreshToken);
  return data.user;
};

export const register = async (userData: any) => {
  return await apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData),
  });
};

export const getMe = () => apiFetch('/auth/me');

export const logout = async () => {
  const refreshToken = localStorage.getItem('refreshToken');
  try {
    await apiFetch('/auth/logout', { 
      method: 'POST',
      body: JSON.stringify({ refreshToken })
    });
  } finally {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
  }
};

export const getPosts = (authorId?: string, tag?: string) => {
  const params = new URLSearchParams();
  if (authorId) params.append('authorId', authorId);
  if (tag) params.append('tag', tag);
  const query = params.toString();
  return apiFetch(`/posts${query ? `?${query}` : ''}`);
};

export const createPost = (title: string, content: string, imageUrl?: string, tags: string[] = []) => apiFetch('/posts', {
  method: 'POST',
  body: JSON.stringify({ title, content, imageUrl, tags }),
});

export const updatePost = (postId: string, title: string, content: string, imageUrl?: string, tags?: string[]) => apiFetch(`/posts/${postId}`, {
  method: 'PUT',
  body: JSON.stringify({ title, content, imageUrl, tags }),
});

export const deletePost = (postId: string) => apiFetch(`/posts/${postId}`, {
  method: 'DELETE',
});

export const toggleLike = (postId: string) => apiFetch(`/posts/${postId}/like`, {
  method: 'POST',
});

export const clickPost = (postId: string) => apiFetch(`/posts/${postId}/click`, {
  method: 'POST',
});

export const getComments = (postId: string) => apiFetch(`/posts/${postId}/comments`);

export const addComment = (postId: string, content: string) => apiFetch(`/posts/${postId}/comments`, {
  method: 'POST',
  body: JSON.stringify({ content }),
});

export const toggleFollow = (userId: string) => apiFetch(`/users/${userId}/follow`, {
  method: 'POST',
});

export const getIsFollowing = (userId: string) => apiFetch(`/users/${userId}/is-following`);

export const reportPost = (postId: string, reason: string) => apiFetch(`/posts/${postId}/report`, {
  method: 'POST',
  body: JSON.stringify({ reason }),
});

export const getUserProfile = (userId: string) => apiFetch(`/users/${userId}`);

export const updateProfile = (data: any) => apiFetch('/users/profile', {
  method: 'PUT',
  body: JSON.stringify(data),
});

export const uploadImage = async (file: File) => {
  const formData = new FormData();
  formData.append('image', file);
  
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE}/upload`, {
    method: 'POST',
    body: formData,
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    },
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Upload failed with status ${response.status}`);
  }
  
  return response.json();
};

export const explainText = (text: string, lang: string) => apiFetch('/ai/explain', {
  method: 'POST',
  body: JSON.stringify({ text, lang }),
});

export const getTrendingTags = () => apiFetch('/tags/trending');

export const createPaymentLink = () => apiFetch('/payments/create-link', {
  method: 'POST',
});

export const verifyPayment = (orderCode: number) => apiFetch('/payments/verify', {
  method: 'POST',
  body: JSON.stringify({ orderCode }),
});

export const getSecurityQuestion = (email: string) => apiFetch(`/auth/forgot-password/question?email=${encodeURIComponent(email)}`);
export const verifyOTP = (email: string, otp: string) => apiFetch(`/auth/verify-otp`, {
  method: 'POST',
  body: JSON.stringify({ email, otp }),
});
export const resetPassword = (data: { email: string; securityAnswer: string; newPassword: string }) => apiFetch(`/auth/forgot-password/reset`, {
  method: 'POST',
  body: JSON.stringify(data),
});
export const requestPasswordReset = (email: string) => apiFetch(`/auth/forgot-password/request`, {
  method: 'POST',
  body: JSON.stringify({ email }),
});

// Admin Services
export const getAdminReports = () => apiFetch('/admin/reports');
export const dismissAdminReport = (reportId: string) => apiFetch(`/admin/reports/${reportId}/dismiss`, { method: 'DELETE' });
export const getAdminUsers = () => apiFetch('/admin/users');
export const adminCreateUser = (data: any) => apiFetch(`/admin/users`, {
  method: 'POST',
  body: JSON.stringify(data),
});
export const adminUpdateUser = (userId: string, data: any) => apiFetch(`/admin/users/${userId}`, {
  method: 'PUT',
  body: JSON.stringify(data),
});
export const updateUserRole = (userId: string, role: string) => apiFetch(`/admin/users/${userId}/role`, {
  method: 'PUT',
  body: JSON.stringify({ role }),
});
export const deleteAdminUser = (userId: string) => apiFetch(`/admin/users/${userId}`, { method: 'DELETE' });
export const getAdminPosts = () => apiFetch('/admin/posts');

// Notifications
export const getNotifications = () => apiFetch('/notifications');
export const markNotificationRead = (notificationId: string) => apiFetch(`/notifications/${notificationId}/read`, { method: 'PUT' });
export const markAllNotificationsRead = () => apiFetch('/notifications/read-all', { method: 'PUT' });

// Post Approval
export const approvePost = (postId: string) => apiFetch(`/admin/posts/${postId}/approve`, { method: 'PUT' });
