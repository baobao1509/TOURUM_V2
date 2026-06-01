export interface UserProfile {
  id: string;
  _id?: string;
  uid?: string;
  displayName: string;
  email: string;
  photoURL: string;
  bio: string;
  isVIP: boolean;
  isAdmin: boolean;
  isStaff?: boolean;
  followersCount: number;
  followingCount: number;
  createdAt: any;
}

export interface Post {
  id: string;
  _id?: string;
  author: any;
  authorId?: string;
  authorName?: string;
  authorPhoto?: string;
  title: string;
  content: string;
  imageUrl?: string;
  likesCount: number;
  commentsCount: number;
  reportsCount: number;
  isLiked?: boolean;
  isApproved?: boolean;
  tags?: string[];
  createdAt: any;
  updatedAt: any;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  content: string;
  createdAt: any;
}

export interface Follow {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: any;
}

export interface Like {
  id: string;
  userId: string;
  postId: string;
  createdAt: any;
}

export interface Report {
  id: string;
  postId: string;
  reporterId: string;
  reason: string;
  createdAt: any;
}
