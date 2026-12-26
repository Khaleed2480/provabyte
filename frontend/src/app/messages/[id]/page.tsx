"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import Thread from "@/components/chat/Thread";
import { useSession } from "@/lib/session";

function ThreadPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  return user && <Thread key={id} id={id} user={user} />;
}

export default function Page() {
  return (
    <Suspense>
      <ThreadPage />
    </Suspense>
  );
}
