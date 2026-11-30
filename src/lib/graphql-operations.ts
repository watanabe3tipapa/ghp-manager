/** The only operation the browser-facing GraphQL proxy is allowed to relay. */
export const COPY_PROJECT_MUTATION = `
  mutation CopyProject($input: CopyProjectV2Input!) {
    copyProjectV2(input: $input) {
      projectV2 {
        id
        url
        title
      }
    }
  }
`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Returns only the validated fields, so extra variables are never relayed. */
export const validateCopyVariables = (
  variables: Record<string, unknown>,
): Record<string, unknown> | null => {
  const input = variables.input;
  if (!isRecord(input)) return null;

  const { projectId, ownerId, title, includeDraftIssues } = input;
  if (typeof projectId !== "string" || projectId.trim() === "") return null;
  if (typeof ownerId !== "string" || ownerId.trim() === "") return null;
  if (typeof title !== "string" || title.trim() === "" || title.length > 120) return null;
  if (typeof includeDraftIssues !== "boolean") return null;

  return {
    input: {
      projectId: projectId.trim(),
      ownerId: ownerId.trim(),
      title: title.trim(),
      includeDraftIssues,
    },
  };
};
