export interface Product {
  id: string;
  name: string;
  price: string;
  stock: number;
  reserved: number;
  category: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'shipped'
  | 'done'
  | 'cancelled';

export interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
  price: string;
}

export interface Order {
  id: string;
  status: OrderStatus;
  total: string;
  createdAt: string;
  items: OrderItem[];
}

export interface TopProduct {
  productId: string;
  name: string;
  orderCount: number;
  totalQuantity: number;
}
