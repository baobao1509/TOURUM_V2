import mongoose, { Schema, model } from 'mongoose';

// --- User Schema ---
const userSchema = new Schema({
  displayName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true }, // Add password for custom auth
  photoURL: { type: String, default: 'https://cdn-icons-png.flaticon.com/512/149/149071.png' },
  bio: { type: String, default: 'I love exploring the world!' },
  isVIP: { type: Boolean, default: false },
  followersCount: { type: Number, default: 0 },
  followingCount: { type: Number, default: 0 },
  isAdmin: { type: Boolean, default: false },
  isStaff: { type: Boolean, default: false },
  securityQuestion: { type: String, default: 'What is your favorite travel destination?' },
  securityAnswer: { type: String },
  isVerified: { type: Boolean, default: false },
  verificationToken: { type: String },
  resetPasswordToken: { type: String },
  resetPasswordExpires: { type: Date },
}, { timestamps: true });

export const User = model('User', userSchema);

// --- Post Schema ---
const postSchema = new Schema({
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, default: 'Untitled Post' },
  content: { type: String, required: true },
  imageUrl: { type: String },
  likesCount: { type: Number, default: 0 },
  commentsCount: { type: Number, default: 0 },
  reportsCount: { type: Number, default: 0 },
  tags: [{ type: String, trim: true }],
  isApproved: { type: Boolean, default: false },
}, { timestamps: true });

export const Post = model('Post', postSchema);

// --- Comment Schema ---
const commentSchema = new Schema({
  post: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true },
}, { timestamps: true });

export const Comment = model('Comment', commentSchema);

// --- Follow Schema ---
const followSchema = new Schema({
  follower: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  following: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

followSchema.index({ follower: 1, following: 1 }, { unique: true });
export const Follow = model('Follow', followSchema);

// --- Like Schema ---
const likeSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  post: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
}, { timestamps: true });

likeSchema.index({ user: 1, post: 1 }, { unique: true });
export const Like = model('Like', likeSchema);

// --- Report Schema ---
const reportSchema = new Schema({
  post: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
  reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true },
}, { timestamps: true });

export const Report = model('Report', reportSchema);

// --- Payment Schema ---
const paymentSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  orderCode: { type: Number, required: true, unique: true },
  status: { type: String, default: 'PENDING' },
  amount: { type: Number, required: true },
}, { timestamps: true });

export const Payment = model('Payment', paymentSchema);

// --- Notification Schema ---
const notificationSchema = new Schema({
  recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  sender: { type: Schema.Types.ObjectId, ref: 'User' },
  type: { type: String, required: true, enum: ['like', 'comment', 'approve'] },
  post: { type: Schema.Types.ObjectId, ref: 'Post' },
  content: { type: String, required: true },
  isRead: { type: Boolean, default: false },
}, { timestamps: true });

export const Notification = model('Notification', notificationSchema);
