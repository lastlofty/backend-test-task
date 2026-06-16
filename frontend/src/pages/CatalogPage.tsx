import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createOrder, fetchProducts } from '../api/client';
import { errorMessage } from '../api/error';
import type { Paginated, Product } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../components/CartContext';

const PAGE_SIZE = 6;

export function CatalogPage() {
  const [data, setData] = useState<Paginated<Product> | null>(null);
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const { add } = useCart();

  useEffect(() => {
    let active = true;
    fetchProducts({ category: category || undefined, page, limit: PAGE_SIZE })
      .then((res) => active && setData(res))
      .catch((err) => active && setError(errorMessage(err)));
    return () => {
      active = false;
    };
  }, [category, page]);

  const categories = ['', 'peripherals', 'displays', 'accessories', 'audio'];

  return (
    <div className="layout">
      <section>
        <div className="toolbar">
          <label>
            Категория:{' '}
            <select
              value={category}
              onChange={(e) => {
                setPage(1);
                setCategory(e.target.value);
              }}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c || 'все'}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error && <p className="error">{error}</p>}

        <div className="grid">
          {data?.items.map((p) => {
            const available = p.stock - p.reserved;
            return (
              <article key={p.id} className="card">
                <h3>{p.name}</h3>
                <p className="muted">{p.category}</p>
                <p className="price">{p.price}</p>
                <p className="muted">Доступно: {available}</p>
                <button disabled={available <= 0} onClick={() => add(p)}>
                  В корзину
                </button>
              </article>
            );
          })}
        </div>

        {data && data.pages > 1 && (
          <div className="pager">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Назад
            </button>
            <span>
              {data.page} / {data.pages}
            </span>
            <button
              disabled={page >= data.pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Вперёд
            </button>
          </div>
        )}
      </section>

      <Cart />
    </div>
  );
}

function Cart() {
  const { lines, setQuantity, remove, clear } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const total = lines
    .reduce((sum, l) => sum + Number(l.product.price) * l.quantity, 0)
    .toFixed(2);

  const checkout = async () => {
    setError('');
    setDone('');
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      const order = await createOrder(
        lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      );
      clear();
      setDone(`Заказ создан: ${order.id}`);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <aside className="cart">
      <h2>Корзина</h2>
      {lines.length === 0 && <p className="muted">Пусто</p>}
      {lines.map((l) => (
        <div key={l.product.id} className="cart-line">
          <span>{l.product.name}</span>
          <input
            type="number"
            min={1}
            value={l.quantity}
            onChange={(e) => setQuantity(l.product.id, Number(e.target.value))}
          />
          <button className="link-button" onClick={() => remove(l.product.id)}>
            ×
          </button>
        </div>
      ))}
      {lines.length > 0 && (
        <>
          <p className="cart-total">Итого: {total}</p>
          <button onClick={checkout}>Оформить заказ</button>
        </>
      )}
      {error && <p className="error">{error}</p>}
      {done && <p className="success">{done}</p>}
    </aside>
  );
}
