import axios from 'axios';
import type {
  Order,
  OrderStatus,
  Paginated,
  Product,
  TopProduct,
} from './types';

const TOKEN_KEY = 'token';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export async function login(email: string, password: string) {
  const { data } = await api.post<{ accessToken: string }>('/auth/login', {
    email,
    password,
  });
  return data.accessToken;
}

export async function fetchProducts(params: {
  category?: string;
  page?: number;
  limit?: number;
}) {
  const { data } = await api.get<Paginated<Product>>('/products', { params });
  return data;
}

export async function createOrder(items: { productId: string; quantity: number }[]) {
  const { data } = await api.post<Order>('/orders', { items });
  return data;
}

export async function fetchOrders() {
  const { data } = await api.get<Order[]>('/orders');
  return data;
}

export async function changeOrderStatus(id: string, status: OrderStatus) {
  const { data } = await api.patch<Order>(`/orders/${id}/status`, { status });
  return data;
}

export async function fetchTopProducts() {
  const { data } = await api.get<TopProduct[]>('/analytics/top-products');
  return data;
}
