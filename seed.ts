import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { User, Post, Comment } from './server/models';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/tourum";

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log("Seeding data...");

    // Clear existing
    await User.deleteMany({});
    await Post.deleteMany({});
    await Comment.deleteMany({});

    // Create Admin
    const adminPassword = await bcrypt.hash('admin123', 10);
    const admin = await User.create({
      displayName: 'System Admin',
      email: 'admin@tourum.com',
      password: adminPassword,
      photoURL: 'https://images.unsplash.com/photo-1531427186611-ecfd6d936c79?w=400&h=400&fit=crop',
      bio: 'I manage Tourum. Keep exploring!',
      isAdmin: true,
    });

    // Create User
    const userPassword = await bcrypt.hash('user123', 10);
    const user1 = await User.create({
      displayName: 'Minh Hoang',
      email: 'minh@traveler.com',
      password: userPassword,
      photoURL: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop',
      bio: 'Loves the mountains of Vietnam.',
    });

    const user2 = await User.create({
      displayName: 'Alex Le',
      email: 'alex@traveler.com',
      password: userPassword,
      photoURL: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&h=400&fit=crop',
      bio: 'Street food enthusiast.',
    });

    // Create Posts
    const post1 = await Post.create({
      author: user1._id,
      content: 'Morning mist in the valleys of Sapa: A journey into the clouds. The scenery is absolutely breathtaking this time of year!',
      imageUrl: 'https://images.unsplash.com/photo-1528127269322-539801943592?w=1200&q=80',
    });

    const post2 = await Post.create({
      author: user2._id,
      content: 'Exploring the hidden alleys of Hanoi Old Quarter. Found some amazing Bun Cha today!',
      imageUrl: 'https://images.unsplash.com/photo-1555660232-a396489816e8?w=1200&q=80',
    });

    console.log("Seeding complete!");
    process.exit(0);
  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  }
}

seed();
