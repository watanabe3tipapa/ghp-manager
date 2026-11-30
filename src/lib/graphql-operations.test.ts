import { describe, expect, it } from "vitest";
import {
  COPY_PROJECT_MUTATION,
  validateCopyVariables,
} from "./graphql-operations";

const valid = {
  input: {
    projectId: "PVT_1",
    ownerId: "U_1",
    title: "  New project  ",
    includeDraftIssues: true,
    injected: "ignored",
  },
};

describe("copy operation proxy", () => {
  it("exposes only the named mutation", () => {
    expect(COPY_PROJECT_MUTATION).toContain("mutation CopyProject");
    expect(COPY_PROJECT_MUTATION).toContain("copyProjectV2");
  });

  it("accepts valid variables and strips extra fields", () => {
    expect(validateCopyVariables(valid)).toEqual({
      input: {
        projectId: "PVT_1",
        ownerId: "U_1",
        title: "New project",
        includeDraftIssues: true,
      },
    });
  });

  it("rejects invalid variables", () => {
    expect(validateCopyVariables({})).toBeNull();
    expect(
      validateCopyVariables({ input: { ...valid.input, projectId: "" } }),
    ).toBeNull();
    expect(
      validateCopyVariables({ input: { ...valid.input, title: "x".repeat(121) } }),
    ).toBeNull();
    expect(
      validateCopyVariables({ input: { ...valid.input, includeDraftIssues: "yes" } }),
    ).toBeNull();
  });
});
