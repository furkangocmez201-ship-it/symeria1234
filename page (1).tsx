import { ArticleEditor } from '@/components/admin/article-editor';

export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const p = await params;
  return <ArticleEditor articleId={p.id} />;
}
