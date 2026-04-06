"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function TypeRedirect() {
  const router = useRouter();
  useEffect(() => {
    // If user lands on /reports/strategic, etc. without an ID, redirect to the main hub
    router.push("/reports");
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
       <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
