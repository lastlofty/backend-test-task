import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { CartProvider } from './components/CartContext';
import { CartBadge } from './components/CartBadge';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CatalogPage } from './pages/CatalogPage';
import { LoginPage } from './pages/LoginPage';
import { OrdersPage } from './pages/OrdersPage';

export default function App() {
  const { isAuthenticated, logout } = useAuth();

  return (
    <CartProvider>
      <header className="topbar">
        <nav className="nav">
          <NavLink to="/" end>
            Каталог
          </NavLink>
          <NavLink to="/orders">Заказы</NavLink>
          <NavLink to="/analytics">Аналитика</NavLink>
        </nav>
        <div className="topbar__right">
          <CartBadge />
          {isAuthenticated ? (
            <button className="link-button" onClick={logout}>
              Выйти
            </button>
          ) : (
            <NavLink to="/login">Войти</NavLink>
          )}
        </div>
      </header>

      <main className="content">
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </CartProvider>
  );
}
