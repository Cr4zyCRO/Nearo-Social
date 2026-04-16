import { observer } from 'mobx-react-lite';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import authStore from '../../stores/authStore';
import { GOOGLE_CLIENT_ID } from '../../utils/constants';

const GoogleAuthButton = observer(() => {
  const navigate = useNavigate();
  const googleButtonRef = useRef(null);

  useEffect(() => {
    const setupGoogle = () => {
      if (window.google && googleButtonRef.current) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response) => {
            const success = await authStore.loginWithGoogle(response.credential);
            if (success) navigate('/');
          },
          ux_mode: 'popup',
        });

        // Google will render the OFFICIAL button inside this div
        window.google.accounts.id.renderButton(
          googleButtonRef.current,
          { theme: 'outline', size: 'large', width: '100%', text: 'continue_with' }
        );
      }
    };

    // If the script is already loaded, run setup. If not, wait for it.
    if (window.google) {
      setupGoogle();
    } else {
      const script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
      if (script) script.addEventListener('load', setupGoogle);
    }
  }, [navigate]);

  return (
    <div style={{ width: '100%', minHeight: '40px' }}>
      {/* IMPORTANT: Use a div, NOT a button. 
          Google will inject the real button here. 
      */}
      <div ref={googleButtonRef}></div>
      {authStore.isLoading && <p style={{ textAlign: 'center' }}>Connecting...</p>}
    </div>
  );
});

export default GoogleAuthButton;