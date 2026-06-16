import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorMessage } from '../api/error';
import { useAuth } from '../auth/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@example.com');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
      navigate('/orders');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <h1>Вход</h1>
      <label>
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label>
        Пароль
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      <button type="submit">Войти</button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
