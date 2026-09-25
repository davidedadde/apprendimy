import { PracticeClient } from "./practice-client";

export default async function PracticePage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;
  return <PracticeClient lessonId={lessonId} />;
}
