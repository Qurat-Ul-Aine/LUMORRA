import { PRODUCTS } from '@/src/data/products';
import { SELLERS } from '@/src/data/sellers';
import { Product, Seller } from '@/src/types';
import { simulateNetwork } from './client';

export async function getSellers(): Promise<Seller[]> {
  return simulateNetwork([...SELLERS], 100);
}

export async function getVerifiedSellers(): Promise<Seller[]> {
  return simulateNetwork(
    SELLERS.filter((s) => s.verified),
    100
  );
}

export async function getSellerById(id: string): Promise<Seller | undefined> {
  return SELLERS.find((s) => s.id === id);
}

export async function getSellerBySlug(slug: string): Promise<Seller | null> {
  const found = SELLERS.find((s) => s.slug === slug || s.id === slug) || null;
  return simulateNetwork(found, 120);
}

export async function getSellerProducts(sellerId: string): Promise<Product[]> {
  return simulateNetwork(
    PRODUCTS.filter((p) => p.sellerId === sellerId),
    120
  );
}
