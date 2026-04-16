import { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Mail, Lock, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import authStore from '../../stores/authStore';
import GoogleAuthButton from './GoogleAuthButton';

const LoginForm = observer(() => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const success = await authStore.login(email, password);
    if (success) {
      navigate('/');
    }
  };

  return (
    <div className="auth-form-container">
      {authStore.error && (
        <div className="auth-error">
          <AlertCircle size={18} />
          <span>{authStore.error}</span>
        </div>
      )}

      <GoogleAuthButton />

      <div className="auth-divider">
        <span>OR</span>
      </div>

      <form onSubmit={handleSubmit} className="auth-form">
        <div className="input-group">
          <div className="input-icon">
            <Mail size={20} />
          </div>
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={authStore.isLoading}
          />
        </div>

        <div className="input-group">
          <div className="input-icon">
            <Lock size={20} />
          </div>
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={authStore.isLoading}
          />
        </div>

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={authStore.isLoading}
        >
          {authStore.isLoading ? (
            <span className="loading-spinner"></span>
          ) : (
            'Sign In'
          )}
        </button>
      </form>
    </div>
  );
});

export default LoginForm;