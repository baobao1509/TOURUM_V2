import mongoose from "mongoose";
import { User, Follow } from "../models";

export class UserService {
  static async getUserProfile(id: string) {
    return await User.findById(id).select("-password");
  }

  static async updateProfile(userId: string, updateData: { displayName?: string; bio?: string; photoURL?: string }) {
    return await User.findByIdAndUpdate(userId, updateData, { new: true }).select("-password");
  }

  static async toggleFollowUser(followerId: string, followingId: string) {
    const existingFollow = await Follow.findOne({ follower: followerId, following: followingId });
    if (existingFollow) {
      await Follow.deleteOne({ _id: existingFollow._id });
      await User.findByIdAndUpdate(followerId, { $inc: { followingCount: -1 } });
      await User.findByIdAndUpdate(followingId, { $inc: { followersCount: -1 } });
      return { following: false };
    } else {
      await Follow.create({ follower: followerId, following: followingId });
      await User.findByIdAndUpdate(followerId, { $inc: { followingCount: 1 } });
      await User.findByIdAndUpdate(followingId, { $inc: { followersCount: 1 } });
      return { following: true };
    }
  }

  static async isFollowing(followerId: string, followingId: string) {
    const existingFollow = await Follow.findOne({ follower: followerId, following: followingId });
    return !!existingFollow;
  }
}
