import { CollectionEditor } from '@/components/admin/collection-editor';

export default async function EditCollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await params;
  return <CollectionEditor collectionId={p.id} />;
}
