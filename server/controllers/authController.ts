import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config";
import { AuthService } from "../services/authService";
import { AuthenticatedRequest } from "../middleware/auth";
import { broker } from "../services/queueService";
import { redisService } from "../services/redisService";

export class AuthController {
  static async register(req: Request, res: Response) {
    const { displayName, email, password, securityQuestion, securityAnswer } = req.body;
    
    // Validation
    if (!displayName || !email || !password) {
      return res.status(400).json({ error: "Display name, email and password are required." });
    }
    
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters long." });
    }

    const existingUser = await AuthService.findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: "Email is already registered." });
    }
    
    const user = await AuthService.registerUser(displayName, email, password, securityQuestion, securityAnswer);
    
    // Publish Kafka-like message on the message topic
    broker.publish("registration_topic", {
      email: user.email,
      displayName: user.displayName,
      verificationToken: (user as any).verificationToken,
    });
    
    res.status(201).json({ 
      message: "Đăng ký thành công! Vui lòng kiểm tra email của bạn để kích hoạt tài khoản trước khi đăng nhập."
    });
  }

  static async getSecurityQuestion(req: Request, res: Response) {
    const { email } = req.query;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: "Email is required to retrieve the security question." });
    }
    const user = await AuthService.findUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: "User with this email not found." });
    }
    res.json({ securityQuestion: user.securityQuestion || "What is your favorite travel destination?" });
  }

  static async verifyAnswerAndReset(req: Request, res: Response) {
    const { email, securityAnswer, newPassword } = req.body;
    if (!email || !securityAnswer || !newPassword) {
      return res.status(400).json({ error: "Email, security answer and new password are required." });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: "New password must be at least 6 characters long." });
    }

    const user = await AuthService.findUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: "User with this email not found." });
    }

    const isMatch = await AuthService.verifySecurityAnswer(user._id.toString(), securityAnswer);
    if (!isMatch) {
      return res.status(400).json({ error: "Inappropriate or incorrect answer. Please try again." });
    }

    await AuthService.updatePassword(user._id.toString(), newPassword);
    res.json({ message: "Password reset successful." });
  }

  static async login(req: Request, res: Response) {
    const { email, password } = req.body;
    
    // Validation
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await AuthService.findUserByEmail(email);
    if (!user || !(await AuthService.verifyPassword(password, (user as any).password))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    
    if (!(user as any).isVerified && !(user as any).isAdmin && !(user as any).isStaff) {
      return res.status(403).json({ error: "Tài khoản của bạn chưa được xác nhận. Vui lòng bấm vào liên kết kích hoạt đã được gửi tới email của bạn (kiểm tra cả hộp thư rác/spam)." });
    }
    
    const { accessToken, refreshToken } = await AuthService.generateTokenPair(user._id.toString(), user.email);
    res.json({ 
      accessToken, 
      refreshToken, 
      user: { 
        id: user._id, 
        displayName: user.displayName, 
        email: user.email, 
        photoURL: user.photoURL, 
        isAdmin: user.isAdmin, 
        isStaff: user.isStaff 
      } 
    });
  }

  static async me(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    
    const user = await AuthService.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    res.json({ 
      id: user._id, 
      displayName: user.displayName, 
      email: user.email, 
      photoURL: user.photoURL, 
      bio: user.bio, 
      isAdmin: user.isAdmin, 
      isStaff: user.isStaff, 
      isVIP: user.isVIP, 
      followersCount: user.followersCount, 
      followingCount: user.followingCount 
    });
  }

  static async confirmEmail(req: Request, res: Response) {
    const { token, email } = req.query;
    if (!email) {
      return res.status(400).send("<h1>Lỗi</h1><p>Thiếu địa chỉ email trong liên kết xác nhận.</p>");
    }

    const user = await AuthService.findUserByEmail(email as string);
    if (!user) {
      return res.status(404).send("<h1>Lỗi</h1><p>Yêu cầu không hợp lệ hoặc thành viên không tồn tại.</p>");
    }

    if ((user as any).isVerified) {
      return res.send(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Account Confirmed | Tourum</title>
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css">
          </head>
          <body class="bg-gray-50 flex items-center justify-center min-h-screen p-6">
            <div class="max-w-md w-full bg-white rounded-3xl border border-black/5 p-10 shadow-2xl text-center">
              <span class="text-[10px] font-bold uppercase tracking-[0.3em] text-red-600 block mb-2">Member Success</span>
              <h1 class="text-4xl font-serif font-black tracking-tight text-black mb-4">Đã Xác Thực!</h1>
              <p class="text-sm text-gray-500 leading-relaxed font-serif mb-8 italic">
                Tài khoản cho email <strong>${email}</strong> đã được xác thực hoàn tất trước đó rồi. Bạn có thể quay lại đăng nhập ngay lập tức.
              </p>
              <a href="/" class="inline-block px-8 py-3.5 bg-black hover:bg-red-600 text-white rounded-full text-xs font-bold uppercase tracking-widest transition-all shadow-xl font-mono">
                Khám Phá Tourum
              </a>
            </div>
          </body>
        </html>
      `);
    }

    if (!token || (user as any).verificationToken !== token) {
      return res.status(400).send("<h1>Lỗi</h1><p>Mã thông báo xác thực không chính xác hoặc link kích hoạt đã hết hạn.</p>");
    }

    (user as any).isVerified = true;
    (user as any).verificationToken = undefined;
    await user.save();

    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Account Confirmed | Tourum</title>
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css">
          <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,900;1,900&family=Inter:wght@400;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; }
            .heading-serif { font-family: 'Playfair Display', serif; }
          </style>
        </head>
        <body class="bg-gray-50 flex items-center justify-center min-h-screen p-6">
          <div class="max-w-md w-full bg-white rounded-3xl border border-black/5 p-10 shadow-2xl text-center">
            <span class="text-[10px] font-bold uppercase tracking-[0.3em] text-red-600 block mb-2">Member Success</span>
            <h1 class="heading-serif text-4xl font-black tracking-tight text-black mb-4">Xác Thực Thành Công!</h1>
            <p class="text-sm text-gray-500 leading-relaxed font-serif mb-8 italic">
              Cảm ơn bạn đã xác minh địa chỉ email <strong>${email}</strong> thành công! Tài khoản của bạn hiện đã được kích hoạt hoàn chỉnh trong hệ thống thành viên của Tourum. Bạn có thể đăng nhập ngay lúc này.
            </p>
            <a href="/" class="inline-block px-8 py-3.5 bg-black hover:bg-red-600 text-white rounded-full text-xs font-bold uppercase tracking-widest transition-all shadow-xl font-mono">
              Bắt Đầu Trải Nghiệm
            </a>
          </div>
        </body>
      </html>
    `);
  }

  static async requestPasswordReset(req: Request, res: Response) {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Email là bắt buộc để yêu cầu khôi phục mật khẩu." });
    }

    const user = await AuthService.findUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: "Thành viên với email này không tồn tại trong hệ thống." });
    }

    const resetToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    (user as any).resetPasswordToken = resetToken;
    (user as any).resetPasswordExpires = new Date(Date.now() + 3600000); // 1 hour
    await user.save();

    // Publish reset password event
    broker.publish("reset_password_topic", {
      email: user.email,
      displayName: user.displayName,
      resetToken,
    });

    res.json({ message: "Yêu cầu khôi phục mật khẩu thành công! Vui lòng kiểm tra email của bạn để lấy liên kết thay đổi mật khẩu." });
  }

  static async renderResetPasswordPage(req: Request, res: Response) {
    const { token, email } = req.query;
    if (!token || !email) {
      return res.status(400).send("<h1>Lỗi</h1><p>Thiếu thông tin mã thông báo hoặc email trong liên kết.</p>");
    }

    const user = await AuthService.findUserByEmail(email as string);
    if (!user || (user as any).resetPasswordToken !== token || !(user as any).resetPasswordExpires || (user as any).resetPasswordExpires < new Date()) {
      return res.status(400).send(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Yêu Cầu Không Hợp Lệ | Tourum</title>
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css">
          </head>
          <body class="bg-gray-50 flex items-center justify-center min-h-screen p-6">
            <div class="max-w-md w-full bg-white rounded-3xl border border-black/5 p-10 shadow-2xl text-center">
              <span class="text-[10px] font-bold uppercase tracking-[0.3em] text-red-600 block mb-2">Password Reset Error</span>
              <h1 class="text-4xl font-serif font-black tracking-tight text-black mb-4">Link Hết Hạn!</h1>
              <p class="text-sm text-gray-500 leading-relaxed font-serif mb-8 italic">
                Liên kết đặt lại mật khẩu đã hết hạn hoặc không hợp lệ. Vui lòng yêu cầu một liên kết mới từ ứng dụng Tourum.
              </p>
              <a href="/" class="inline-block px-8 py-3.5 bg-black hover:bg-red-600 text-white rounded-full text-xs font-bold uppercase tracking-widest transition-all shadow-xl font-mono">
                Quay Lại Tourum
              </a>
            </div>
          </body>
        </html>
      `);
    }

    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Đặt Lại Mật Khẩu | Tourum</title>
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css">
          <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Space Grotesk', sans-serif; }
            .mono { font-family: 'JetBrains Mono', monospace; }
          </style>
        </head>
        <body class="bg-gray-50 flex items-center justify-center min-h-screen p-6">
          <div class="max-w-md w-full bg-white rounded-3xl border border-black/5 p-10 shadow-2xl">
            <div class="text-center mb-8">
              <span class="text-[10px] font-bold uppercase tracking-[0.3em] text-red-600 block mb-2">Member Recovery</span>
              <h1 class="text-3xl font-black tracking-tight text-black">Cài Đặt Mật Khẩu Mới</h1>
              <p class="text-xs text-gray-400 mt-2">Dành cho tài khoản <strong class="text-black">${email}</strong></p>
            </div>

            <div id="error-alert" class="hidden mb-4 p-4 bg-red-50 text-red-600 text-xs rounded-xl border border-red-100 font-medium"></div>
            <div id="success-state" class="hidden text-center py-6">
              <span class="text-4xl mb-4 block">🎉</span>
              <h2 class="text-xl font-bold text-black mb-2">Thao Tác Thành Công!</h2>
              <p class="text-sm text-gray-500 mb-6 italic leading-relaxed">Mật khẩu của bạn đã được cập nhật thành công. Hãy quay lại ứng dụng Tourum để đăng nhập ngay.</p>
              <a href="/" class="inline-block px-8 py-3.5 bg-black hover:bg-red-600 text-white rounded-full text-xs font-bold uppercase tracking-widest transition-all shadow-xl mono">Đăng Nhập</a>
            </div>

            <form id="reset-form" onsubmit="handleReset(event)" class="space-y-5">
              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">Mật khẩu mới</label>
                <input type="password" id="new-password" required minlength="6" placeholder="Ít nhất 6 ký tự..." class="w-full px-4 py-3 bg-gray-50 border border-transparent rounded-xl text-sm focus:outline-none focus:bg-white focus:border-red-500 transition-all">
              </div>
              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">Xác nhận mật khẩu mới</label>
                <input type="password" id="confirm-password" required minlength="6" placeholder="Nhập lại mật khẩu..." class="w-full px-4 py-3 bg-gray-50 border border-transparent rounded-xl text-sm focus:outline-none focus:bg-white focus:border-red-500 transition-all">
              </div>
              <button type="submit" id="submit-btn" class="w-full py-4 bg-black hover:bg-red-600 text-white rounded-full text-xs font-bold uppercase tracking-widest transition-all shadow-xl mono">
                Cập Nhật Mật Khẩu
              </button>
            </form>
          </div>

          <script>
            async function handleReset(event) {
              event.preventDefault();
              const newPassword = document.getElementById('new-password').value;
              const confirmPassword = document.getElementById('confirm-password').value;
              const errorAlert = document.getElementById('error-alert');
              const submitBtn = document.getElementById('submit-btn');

              errorAlert.classList.add('hidden');

              if (newPassword !== confirmPassword) {
                errorAlert.textContent = 'Mật khẩu xác nhận không khớp.';
                errorAlert.classList.remove('hidden');
                return;
              }

              if (newPassword.length < 6) {
                errorAlert.textContent = 'Mật khẩu mới phải từ 6 ký tự trở lên.';
                errorAlert.classList.remove('hidden');
                return;
              }

              submitBtn.disabled = true;
              submitBtn.textContent = 'ĐANG XỬ LÝ...';

              try {
                const response = await fetch('/api/auth/reset-password', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    email: '${email}',
                    token: '${token}',
                    newPassword
                  })
                });

                const data = await response.json();
                if (!response.ok) {
                  throw new Error(data.error || 'Đã xảy ra lỗi khi đặt lại mật khẩu.');
                }

                // Success
                document.getElementById('reset-form').classList.add('hidden');
                document.getElementById('success-state').classList.remove('hidden');
              } catch (err) {
                errorAlert.textContent = err.message;
                errorAlert.classList.remove('hidden');
                submitBtn.disabled = false;
                submitBtn.textContent = 'CẬP NHẬT MẬT KHẨU';
              }
            }
          </script>
        </body>
      </html>
    `);
  }

  static async executeResetPassword(req: Request, res: Response) {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword) {
      return res.status(400).json({ error: "Thiếu thông tin email, mã xác nhận hoặc mật khẩu mới." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "Mật khẩu mới phải từ 6 ký tự trở lên." });
    }

    const user = await AuthService.findUserByEmail(email);
    if (!user || (user as any).resetPasswordToken !== token || !(user as any).resetPasswordExpires || (user as any).resetPasswordExpires < new Date()) {
      return res.status(400).json({ error: "Token đặt lại mật khẩu không hợp lệ hoặc đã quá hạn." });
    }

    await AuthService.updatePassword(user._id.toString(), newPassword);

    (user as any).resetPasswordToken = undefined;
    (user as any).resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: "Thay đổi mật khẩu thành công!" });
  }

  static async verifyOTP(req: Request, res: Response) {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ error: "Email và mã OTP là bắt buộc." });
    }

    const savedOtp = await redisService.get(`otp:${email}`);
    if (!savedOtp) {
      return res.status(400).json({ error: "Mã OTP đã hết hạn hoặc không hợp lệ. Vui lòng bấm gửi lại để nhận mã mới." });
    }

    if (savedOtp !== otp.toString().trim()) {
      return res.status(400).json({ error: "Mã OTP nhập vào không chính xác." });
    }

    const user = await AuthService.findUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: "Tài khoản không tồn tại trong hệ thống." });
    }

    if ((user as any).isVerified) {
      await redisService.del(`otp:${email}`);
      return res.json({ message: "Tài khoản của bạn đã được xác thực hoàn tất trước đó rồi!" });
    }

    (user as any).isVerified = true;
    (user as any).verificationToken = undefined;
    await user.save();

    // Clean up OTP from Redis
    await redisService.del(`otp:${email}`);

    res.json({ message: "Xác thực tài khoản thành công! Bạn có thể đăng nhập ngay bây giờ." });
  }

  static async logout(req: AuthenticatedRequest, res: Response) {
    try {
      if (req.token) {
        console.log(`[Redis Session] 🗑️ Revoking access token in Redis...`);
        await redisService.del(`jwt:access:${req.token}`);
      }
      const { refreshToken } = req.body;
      if (refreshToken) {
        console.log(`[Redis Session] 🗑️ Revoking refresh token in Redis...`);
        await redisService.del(`jwt:refresh:${refreshToken}`);
      }
    } catch (err: any) {
      console.error(`[Redis Session] Error during logout key removal:`, err.message || err);
    }
    res.json({ message: "Đăng xuất thành công!" });
  }

  static async refresh(req: Request, res: Response) {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ error: "Refresh token is required." });
    }

    try {
      // 1. Verify existence in Redis
      const userId = await redisService.get(`jwt:refresh:${refreshToken}`);
      if (!userId) {
        console.log(`[Redis Session] 🛑 Refresh token rejected: not found or expired in Redis.`);
        return res.status(401).json({ error: "Refresh token is invalid or expired." });
      }

      // 2. Verify JWT signature & type
      jwt.verify(refreshToken, JWT_SECRET, async (err: any, decoded: any) => {
        if (err || !decoded || !decoded.isRefresh) {
          console.log(`[Redis Session] 🛑 Decryption failed or not a refresh token:`, err?.message || 'Invalid type');
          return res.status(401).json({ error: "Refresh token verification failed." });
        }

        // 3. Generate a new Access Token valid for 15 minutes
        const accessToken = jwt.sign({ id: decoded.id, email: decoded.email, isRefresh: false }, JWT_SECRET, { expiresIn: '15m' });
        
        // 4. Record the new Access Token in Redis
        await redisService.set(`jwt:access:${accessToken}`, decoded.id, 15 * 60);
        console.log(`[Redis Session] 🔄 Re-issued new access token for user ${decoded.id}.`);
        
        return res.json({ accessToken });
      });
    } catch (err: any) {
      console.error(`[Redis Session] 🚨 Unexpected error in refreshing token:`, err.message || err);
      return res.status(500).json({ error: "Internal server error." });
    }
  }
}

