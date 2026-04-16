import { observer } from 'mobx-react-lite';
import AuthCard from '../components/auth/AuthCard';

const AuthPage = observer(() => {
  return (
    <div className="auth-page">
      <div className="auth-background"></div>
      <AuthCard />
    </div>
  );
});

export default AuthPage;