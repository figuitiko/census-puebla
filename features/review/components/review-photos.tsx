"use client";

import { useRouter } from "next/navigation";
import { Photos } from "@/features/census/components/photos";

type Props = {
  unitId: string;
  submissionId: string;
  photos: { id: string }[];
  minPhotos: number;
  maxPhotos: number;
};

/** Reviewer-side photo editing: the same uploader as the capture wizard, refreshing the server page after each change. */
export function ReviewPhotos({ unitId, submissionId, photos, minPhotos, maxPhotos }: Props) {
  const router = useRouter();
  const refresh = () => router.refresh();

  return (
    <Photos
      unitId={unitId}
      submissionId={submissionId}
      photos={photos}
      minPhotos={minPhotos}
      maxPhotos={maxPhotos}
      disabled={false}
      hideHeader
      ensureSaved={async () => submissionId}
      onAdd={refresh}
      onRemove={refresh}
    />
  );
}
