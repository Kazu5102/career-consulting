
// services/authService.ts
// v6.49 - 2026-07-03 - パスワード設定の追加（1qazxcv, banban2026, nomusan1010のサポート）
export const AUTH_VERSION = "6.49";

const DEFAULT_PASSWORDS = ['1qazxcv', 'banban2026', 'nomusan1010'];

export const getStoredPasswords = (): string[] => {
    // 環境変数が設定されていない場合はデフォルトを使用
    const envPassword = import.meta.env.VITE_ADMIN_PASSWORD;
    if (!envPassword) {
        return DEFAULT_PASSWORDS;
    }
    // カンマ区切りで複数のパスワードを配列として返す
    return envPassword.split(',').map((p: string) => p.trim()).filter((p: string) => p.length > 0);
};

export const checkPassword = (password: string): boolean => {
    // 複数のパスワードのいずれかに一致するか確認
    return getStoredPasswords().includes(password);
};

export const setPassword = (newPassword: string, currentPassword: string): { success: boolean; message: string } => {
    return { success: false, message: '現在のシステム設定では、パスワードの変更はサーバー（環境変数）からのみ可能です。対象の環境変数(VITE_ADMIN_PASSWORD)にカンマ区切りで追加してください。' };
};
