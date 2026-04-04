import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useAuthStore } from '../../stores/authStore';
import { useAppStore } from '../../stores/appStore';
import { api } from '../../lib/api';

export function AuthPanel() {
  const { isAuthPromptOpen, closeAuthPrompt, setUser, config } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async (credential: string) => {
    setLoading(true);
    setError(null);
    try {
      const { user } = await api.exchangeGoogleToken(credential);
      setUser(user);
      // Navigate to pendingReturnTo or /app
      const returnTo = useAppStore.getState().pendingReturnTo || '/app';
      useAppStore.getState().setPendingReturnTo(null);
      window.history.pushState(null, '', returnTo);
      window.dispatchEvent(new PopStateEvent('popstate'));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      if (msg.includes('đã được đăng ký')) setError(msg);
      else if (msg.includes('Too many') || msg.includes('429')) setError('Quá nhiều lần thử. Vui lòng thử lại sau.');
      else setError('Không thể đăng nhập. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  if (!config?.enabled) return null;

  return (
    <Dialog open={isAuthPromptOpen} onClose={closeAuthPrompt} title="Login">
      <div className="flex flex-col items-center gap-5">
        <div className="text-4xl">🧠</div>
        <h2 className="font-['DM_Serif_Display',serif] text-xl text-text">
          Welcome to MindPool
        </h2>
        <p className="text-sm text-text-muted text-center max-w-[300px]">
          Login to create Mindpools and discuss with AI experts.
        </p>

        {error && (
          <div className="w-full px-3 py-2 rounded bg-red/10 border border-red/20 text-red text-xs text-center">
            {error}
          </div>
        )}

        <div className={loading ? 'opacity-50 pointer-events-none' : ''}>
          <GoogleLogin
            onSuccess={(response) => {
              if (response.credential) {
                handleGoogleLogin(response.credential);
              }
            }}
            onError={() => {
              setError('Authentication failed. Please try again.');
            }}
            size="large"
            width="300"
            text="signin_with"
            shape="rectangular"
          />
        </div>

        <p className="text-[10px] text-text-dim text-center max-w-[280px]">
          By continuing, you agree to our{' '}
          <a href="/terms" className="underline hover:text-text-muted">Terms</a> and{' '}
          <a href="/privacy" className="underline hover:text-text-muted">Privacy Policy</a>.
        </p>
      </div>
    </Dialog>
  );
}
