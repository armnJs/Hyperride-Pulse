"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { UserAccess } from "@/lib/supabase/types";
import { canPerform } from "@/lib/rbac/permissions";
import type { ActionKey, ModuleKey } from "@/lib/rbac/registry";

function parseJwtAccess(user: User | null): UserAccess | null {
  const raw = user?.app_metadata?.hyperride_access;
  if (
    raw &&
    typeof raw === "object" &&
    "status" in raw &&
    "is_super_admin" in raw &&
    Array.isArray((raw as UserAccess).permissions) &&
    Array.isArray((raw as UserAccess).roles)
  ) {
    return raw as UserAccess;
  }
  return null;
}

export interface UsePermissionsResult {
  access: UserAccess | null;
  loading: boolean;
  can: (
    module: ModuleKey | string,
    page: string | null,
    action: ActionKey | string
  ) => boolean;
}

export function usePermissions(): UsePermissionsResult {
  const [access, setAccess] = useState<UserAccess | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function resolveAccess(user: User | null) {
      if (!user) {
        if (active) {
          setAccess(null);
          setLoading(false);
        }
        return;
      }

      const jwtAccess = parseJwtAccess(user);
      if (jwtAccess) {
        if (active) {
          setAccess(jwtAccess);
          setLoading(false);
        }
        return;
      }

      const { data, error } = await supabase.rpc("get_user_access", {
        uid: user.id,
      });

      if (!active) return;

      if (error || !data) {
        setAccess(null);
      } else {
        setAccess(data as UserAccess);
      }
      setLoading(false);
    }

    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      await resolveAccess(user);
    }

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void resolveAccess(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const can = useCallback(
    (
      module: ModuleKey | string,
      page: string | null,
      action: ActionKey | string
    ): boolean => canPerform(access, module, page, action),
    [access]
  );

  return { access, loading, can };
}

export interface CanProps {
  module: ModuleKey | string;
  page?: string | null;
  action: ActionKey | string;
  fallback?: ReactNode;
  children?: ReactNode;
}

export function Can({
  module,
  page = null,
  action,
  fallback = null,
  children,
}: CanProps): ReactNode {
  const { can, loading } = usePermissions();

  if (loading) {
    return null;
  }

  return can(module, page, action) ? (children ?? null) : fallback;
}
