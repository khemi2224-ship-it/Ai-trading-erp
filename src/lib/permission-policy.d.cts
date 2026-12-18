export type PermissionPolicyAction = 'view' | 'create' | 'edit' | 'approve' | 'reverse';
export declare const ACTION_COLUMNS: Readonly<Record<PermissionPolicyAction, string>>;
export declare function permissionColumn(action: string): string | null;
export declare function isPermissionAllowed(row: Record<string, unknown> | null | undefined, action: string): boolean;
export declare function isRolePermissionAllowed(roleCode: string, row: Record<string, unknown> | null | undefined, action: string): boolean;
export declare function normalizeModuleCode(moduleCode: string): string;
