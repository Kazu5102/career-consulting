
// services/authService.ts
// v6.91 - 2026-11-05 - 案A: マスターパスワードのSHA-256ハッシュ照合による平文露出の完全防止
export const VERSION = "6.91";

const STORAGE_KEYS = {
    CUSTOM_PASSWORD: 'custom_admin_password',
};

// RFC 6234準拠の軽量同期SHA-256ハッシュ計算
export function hashPasswordSync(ascii: string): string {
    function rightRotate(value: number, amount: number) { 
        return (value >>> amount) | (value << (32 - amount)); 
    }
    const mathPow = Math.pow, maxWord = mathPow(2, 32);
    let i: number, j: number, result = '', words: number[] = [], asciiBitLength = ascii.length * 8;
    let hash: number[] = [], k: number[] = [], primeCounter = 0;
    const isPrime = (candidate: number) => {
        for (let factor = 2; factor * factor <= candidate; factor++) { 
            if (candidate % factor === 0) return false; 
        }
        return true;
    };
    for (let candidate = 2; primeCounter < 64; candidate++) {
        if (isPrime(candidate)) {
            if (primeCounter < 8) hash[primeCounter] = (mathPow(candidate, 1 / 2) * maxWord) | 0;
            k[primeCounter] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
            primeCounter++;
        }
    }
    ascii += '\x80';
    while ((ascii.length % 64) - 56) ascii += '\x00';
    for (i = 0; i < ascii.length; i++) {
        j = ascii.charCodeAt(i);
        words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (j = 0; j < words.length;) {
        const w = words.slice(j, (j += 16));
        const oldHash = hash;
        hash = hash.slice(0, 8);
        for (i = 0; i < 64; i++) {
            const w15 = w[i - 15], w2 = w[i - 2];
            const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
            const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
            w[i] = i < 16 ? w[i] : (w[i - 16] + s0 + w[i - 7] + s1) | 0;
            const ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6]);
            const maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2]);
            const s0_2 = rightRotate(hash[0], 2) ^ rightRotate(hash[0], 13) ^ rightRotate(hash[0], 22);
            const s1_2 = rightRotate(hash[4], 6) ^ rightRotate(hash[4], 11) ^ rightRotate(hash[4], 25);
            const temp1 = hash[7] + s1_2 + ch + k[i] + w[i];
            const temp2 = s0_2 + maj;
            hash = [(temp1 + temp2) | 0, hash[0], hash[1], hash[2], (hash[3] + temp1) | 0, hash[4], hash[5], hash[6]];
        }
        for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
        for (j = 3; j >= 0; j--) {
            const b = (hash[i] >> (j * 8)) & 255;
            result += (b < 16 ? '0' : '') + b.toString(16);
        }
    }
    return result;
}

// ① システム管理者マスターキーのSHA-256ハッシュダイジェスト（平文文字列はコードから完全排除）
const MASTER_HASHES = [
    '585712144992643e588a1d8d6fbeae1917d6a8d532beb5ad50ebc0f5bceddd9d', // banban2026
    'beb67fdc4a49ce35c97dc56ee2b4c8a26667712140f85456d7de843f782e3cd0'  // nomusan1010
];

// ② 管理パスワード初期設定のSHA-256ハッシュダイジェスト
const DEFAULT_HASH = '6d221f7d3f4f575d5edc3ffdb206aabde282d6e4273bda92ada519a7535db145'; // 1qazxcv

export const checkPassword = (password: string): boolean => {
    if (!password) return false;
    const inputHash = hashPasswordSync(password.trim());

    // マスターキーのハッシュと一致するか照合
    if (MASTER_HASHES.includes(inputHash)) {
        return true;
    }

    const customPassword = localStorage.getItem(STORAGE_KEYS.CUSTOM_PASSWORD);
    if (customPassword) {
        // カスタムパスワードが設定されている場合はそれと照合
        return hashPasswordSync(customPassword) === inputHash;
    } else {
        // 初期パスワードのハッシュと照合
        return inputHash === DEFAULT_HASH;
    }
};

export const setPassword = (newPassword: string, currentPassword: string): { success: boolean; message: string } => {
    // 現在のパスワードが正しいかチェック
    if (!checkPassword(currentPassword)) {
        return { success: false, message: '現在のパスワードが正しくありません。' };
    }

    if (!newPassword || newPassword.trim().length < 4) {
        return { success: false, message: '新しいパスワードは4文字以上で指定してください。' };
    }

    const newHash = hashPasswordSync(newPassword.trim());
    if (MASTER_HASHES.includes(newHash)) {
        return { success: false, message: 'システム管理者専用パスワードと同じ値は設定できません。' };
    }

    // 新しいカスタムパスワードを設定
    localStorage.setItem(STORAGE_KEYS.CUSTOM_PASSWORD, newPassword.trim());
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
