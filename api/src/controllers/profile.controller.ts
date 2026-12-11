import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const MIN_PASSWORD_LENGTH = 8;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 80;

export class ProfileController {
  constructor(private db: PrismaClient) {}

  async updateProfile(req: Request, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }

      const { name } = req.body ?? {};

      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ success: false, error: 'Name is required' });
      }

      const trimmed = name.trim().replace(/\s+/g, ' ');
      if (trimmed.length < MIN_NAME_LENGTH || trimmed.length > MAX_NAME_LENGTH) {
        return res.status(400).json({
          success: false,
          error: `Name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters`,
        });
      }

      const user = await this.db.user.update({
        where: { id: userId },
        data: { name: trimmed },
        select: { id: true, email: true, name: true, createdAt: true },
      });

      return res.status(200).json({ success: true, data: user });
    } catch (error) {
      console.error('Update Profile Error:', error);
      return res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }

  async changePassword(req: Request, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }

      const { currentPassword, newPassword } = req.body ?? {};

      if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Current and new password are required',
        });
      }

      if (newPassword.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({
          success: false,
          error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters`,
        });
      }

      const user = await this.db.user.findUnique({
        where: { id: userId },
        select: { id: true, password: true },
      });

      if (!user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }

      const matches = await bcrypt.compare(currentPassword, user.password);
      if (!matches) {
        return res.status(400).json({
          success: false,
          error: 'Current password is incorrect',
        });
      }

      const samePassword = await bcrypt.compare(newPassword, user.password);
      if (samePassword) {
        return res.status(400).json({
          success: false,
          error: 'New password must be different from the current password',
        });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await this.db.user.update({
        where: { id: userId },
        data: {
          password: hashedPassword,
          tokenVersion: { increment: 1 },
        },
      });

      return res.status(200).json({ success: true, data: { updated: true } });
    } catch (error) {
      console.error('Change Password Error:', error);
      return res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }

  async deleteAccount(req: Request, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }

      const { password } = req.body ?? {};

      if (typeof password !== 'string' || !password) {
        return res.status(400).json({ success: false, error: 'Password is required' });
      }

      const user = await this.db.user.findUnique({
        where: { id: userId },
        select: { id: true, password: true },
      });

      if (!user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }

      const matches = await bcrypt.compare(password, user.password);
      if (!matches) {
        return res.status(400).json({ success: false, error: 'Password is incorrect' });
      }

      await this.db.user.delete({ where: { id: userId } });

      return res.status(200).json({ success: true, data: { deleted: true } });
    } catch (error) {
      console.error('Delete Account Error:', error);
      return res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }
}
