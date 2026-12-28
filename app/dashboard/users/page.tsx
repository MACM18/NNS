"use client";
import { useAuth } from "@/contexts/auth-context";
import { UserManagementTabs } from "@/components/users/user-management-tabs";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function UsersPage() {
  const { user, role, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !["admin", "superadmin"].includes((role || "").toLowerCase())) {
      router.replace("/");
    }
  }, [role, loading, router]);

  if (loading || !["admin", "superadmin"].includes((role || "").toLowerCase())) {
    return null;
  }

  return (
    <div className='min-w-0 space-y-4 2xl:space-y-6'>
      <div data-page-toolbar><h1 className='text-2xl sm:text-3xl font-bold'>Users Management</h1></div>
      <UserManagementTabs />
    </div>
  );
}
