import { Redis } from "ioredis";

class RedisService {
  private client: Redis | null = null;
  private isConnected = false;
  private inMemoryFallback: Map<string, { value: string; expiry: number }> = new Map();

  constructor() {
    this.init();
  }

  private init() {
    const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
    console.log(`[Redis] Connecting to Redis at ${redisUrl}...`);
    try {
      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 1,
        connectTimeout: 5000,
        reconnectOnError: () => true,
      });

      this.client.on("connect", () => {
        this.isConnected = true;
        console.log("[Redis] ✅ Connected to Redis successfully.");
      });

      this.client.on("error", (err) => {
        this.isConnected = false;
        console.error("[Redis] ⚠️ Redis error occurred:", err.message || err);
      });
    } catch (error: any) {
      this.isConnected = false;
      this.client = null;
      console.error("[Redis] ❌ Failed to initialize Redis client. Using in-memory fallback.", error.message || error);
    }
  }

  public getClient(): Redis | null {
    return this.client;
  }

  public isRedisActive(): boolean {
    return this.isConnected;
  }

  // Set with expiry (TTL in seconds)
  public async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.isConnected && this.client) {
      try {
        if (ttlSeconds) {
          await this.client.set(key, value, "EX", ttlSeconds);
        } else {
          await this.client.set(key, value);
        }
        return;
      } catch (err: any) {
        console.error(`[Redis] ⚠️ Error setting key "${key}":`, err.message || err);
      }
    }

    // Fallback to in-memory
    const expiry = ttlSeconds ? Date.now() + ttlSeconds * 1000 : Infinity;
    this.inMemoryFallback.set(key, { value, expiry });
  }

  // Get key
  public async get(key: string): Promise<string | null> {
    if (this.isConnected && this.client) {
      try {
        return await this.client.get(key);
      } catch (err: any) {
        console.error(`[Redis] ⚠️ Error getting key "${key}":`, err.message || err);
      }
    }

    // Fallback search
    const item = this.inMemoryFallback.get(key);
    if (!item) return null;
    if (item.expiry < Date.now()) {
      this.inMemoryFallback.delete(key);
      return null;
    }
    return item.value;
  }

  // Delete key
  public async del(key: string): Promise<void> {
    if (this.isConnected && this.client) {
      try {
        await this.client.del(key);
        return;
      } catch (err: any) {
        console.error(`[Redis] ⚠️ Error deleting key "${key}":`, err.message || err);
      }
    }
    this.inMemoryFallback.delete(key);
  }

  // Increment key (e.g. for click counters)
  public async incr(key: string): Promise<number> {
    if (this.isConnected && this.client) {
      try {
        return await this.client.incr(key);
      } catch (err: any) {
        console.error(`[Redis] ⚠️ Error incrementing key "${key}":`, err.message || err);
      }
    }

    // Fallback increment
    const item = this.inMemoryFallback.get(key);
    let count = 0;
    if (item && item.expiry >= Date.now()) {
      count = parseInt(item.value, 10) || 0;
    }
    count += 1;
    this.inMemoryFallback.set(key, { value: count.toString(), expiry: Infinity });
    return count;
  }
}

export const redisService = new RedisService();
