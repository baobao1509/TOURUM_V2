import { cloudinary } from "../config";

export class UploadService {
  static async uploadImageBuffer(buffer: Buffer, mimetype: string) {
    const fileStr = buffer.toString("base64");
    const uploadResponse = await cloudinary.uploader.upload(
      `data:${mimetype};base64,${fileStr}`,
      { folder: "tourum" }
    );
    return uploadResponse.secure_url;
  }
}
