import { useEffect, useRef } from 'react';
import styles from './GoogleSignInButton.module.css';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const scriptUrl = 'https://accounts.google.com/gsi/client';
let sdkPromise;

function loadGoogleIdentityServices() {
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google.accounts.id);
  }

  sdkPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;

    function handleFailure() {
      script.remove();
      reject(new Error('Google Identity Services did not load.'));
    }

    script.addEventListener(
      'load',
      () => {
        const sdk = window.google?.accounts?.id;
        if (sdk) {
          resolve(sdk);
        } else {
          handleFailure();
        }
      },
      { once: true },
    );
    script.addEventListener('error', handleFailure, { once: true });
    document.head.append(script);
  }).catch((error) => {
    sdkPromise = undefined;
    throw error;
  });

  return sdkPromise;
}

export default function GoogleSignInButton({ onCredential, onLoadError }) {
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!clientId) {
      return;
    }

    const host = buttonRef.current;
    let active = true;

    loadGoogleIdentityServices()
      .then((sdk) => {
        if (!active) {
          return;
        }

        sdk.initialize({
          callback: (response) => {
            if (active) {
              onCredential(response);
            }
          },
          client_id: clientId,
          ux_mode: 'popup',
        });
        sdk.renderButton(host, {
          logo_alignment: 'center',
          shape: 'rectangular',
          size: 'large',
          text: 'signin_with',
          theme: 'outline',
          type: 'standard',
          width: Math.min(400, host.clientWidth),
        });
      })
      .catch(() => {
        if (active) {
          onLoadError('Unable to load Google sign-in. Please try again.');
        }
      });

    return () => {
      active = false;
      host.replaceChildren();
    };
  }, [onCredential, onLoadError]);

  if (!clientId) {
    return (
      <p className="form-error" role="alert">
        Google sign-in is not configured.
      </p>
    );
  }

  return <div className={styles.host} ref={buttonRef} />;
}
