import { useEffect, useState } from 'react';
import { fetchTopProducts } from '../api/client';
import { errorMessage } from '../api/error';
import type { TopProduct } from '../api/types';

export function AnalyticsPage() {
  const [items, setItems] = useState<TopProduct[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchTopProducts()
      .then(setItems)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const max = Math.max(1, ...items.map((i) => i.orderCount));

  return (
    <div>
      <h1>Топ-5 товаров за 30 дней</h1>
      {error && <p className="error">{error}</p>}
      {items.length === 0 && !error && <p className="muted">Нет данных</p>}

      <ul className="bars">
        {items.map((i) => (
          <li key={i.productId} className="bar-row">
            <span className="bar-label">{i.name}</span>
            <span className="bar-track">
              <span
                className="bar-fill"
                style={{ width: `${(i.orderCount / max) * 100}%` }}
              />
            </span>
            <span className="bar-value">
              {i.orderCount} зак. / {i.totalQuantity} шт.
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
