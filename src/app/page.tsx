import { getPublicPromoSettings } from '@/lib/promo';
import { getLmsState } from '@/lib/lmsStore';
import HomePageClient from './HomePageClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function HomePage() {
  const [initialPromo, lmsState] = await Promise.all([
    getPublicPromoSettings(),
    getLmsState(),
  ]);

  const initialCourses = lmsState.courses.map((c) => ({
    ...c,
    lesson_count: lmsState.lessons.filter((l) => l.course_id === c.id && l.is_published).length,
  }));

  return <HomePageClient initialPromo={initialPromo} initialCourses={initialCourses} />;
}
