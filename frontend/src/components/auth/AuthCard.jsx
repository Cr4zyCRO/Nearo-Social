import { useState } from 'react';
import { observer } from 'mobx-react-lite';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';

const AuthCard = observer(() => {
  const [isFlipped, setIsFlipped] = useState(false);

  return (
    <div className="auth-card-container">
      {/* FIX: Cleaned up the template literal syntax below */}
      <div className={`auth-card ${isFlipped ? 'flipped' : ''}`}>
        
        {/* Front Side - Login */}
        <div className="auth-card-face auth-card-front">
          <div className="auth-header">
            {/* <div className="auth-icon">
              <TwitterIcon size={40} strokeWidth={2.5} />
            </div> */}
            <h1 className="auth-title">Welcome to Nearo</h1>
            <p className="auth-subtitle">Connect with friends and the world</p>
          </div>

          <LoginForm />

          <div className="auth-divider">
            <span>New to Nearo?</span>
          </div>

          <button
            onClick={() => setIsFlipped(true)}
            className="auth-switch-btn"
          >
            Create an account
          </button>
        </div>

        {/* Back Side - Register */}
        <div className="auth-card-face auth-card-back">
          <div className="auth-header">
            {/* <div className="auth-icon">
              <TwitterIcon size={40} strokeWidth={2.5} />
            </div> */}
            <h1 className="auth-title">Join Nearo Today</h1>
            <p className="auth-subtitle">Create your account in seconds</p>
          </div>

          <RegisterForm onSuccess={() => setIsFlipped(false)} />

          <div className="auth-divider">
            <span>Already have an account?</span>
          </div>

          <button
            onClick={() => setIsFlipped(false)}
            className="auth-switch-btn"
          >
            Sign in instead
          </button>
        </div>
      </div>
    </div>
  );
});

export default AuthCard;