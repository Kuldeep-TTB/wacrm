"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-3 text-center">
          <CardTitle>Password reset</CardTitle>
          <CardDescription>
            Use TinyTyke admin to reset staff passwords. This app shares the
            same credentials.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium"
          >
            Back to sign in
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
