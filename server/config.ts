import dotenv from "dotenv";
import { v2 as cloudinary } from "cloudinary";
import PayOS from '@payos/node';

dotenv.config();

export const JWT_SECRET = process.env.JWT_SECRET || "tourum_super_secret_key";
export const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/tourum";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const PayOSAny = PayOS as any;
const PayOSConstructor = PayOSAny.PayOS || PayOSAny;
export const payos = new PayOSConstructor({
  clientId: process.env.PAYOS_CLIENT_ID || "",
  apiKey: process.env.PAYOS_API_KEY || "",
  checksumKey: process.env.PAYOS_CHECKSUM_KEY || ""
});

export { cloudinary };
