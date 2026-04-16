import { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { User, Mail, Lock, AlertCircle, CheckCircle } from 'lucide-react';
import authStore from '../../stores/authStore';
import GoogleAuthButton from './GoogleAuthButton';

const RegisterForm = observer(({ onSuccess }) => {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    firstName: '',
    lastName: ''
  });
  const [showSuccess, setShowSuccess] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const success = await authStore.register({
      username: formData.username,
      email: formData.email,
      password: formData.password,
      first_name: formData.firstName,
      last_name: formData.lastName
    });

    if (success) {
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        onSuccess();
      }, 2000);
    }
  };

  if (showSuccess) {
    return (
      <div className="success-message">
        <CheckCircle size={64} className="success-icon" />
        <h3>Account Created!</h3>
        <p>Redirecting to login...</p>
      </div>
    );
  }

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
            <User size={20} />
          </div>
          <input
            type="text"
            name="username"
            placeholder="Username"
            value={formData.username}
            onChange={handleChange}
            required
            disabled={authStore.isLoading}
          />
        </div>

        <div className="input-row">
          <div className="input-group">
            <input
              type="text"
              name="firstName"
              placeholder="First name"
              value={formData.firstName}
              onChange={handleChange}
              disabled={authStore.isLoading}
            />
          </div>
          <div className="input-group">
            <input
              type="text"
              name="lastName"
              placeholder="Last name"
              value={formData.lastName}
              onChange={handleChange}
              disabled={authStore.isLoading}
            />
          </div>
        </div>

        <div className="input-group">
          <div className="input-icon">
            <Mail size={20} />
          </div>
          <input
            type="email"
            name="email"
            placeholder="Email address"
            value={formData.email}
            onChange={handleChange}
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
            name="password"
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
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
            'Create Account'
          )}
        </button>
      </form>  
    </div>
  );
});

export default RegisterForm;