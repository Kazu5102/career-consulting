
// services/authService.ts
// v6.50 - 2026-07-03 - 管理者パスワードのローカルストレージ優先＆初期・デフォルトへのリセット復旧ロジックの実装（案2）
import { STORAGE_KEYS } from '../constants';

export const AUTH_VERSION = "6.50";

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
    const savedPassword = localStorage.getItem(STORAGE_KEYS.ADMIN_PASSWORD);
    if (savedPassword) {
        // 独自設定されたカスタムパスワードがある場合はそれを最優先（初期パスワードでのログインは不可にする）
        return savedPassword === password;
    }
    // 未設定またはリセット時は、環境変数（またはデフォルト定義の3つ）のいずれかに一致すれば許可
    return getStoredPasswords().includes(password);
};

export const setPassword = (newPassword: string, currentPassword: string): { success: boolean; message: string } => {
    // 現在のパスワードが正しいかチェック
    if (!checkPassword(currentPassword)) {
        return { success: false, message: '現在のパスワードが正しくありません。' };
    }

    const trimmedNew = newPassword ? newPassword.trim() : '';
    if (trimmedNew.length < 4) {
        return { success: false, message: '新しいパスワードは4文字以上で設定してください。' };
    }

    try {
        localStorage.setItem(STORAGE_KEYS.ADMIN_PASSWORD, trimmedNew);
        return { success: true, message: 'パスワードを正常に変更しました。今後は新しいパスワードでのみログイン可能です。' };
    } catch (e) {
        return { success: false, message: 'ローカルストレージへの保存に失敗しました。' };
    }
};

/**
 * 管理者パスワードをデフォルト状態にリセット（復旧）します。
 * これにより初期パスワード（1qazxcv、banban2026、nomusan1010）でのアクセスが可能になります。
 */
export const resetToDefaultPassword = (currentPassword: string): { success: boolean; message: string } => {
    if (!checkPassword(currentPassword)) {
        return { success: false, message: '現在のパスワードが正しくありません。' };
    }

    try {
        localStorage.removeItem(STORAGE_KEYS.ADMIN_PASSWORD);
        return { success: true, message: 'パスワードを初期状態（デフォルト）にリセットしました。初期パスワードでログイン可能です。' };
    } catch (e) {
        return { success: false, message: 'リセットに失敗しました。' };
    }
};
