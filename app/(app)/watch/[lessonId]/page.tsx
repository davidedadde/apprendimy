import { WatchClient } from "./watch-client";

export default async function WatchPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;
  return <WatchClient lessonId={lessonId} />;
}
