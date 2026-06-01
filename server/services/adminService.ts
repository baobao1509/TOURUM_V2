import { User, Post, Report, Comment, Like, Follow, Payment } from "../models";
import bcrypt from "bcryptjs";

export class AdminService {
  static async getReports() {
    return await Report.find().populate('post').populate('reporter', 'displayName');
  }

  static async dismissReport(reportId: string) {
    await Report.findByIdAndDelete(reportId);
    return true;
  }

  static async getAllUsers() {
    return await User.find().sort({ createdAt: -1 });
  }

  static async createUser(displayName: string, email: string, rawPassword: string, role: 'admin' | 'staff' | 'user') {
    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    const user = new User({
      displayName,
      email,
      password: hashedPassword,
      isAdmin: role === 'admin',
      isStaff: role === 'staff',
      isVerified: true,
      securityQuestion: 'What is your favorite travel destination?',
      securityAnswer: await bcrypt.hash('vietnam', 10) // default recovery answer for users created by admin
    });
    await user.save();
    return user;
  }

  static async updateUser(userId: string, displayName: string, email: string, role: 'admin' | 'staff' | 'user') {
    const user = await User.findById(userId);
    if (!user) return null;
    user.displayName = displayName;
    user.email = email;
    if (role === 'admin') {
      user.isAdmin = true;
      user.isStaff = false;
    } else if (role === 'staff') {
      user.isAdmin = false;
      user.isStaff = true;
    } else {
      user.isAdmin = false;
      user.isStaff = false;
    }
    await user.save();
    return user;
  }

  static async updateUserRole(userId: string, role: 'admin' | 'staff' | 'user') {
    const user = await User.findById(userId);
    if (!user) return null;

    if (role === 'admin') {
      user.isAdmin = true;
      user.isStaff = false;
    } else if (role === 'staff') {
      user.isAdmin = false;
      user.isStaff = true;
    } else {
      user.isAdmin = false;
      user.isStaff = false;
    }
    await user.save();
    return user;
  }

  static async deleteUserAndPosts(userId: string) {
    // 1. Get all posts authored by this user
    const posts = await Post.find({ author: userId }, '_id');
    const postIds = posts.map(p => p._id);

    // 2. Delete all comments on these posts
    await Comment.deleteMany({ post: { $in: postIds } });

    // 3. Delete all likes on these posts
    await Like.deleteMany({ post: { $in: postIds } });

    // 4. Delete all reports on these posts
    await Report.deleteMany({ post: { $in: postIds } });

    // 5. Cascade comments made by this user on OTHER users' posts
    const userCommentsOnOthers = await Comment.find({ author: userId, post: { $nin: postIds } });
    const postCommentCounts: Record<string, number> = {};
    for (const comment of userCommentsOnOthers) {
      if (comment.post) {
        const postIdStr = comment.post.toString();
        postCommentCounts[postIdStr] = (postCommentCounts[postIdStr] || 0) + 1;
      }
    }
    // Update commentsCount for those posts
    for (const [pId, count] of Object.entries(postCommentCounts)) {
      await Post.findByIdAndUpdate(pId, { $inc: { commentsCount: -count } });
    }
    // Delete all comments authored by this user
    await Comment.deleteMany({ author: userId });

    // 6. Cascade likes made by this user on OTHER users' posts
    const userLikesOnOthers = await Like.find({ user: userId, post: { $nin: postIds } });
    for (const like of userLikesOnOthers) {
      if (like.post) {
        await Post.findByIdAndUpdate(like.post, { $inc: { likesCount: -1 } });
      }
    }
    // Delete all likes by this user
    await Like.deleteMany({ user: userId });

    // 7. Delete reports filed by this user
    await Report.deleteMany({ reporter: userId });

    // 8. Delete follow relationships and update follow counts
    // For users followed by this user: decrement their followersCount
    const followings = await Follow.find({ follower: userId });
    for (const follow of followings) {
      if (follow.following) {
        await User.findByIdAndUpdate(follow.following, { $inc: { followersCount: -1 } });
      }
    }
    // For users who follow this user: decrement their followingCount
    const followers = await Follow.find({ following: userId });
    for (const follow of followers) {
      if (follow.follower) {
        await User.findByIdAndUpdate(follow.follower, { $inc: { followingCount: -1 } });
      }
    }
    await Follow.deleteMany({ $or: [{ follower: userId }, { following: userId }] });

    // 9. Delete payment history of this user
    await Payment.deleteMany({ user: userId });

    // 10. Finally, delete the posts authored by this user, and the User itself
    await Post.deleteMany({ author: userId });
    await User.findByIdAndDelete(userId);

    return true;
  }

  static async getAdminPosts() {
    return await Post.find().populate('author', 'displayName email').sort({ createdAt: -1 });
  }

  static async approvePost(postId: string, staffUserId: string) {
    const post = await Post.findById(postId);
    if (!post) throw new Error("Post not found");

    post.isApproved = true;
    await post.save();

    // Invalidate caches
    const { PostService } = await import("./postService");
    await PostService.invalidatePostCache({ authorId: post.author.toString(), tags: post.tags });

    // Send Notification
    const { NotificationService } = await import("./notificationService");
    await NotificationService.createAndSend({
      recipient: post.author.toString(),
      sender: staffUserId,
      type: "approve",
      post: postId,
      content: `Your post "${post.title}" has been approved by staff and is now public!`,
    });

    return post;
  }
}
