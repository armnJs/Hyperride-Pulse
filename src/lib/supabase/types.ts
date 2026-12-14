export type UserStatus = "active" | "suspended";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  status: UserStatus;
  is_super_admin: boolean;
  permissions_version: number;
  created_at: string;
  last_login_at: string | null;
}

export interface Role {
  id: string;
  key: string;
  name: string;
  description: string | null;
  is_system: boolean;
  created_by: string | null;
  created_at: string;
}

export interface ModuleRecord {
  key: string;
  name: string;
  sort_order: number;
}

export interface PageRecord {
  id: string;
  module_key: string;
  path: string;
  name: string;
}

export interface PermissionRecord {
  id: string;
  module_key: string;
  page_id: string | null;
  action: string;
}

export interface UserAccess {
  is_super_admin: boolean;
  status: UserStatus;
  permissions_version: number;
  roles: string[];
  permissions: string[]; // format: "module:page_or_*:action"
}
