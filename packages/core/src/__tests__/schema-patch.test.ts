import { describe, expect, test } from "bun:test";
import { AnalyticsOverviewQuerySchema } from "../schemas/analytics";
import {
  ApprovalsListQuerySchema,
  DecideApprovalSchema,
} from "../schemas/approvals";
import { AuditQuerySchema } from "../schemas/audit";
import {
  SetGroupRolesInputSchema,
  UpdateGroupInputSchema,
} from "../schemas/groups";
import { NotificationListQuerySchema } from "../schemas/notifications";
import { UpdateProfileInputSchema } from "../schemas/profile";
import {
  SimulateRbacInputSchema,
  UpdateRoleInputSchema,
} from "../schemas/rbac";
import {
  BulkRecordActionInputSchema,
  RecordsQuerySchema,
  UpdateRecordInputSchema,
} from "../schemas/records";
import {
  CreateApiKeyInputSchema,
  UpdateAppSettingsInputSchema,
} from "../schemas/settings";
import {
  AssignUserRolesInputSchema,
  BulkUserStatusInputSchema,
  UpdateUserInputSchema,
  UsersQuerySchema,
} from "../schemas/users";
import { CreateWebhookSchema, UpdateWebhookSchema } from "../schemas/webhooks";
import {
  SwitchWorkspaceInputSchema,
  UpdateWorkspaceSchema,
} from "../schemas/workspaces";

describe("update schemas omit Zod defaults", () => {
  test("UpdateRecordInputSchema keeps unspecified fields undefined", () => {
    const parsed = UpdateRecordInputSchema.parse({ title: "Only title" });
    expect(parsed.title).toBe("Only title");
    expect(parsed.priority).toBeUndefined();
    expect(parsed.status).toBeUndefined();
    expect(parsed.category).toBeUndefined();
  });

  test("UpdateRecordInputSchema rejects empty PATCH body", () => {
    expect(UpdateRecordInputSchema.safeParse({}).success).toBe(false);
  });

  test("UpdateRoleInputSchema rejects empty PATCH body", () => {
    expect(UpdateRoleInputSchema.safeParse({}).success).toBe(false);
  });

  test("UpdateUserInputSchema rejects empty PATCH body", () => {
    expect(UpdateUserInputSchema.safeParse({}).success).toBe(false);
    expect(UpdateUserInputSchema.safeParse({ name: "Renamed" }).success).toBe(
      true,
    );
  });

  test("UpdateProfileInputSchema allows partial fields and rejects empty PATCH", () => {
    expect(UpdateProfileInputSchema.safeParse({}).success).toBe(false);
    expect(
      UpdateProfileInputSchema.safeParse({ department: "Engineering" }).success,
    ).toBe(true);
    const parsed = UpdateProfileInputSchema.parse({ jobTitle: "Lead" });
    expect(parsed.name).toBeUndefined();
    expect(parsed.jobTitle).toBe("Lead");
  });

  test("UpdateAppSettingsInputSchema and UpdateWebhookSchema reject empty PATCH", () => {
    expect(UpdateAppSettingsInputSchema.safeParse({}).success).toBe(false);
    expect(UpdateWebhookSchema.safeParse({}).success).toBe(false);
    expect(UpdateWebhookSchema.safeParse({ status: "paused" }).success).toBe(
      true,
    );
    expect(UpdateGroupInputSchema.safeParse({}).success).toBe(false);
    expect(UpdateWorkspaceSchema.safeParse({}).success).toBe(false);
  });

  test("NotificationListQuerySchema treats string false as false", () => {
    const parsed = NotificationListQuerySchema.parse({
      unreadOnly: "false",
      includeArchived: "0",
    });
    expect(parsed.unreadOnly).toBe(false);
    expect(parsed.includeArchived).toBe(false);
  });

  test("CreateWebhookSchema has no client workspaceId field", () => {
    const parsed = CreateWebhookSchema.parse({
      name: "Events hook",
      url: "https://example.com/hook",
      events: ["records.updated"],
    });
    expect("workspaceId" in parsed).toBe(false);
  });

  test("SwitchWorkspaceInputSchema trims workspaceId", () => {
    const parsed = SwitchWorkspaceInputSchema.parse({
      workspaceId: "  ws_acme  ",
    });
    expect(parsed.workspaceId).toBe("ws_acme");
    expect(
      SwitchWorkspaceInputSchema.safeParse({ workspaceId: "   " }).success,
    ).toBe(false);
  });

  test("UpdateWorkspaceSchema keeps plan when only status changes", () => {
    const parsed = UpdateWorkspaceSchema.parse({ status: "suspended" });
    expect(parsed.status).toBe("suspended");
    expect(parsed.plan).toBeUndefined();
    expect(parsed.seatLimit).toBeUndefined();
  });

  test("role and group assignment schemas trim scoped ids", () => {
    expect(
      SetGroupRolesInputSchema.parse({
        roleIds: ["  role_acme_member  "],
      }).roleIds,
    ).toEqual(["role_acme_member"]);
    expect(
      AssignUserRolesInputSchema.safeParse({ roleIds: ["   "] }).success,
    ).toBe(false);
  });

  test("bulk action ids and webhook events trim", () => {
    expect(
      BulkRecordActionInputSchema.parse({
        ids: ["  rec_acm_001  "],
        action: "delete",
      }).ids,
    ).toEqual(["rec_acm_001"]);
    expect(
      BulkRecordActionInputSchema.safeParse({
        ids: ["rec_acm_001"],
        action: "setStatus",
      }).success,
    ).toBe(false);
    expect(
      BulkUserStatusInputSchema.safeParse({
        ids: ["  "],
        status: "suspended",
      }).success,
    ).toBe(false);
    expect(
      CreateWebhookSchema.parse({
        name: "Hook",
        url: "https://example.com/hook",
        events: ["  records.updated  "],
      }).events,
    ).toEqual(["records.updated"]);
  });

  test("list query schemas reject invalid enum filters", () => {
    expect(UsersQuerySchema.safeParse({ status: "bogus" }).success).toBe(false);
    expect(UsersQuerySchema.safeParse({ page: "bogus" }).success).toBe(false);
    expect(UsersQuerySchema.safeParse({ pageSize: "999" }).success).toBe(false);
    expect(RecordsQuerySchema.safeParse({ pageSize: "999" }).success).toBe(
      false,
    );
    expect(RecordsQuerySchema.safeParse({ status: "bogus" }).success).toBe(
      false,
    );
    expect(RecordsQuerySchema.safeParse({ sort: "evil.drop" }).success).toBe(
      false,
    );
    expect(
      NotificationListQuerySchema.safeParse({ category: "bogus" }).success,
    ).toBe(false);
    expect(
      NotificationListQuerySchema.safeParse({ scope: "bogus" }).success,
    ).toBe(false);
    expect(
      NotificationListQuerySchema.safeParse({ unreadOnly: "bogus" }).success,
    ).toBe(false);
    expect(
      NotificationListQuerySchema.safeParse({ includeArchived: "maybe" })
        .success,
    ).toBe(false);
    expect(AuditQuerySchema.safeParse({ severity: "bogus" }).success).toBe(
      false,
    );
    expect(AuditQuerySchema.parse({ resource: "  records  " }).resource).toBe(
      "records",
    );
    expect(AuditQuerySchema.safeParse({ dateFrom: "bogus" }).success).toBe(
      false,
    );
    expect(AuditQuerySchema.safeParse({ dateTo: "2026-13-01" }).success).toBe(
      false,
    );
    expect(
      AuditQuerySchema.safeParse({
        dateFrom: "2026-10-03",
        dateTo: "2026-10-01",
      }).success,
    ).toBe(false);
    expect(
      RecordsQuerySchema.safeParse({
        dateFrom: "2026-10-03",
        dateTo: "2026-10-01",
      }).success,
    ).toBe(false);
    expect(AuditQuerySchema.safeParse({ resource: "   " }).success).toBe(false);
    expect(
      AuditQuerySchema.safeParse({ search: "x".repeat(121) }).success,
    ).toBe(false);
    expect(UsersQuerySchema.safeParse({ search: "   " }).success).toBe(false);
  });

  test("DecideApprovalSchema requires decision enum", () => {
    expect(DecideApprovalSchema.safeParse({}).success).toBe(false);
    expect(
      DecideApprovalSchema.safeParse({ decision: "approved" }).success,
    ).toBe(true);
  });

  test("ApprovalsListQuerySchema rejects unknown status values", () => {
    expect(
      ApprovalsListQuerySchema.safeParse({ status: "bogus" }).success,
    ).toBe(false);
    expect(ApprovalsListQuerySchema.parse({ status: "pending" }).status).toBe(
      "pending",
    );
  });

  test("CreateApiKeyInputSchema trims scopes", () => {
    expect(
      CreateApiKeyInputSchema.parse({
        name: "CI",
        scopes: ["  records:read  "],
      }).scopes,
    ).toEqual(["records:read"]);
  });

  test("AnalyticsOverviewQuerySchema defaults range and rejects unknown values", () => {
    expect(AnalyticsOverviewQuerySchema.parse({}).range).toBe("30d");
    expect(
      AnalyticsOverviewQuerySchema.safeParse({ range: "bogus" }).success,
    ).toBe(false);
  });

  test("SimulateRbacInputSchema trims userId and permission", () => {
    const parsed = SimulateRbacInputSchema.parse({
      userId: "  usr_acme_admin  ",
      permission: "  records:read  ",
    });
    expect(parsed.userId).toBe("usr_acme_admin");
    expect(parsed.permission).toBe("records:read");
  });
});
