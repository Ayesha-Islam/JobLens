import { beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import { ProfileController } from '../../src/controllers/profile.controller';

vi.mock('bcryptjs', () => ({
    default: {
        hash: vi.fn(),
        compare: vi.fn(),
    },
}));

function createRes() {
    return {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
    };
}

describe('ProfileController', () => {
    let db: any;
    let controller: ProfileController;
    let res: ReturnType<typeof createRes>;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => { });

        db = {
            user: {
                findUnique: vi.fn(),
                update: vi.fn(),
                delete: vi.fn(),
            },
        };

        controller = new ProfileController(db);
        res = createRes();
    });

    it('updates the display name', async () => {
        db.user.update.mockResolvedValue({
            id: 7,
            email: 'ayesha@example.com',
            name: 'Ayesha Islam',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
        });

        const req: any = { user: { id: 7 }, body: { name: '  Ayesha   Islam ' } };

        await controller.updateProfile(req, res as any);

        expect(db.user.update).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 7 },
                data: { name: 'Ayesha Islam' },
            })
        );
        expect(res.status).toHaveBeenCalledWith(200);
    });

    it('rejects a too-short display name', async () => {
        const req: any = { user: { id: 7 }, body: { name: 'A' } };

        await controller.updateProfile(req, res as any);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.user.update).not.toHaveBeenCalled();
    });

    it('rejects unauthenticated profile updates', async () => {
        await controller.updateProfile({ body: { name: 'Ayesha Islam' } } as any, res as any);

        expect(res.status).toHaveBeenCalledWith(401);
    });

    it('changes the password and bumps the token version', async () => {
        db.user.findUnique.mockResolvedValue({ id: 7, password: 'hashed' });
        (bcrypt.compare as any).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        (bcrypt.hash as any).mockResolvedValue('new-hash');
        db.user.update.mockResolvedValue({ id: 7 });

        const req: any = {
            user: { id: 7 },
            body: { currentPassword: 'old-password', newPassword: 'new-password' },
        };

        await controller.changePassword(req, res as any);

        expect(db.user.update).toHaveBeenCalledWith({
            where: { id: 7 },
            data: { password: 'new-hash', tokenVersion: { increment: 1 } },
        });
        expect(res.status).toHaveBeenCalledWith(200);
    });

    it('rejects a wrong current password', async () => {
        db.user.findUnique.mockResolvedValue({ id: 7, password: 'hashed' });
        (bcrypt.compare as any).mockResolvedValue(false);

        const req: any = {
            user: { id: 7 },
            body: { currentPassword: 'wrong', newPassword: 'new-password' },
        };

        await controller.changePassword(req, res as any);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.user.update).not.toHaveBeenCalled();
    });

    it('rejects a short new password', async () => {
        const req: any = {
            user: { id: 7 },
            body: { currentPassword: 'old', newPassword: 'short' },
        };

        await controller.changePassword(req, res as any);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.user.update).not.toHaveBeenCalled();
    });

    it('rejects reusing the current password', async () => {
        db.user.findUnique.mockResolvedValue({ id: 7, password: 'hashed' });
        (bcrypt.compare as any).mockResolvedValue(true);

        const req: any = {
            user: { id: 7 },
            body: { currentPassword: 'same-password', newPassword: 'same-password' },
        };

        await controller.changePassword(req, res as any);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.user.update).not.toHaveBeenCalled();
    });

    it('deletes the account when the password matches', async () => {
        db.user.findUnique.mockResolvedValue({ id: 7, password: 'hashed' });
        (bcrypt.compare as any).mockResolvedValue(true);
        db.user.delete.mockResolvedValue({ id: 7 });

        const req: any = { user: { id: 7 }, body: { password: 'secret' } };

        await controller.deleteAccount(req, res as any);

        expect(db.user.delete).toHaveBeenCalledWith({ where: { id: 7 } });
        expect(res.status).toHaveBeenCalledWith(200);
    });

    it('rejects account deletion with a wrong password', async () => {
        db.user.findUnique.mockResolvedValue({ id: 7, password: 'hashed' });
        (bcrypt.compare as any).mockResolvedValue(false);

        const req: any = { user: { id: 7 }, body: { password: 'wrong' } };

        await controller.deleteAccount(req, res as any);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.user.delete).not.toHaveBeenCalled();
    });

    it('rejects account deletion without a password', async () => {
        const req: any = { user: { id: 7 }, body: {} };

        await controller.deleteAccount(req, res as any);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(db.user.delete).not.toHaveBeenCalled();
    });
});
