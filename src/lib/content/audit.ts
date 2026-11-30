const ACTION_LABELS: Record<string, string> = {
  "workspace.created": "created the workspace",
  "workspace.updated": "updated the workspace",
  "contentType.created": "created a content type",
  "contentType.updated": "updated a content type",
  "contentType.deleted": "deleted a content type",
  "entry.created": "created an entry",
  "entry.updated": "saved changes to an entry",
  "entry.published": "published an entry",
  "entry.unpublished": "unpublished an entry",
  "entry.deleted": "deleted an entry",
  "entry.duplicated": "duplicated an entry",
  "entry.revision_restored": "restored a revision",
  "asset.uploaded": "uploaded an asset",
  "asset.updated": "updated an asset",
  "asset.deleted": "deleted an asset",
  "asset.replaced": "replaced an asset",
  "apiKey.created": "created an API key",
  "apiKey.revoked": "revoked an API key",
  "environment.created": "created an environment",
  "environment.deleted": "deleted an environment",
  "member.added": "added a member",
  "member.invited": "invited a member",
  "member.role_changed": "changed a member role",
  "member.removed": "removed a member",
};

export function auditActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/[._]/g, " ");
}
