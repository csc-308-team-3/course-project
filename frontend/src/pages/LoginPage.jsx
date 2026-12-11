import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { login, loginWithGoogle } from '../services/auth';
import GoogleSignInButton from '../components/auth/GoogleSignInButton';
import AuthLayout from '../components/auth/AuthLayout';

function LoginPage() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleGoogleCredential = useCallback(
    async ({ credential }) => {
      setError('');
      setIsSubmitting(true);

      try {
        const { user } = await loginWithGoogle(credential);
        setUser(user);
        navigate(user.householdId ? '/household' : '/no-household');
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setIsSubmitting(false);
      }
    },
    [navigate, setUser],
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const { user } = await login({ email, password });
      setUser(user);
      navigate(user.householdId ? '/household' : '/no-household');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout eyebrow="WHOSE CHORE IS IT?" subtitle="Do your chores, mate!">
      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <div className="password-row">
          <label htmlFor="password">Password</label>
          <button type="button" className="text-button">
            Forgot password?
          </button>
        </div>

        <input
          id="password"
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="primary-button"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Logging in…' : 'Log In'}
        </button>
      </form>

      <div className="divider">
        <span />
        <p>OR</p>
        <span />
      </div>

      <GoogleSignInButton
        onCredential={handleGoogleCredential}
        onLoadError={setError}
      />

      <p className="create-account">
        New here?{' '}
        <button type="button" onClick={() => navigate('/register')}>
          Create an account
        </button>
      </p>
    </AuthLayout>
  );
}

export default LoginPage;
