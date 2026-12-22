import { ProductForm } from '@/components/admin/product-form';

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await params;
  return <ProductForm productId={p.id} />;
}
