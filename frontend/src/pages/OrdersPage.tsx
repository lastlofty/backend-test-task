import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { changeOrderStatus, fetchOrders } from '../api/client';
import { errorMessage } from '../api/error';
import type { Order, OrderStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';

// Mirrors the state machine on the API.
const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['done'],
  done: [],
  cancelled: [],
};

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState('');
  const { isAuthenticated } = useAuth();

  const load = useCallback(() => {
    fetchOrders()
      .then(setOrders)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(load, [load]);

  const move = async (id: string, status: OrderStatus) => {
    setError('');
    try {
      await changeOrderStatus(id, status);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div>
      <h1>Заказы</h1>
      {!isAuthenticated && (
        <p className="muted">
          Смена статуса доступна после <Link to="/login">входа</Link>.
        </p>
      )}
      {error && <p className="error">{error}</p>}
      {orders.length === 0 && <p className="muted">Заказов нет</p>}

      <table className="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Статус</th>
            <th>Сумма</th>
            <th>Позиции</th>
            <th>Действия</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td className="mono">{o.id.slice(0, 8)}</td>
              <td>
                <span className={`status status--${o.status}`}>{o.status}</span>
              </td>
              <td>{o.total}</td>
              <td>{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
              <td>
                {NEXT_STATUSES[o.status].map((s) => (
                  <button
                    key={s}
                    className="small"
                    disabled={!isAuthenticated}
                    onClick={() => move(o.id, s)}
                  >
                    {s}
                  </button>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
