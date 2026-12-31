import React, { createContext, useContext, useState } from 'react';
import { UserSession } from '@/types/models';

const SESSION_STORAGE_KEY = 'myvt_user_session_v1';

interface SessionContextValue {
  session: UserSession | null;
  saveSession: (nextSession: UserSession) => void;
  clearSession: () => void;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

// Đọc phiên đã lưu từ localStorage một cách an toàn
function readStoredSession(): UserSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserSession>;
    if (!parsed.roomKey || !parsed.displayName || !parsed.avatar) {
      return null;
    }
    return {
      roomKey: parsed.roomKey,
      displayName: parsed.displayName,
      avatar: parsed.avatar,
    };
  } catch {
    return null;
  }
}

export const SessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<UserSession | null>(() => readStoredSession());

  const saveSession = (nextSession: UserSession) => {
    setSession(nextSession);
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
    } catch {
      // Bỏ qua lỗi quota trong chế độ riêng tư cực hạn
    }
  };

  const clearSession = () => {
    setSession(null);
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Bỏ qua nếu không thể xóa storage
    }
  };

  return (
    <SessionContext.Provider value={{ session, saveSession, clearSession }}>
      {children}
    </SessionContext.Provider>
  );
};

// Hook truy cập thông tin mã phòng & người dùng hiện tại
export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return ctx;
}
