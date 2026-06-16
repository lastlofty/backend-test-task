import { useCart } from './CartContext';

export function CartBadge() {
  const { count } = useCart();
  return (
    <span className="cart-badge" title="Товаров в корзине">
      Корзина: {count}
    </span>
  );
}
