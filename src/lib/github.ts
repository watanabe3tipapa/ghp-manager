import { COPY_PROJECT_MUTATION } from "./graphql-operations";
import type { GitHubErrorPayload, ProjectSummary } from "./types";

const GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
const TOKEN_ENDPOINT = "https://github.com/login/oauth/access_token";

export class GitHubApiError extends Error {
  readonly kind: string;
  readonly resetAt?: string;

  constructor(kind: string, message: string, resetAt?: string) {
    super(message);
    this.name = "GitHubApiError";
    this.kind = kind;
    this.resetAt = resetAt;
  }

  toPayload(): GitHubErrorPayload {
    return {
      kind: this.kind,
      message: this.message,
      ...(this.resetAt ? { resetAt: this.resetAt } : {}),
    };
  }
}

const resetAtFromHeaders = (headers: Headers): string | undefined => {
  if (headers.get("x-ratelimit-remaining") !== "0") return undefined;

  const raw = headers.get("x-ratelimit-reset");
  if (!raw) return undefined;

  const seconds = Number.parseInt(raw, 10);
  if (!Number.isFinite(seconds)) return undefined;

  return new Date(seconds * 1000).toISOString();
};

const classifyGraphQLError = (message: string): string => {
  const lower = message.toLowerCase();

  if (lower.includes("not have permission") || lower.includes("resource not accessible")) {
    return "forbidden";
  }
  if (lower.includes("could not resolve to a") || lower.includes("not found")) {
    return "not_found";
  }
  if (lower.includes("bad credentials")) {
    return "unauthorized";
  }
  if (lower.includes("rate limit")) {
    return "rate_limit";
  }
  return "graphql";
};

interface GraphQLErrorEntry {
  message?: string;
  type?: string;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: GraphQLErrorEntry[];
}

export interface GraphQLResult<T> {
  data: T;
}

export const githubGraphQL = async <T>(
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> => {
  let response: Response;

  try {
    response = await fetch(GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "ghp-manager",
      },
      body: JSON.stringify({ query, variables }),
    });
  } catch (error) {
    throw new GitHubApiError(
      "network",
      `GitHub API へ接続できません: ${error instanceof Error ? error.message : "unknown error"}`,
    );
  }

  const resetAt = resetAtFromHeaders(response.headers);

  if (response.status === 401) {
    throw new GitHubApiError("unauthorized", "GitHub の認証に失敗しました。再ログインしてください");
  }
  if (response.status === 403) {
    throw new GitHubApiError(
      "forbidden",
      "GitHub へのアクセスが拒否されました。OAuth アプリの権限を確認してください",
      resetAt,
    );
  }
  if (response.status === 429) {
    throw new GitHubApiError("rate_limit", "GitHub API のレート制限に達しました", resetAt);
  }
  if (!response.ok) {
    throw new GitHubApiError(
      "http",
      `GitHub API がエラーを返しました (HTTP ${response.status})`,
      resetAt,
    );
  }

  let payload: GraphQLResponse<T>;
  try {
    payload = (await response.json()) as GraphQLResponse<T>;
  } catch {
    throw new GitHubApiError("graphql", "GitHub API の応答を解析できませんでした");
  }

  if (payload.errors?.length) {
    const first = payload.errors[0];
    const message = first?.message ?? "GitHub GraphQL API がエラーを返しました";
    throw new GitHubApiError(classifyGraphQLError(message), message);
  }

  if (!payload.data) {
    throw new GitHubApiError("graphql", "GitHub API からデータが返されませんでした");
  }

  return payload.data;
};

interface TokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
  scope?: string;
}

export const exchangeCodeForToken = async (
  clientId: string,
  clientSecret: string,
  code: string,
  redirectUri: string,
): Promise<string> => {
  let response: Response;

  try {
    response = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "ghp-manager",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });
  } catch (error) {
    throw new GitHubApiError(
      "network",
      `GitHub の認証サーバーへ接続できません: ${error instanceof Error ? error.message : "unknown error"}`,
    );
  }

  if (!response.ok) {
    throw new GitHubApiError(
      "oauth",
      `GitHub の認証に失敗しました (HTTP ${response.status})`,
    );
  }

  const payload = (await response.json()) as TokenResponse;

  if (!payload.access_token) {
    const detail = payload.error_description ?? payload.error ?? "アクセストークンを取得できませんでした";
    throw new GitHubApiError("oauth", detail);
  }

  return payload.access_token;
};

const VIEWER_QUERY = `
  query Viewer {
    viewer {
      id
      login
      name
      avatarUrl
    }
  }
`;

interface ViewerData {
  viewer: {
    id: string;
    login: string;
    name: string | null;
    avatarUrl: string;
  };
}

export const fetchViewer = async (token: string) => {
  const data = await githubGraphQL<ViewerData>(token, VIEWER_QUERY);
  return data.viewer;
};

const PROJECTS_QUERY = `
  query ViewerProjects($first: Int!, $after: String) {
    viewer {
      projectsV2(first: $first, after: $after, orderBy: { field: CREATED_AT, direction: DESC }) {
        nodes {
          id
          title
          url
          closed
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
`;

interface ProjectsData {
  viewer: {
    projectsV2: {
      nodes: ProjectSummary[];
      pageInfo: {
        hasNextPage: boolean;
        endCursor: string | null;
      };
    };
  };
}

export interface ViewerProjectsResult {
  projects: ProjectSummary[];
  truncated: boolean;
}

/** Follows cursors up to maxPages to avoid unbounded GitHub API usage. */
export const fetchViewerProjects = async (
  token: string,
  pageSize = 100,
  maxPages = 10,
): Promise<ViewerProjectsResult> => {
  const projects: ProjectSummary[] = [];
  let after: string | null = null;
  let truncated = false;

  for (let page = 0; page < maxPages; page += 1) {
    const data: ProjectsData = await githubGraphQL<ProjectsData>(token, PROJECTS_QUERY, {
      first: pageSize,
      after,
    });
    const connection: ProjectsData["viewer"]["projectsV2"] = data.viewer.projectsV2;
    projects.push(...connection.nodes);

    if (!connection.pageInfo.hasNextPage || !connection.pageInfo.endCursor) break;
    after = connection.pageInfo.endCursor;
    if (page === maxPages - 1) truncated = true;
  }

  return { projects, truncated };
};

const PROJECT_OWNER_QUERY = `
  query ProjectOwner($projectId: ID!) {
    node(id: $projectId) {
      ... on ProjectV2 {
        id
        title
        url
        owner {
          ... on User {
            id
            login
          }
        }
      }
    }
  }
`;

interface ProjectOwnerData {
  node: {
    id: string;
    title: string;
    url: string;
    owner:
      | {
          id: string;
          login: string;
        }
      | Record<string, never>
      | null;
  } | null;
}

export const fetchProjectOwner = async (token: string, projectId: string) => {
  const data = await githubGraphQL<ProjectOwnerData>(token, PROJECT_OWNER_QUERY, {
    projectId,
  });

  if (!data.node) {
    throw new GitHubApiError("not_found", "プロジェクトが見つかりません");
  }

  return data.node;
};

export interface CopyProjectInput {
  projectId: string;
  ownerId: string;
  title: string;
  includeDraftIssues: boolean;
}

interface CopyProjectData {
  copyProjectV2: {
    projectV2: {
      id: string;
      url: string;
      title: string;
    };
  };
}

export const copyProject = async (token: string, input: CopyProjectInput) => {
  const data = await githubGraphQL<CopyProjectData>(token, COPY_PROJECT_MUTATION, {
    input,
  });
  return data.copyProjectV2.projectV2;
};
