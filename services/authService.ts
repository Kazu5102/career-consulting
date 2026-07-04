
// services/authService.ts
// v6.62 - 2026-07-04 - セキュリティ保護層（パスワード変更・リセット・マスターキー機能）の実装と文言同期
export const VERSION = "6.62";

const STORAGE_KEYS = {
    CUSTOM_PASSWORD: 'custom_admin_password',
};

// ① システム管理用パスワード（管理者用、どの状況下でもアクセスでき、変更しやすい仕様とする）
const MASTER_PASSWORDS = ['banban2026', 'nomusan1010'];
// ② 管理パスワード初期設定：'1qazxcv'
const DEFAULT_PASSWORD = '1qazxcv';

export const getStoredPasswords = (): string[] => {
    const list = [...MASTER_PASSWORDS];
    const customPassword = localStorage.getItem(STORAGE_KEYS.CUSTOM_PASSWORD);
    
    if (customPassword) {
        // ③ 1qazxcvはパスワード変更を加えたら使用ができなくなる。
        list.push(customPassword);
    } else {
        list.push(DEFAULT_PASSWORD);
    }
    return list;
};

export const checkPassword = (password: string): boolean => {
    // マスターキー、または有効なパスワードのいずれかに一致するか確認
    return getStoredPasswords().includes(password);
};

export const setPassword = (newPassword: string, currentPassword: string): { success: boolean; message: string } => {
    // 現在のパスワードが正しいかチェック
    if (!checkPassword(currentPassword)) {
        return { success: false, message: '現在のパスワードが正しくありません。' };
    }

    if (!newPassword || newPassword.trim().length < 4) {
        return { success: false, message: '新しいパスワードは4文字以上で指定してください。' };
    }

    if (MASTER_PASSWORDS.includes(newPassword)) {
        return { success: false, message: 'システム管理者専用パスワードと同じ値は設定できません。' };
    }

    // 新しいカスタムパスワードを設定
    localStorage.setItem(STORAGE_KEYS.CUSTOM_PASSWORD, newPassword);
    return { success: true, message: 'パスワードを変更しました。初期パスワード（1qazxcv）は無効化されました。' };
};

// ④ パスワードのリセットを行うと1qazxcvは復帰する
export const resetPassword = (currentPassword: string): { success: boolean; message: string } => {
    // 現在のパスワードが正しいかチェック（マスターパスワードまたはカスタムパスワード）
    if (!checkPassword(currentPassword)) {
        return { success: false, message: '現在のパスワードが正しくありません。' };
    }

    localStorage.removeItem(STORAGE_KEYS.CUSTOM_PASSWORD);
    return { success: true, message: 'パスワードをリセットしました。初期設定（1qazxcv）が有効になりました。' };
};

export const isCustomPasswordSet = (): boolean => {
    return !!localStorage.getItem(STORAGE_KEYS.CUSTOM_PASSWORD);
};
