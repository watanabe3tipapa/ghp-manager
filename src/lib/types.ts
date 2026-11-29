export interface Viewer {
  id: string;
  login: string;
  name: string | null;
  avatarUrl: string;
}

export interface ProjectSummary {
  id: string;
  title: string;
  url: string;
  closed: boolean;
}

export interface TemplateRecord {
  id: string;
  projectId: string;
  projectUrl: string;
  title: string;
  description: string;
  ownerId: string;
  createdAt: string;
}

export interface SessionUser extends Viewer {}

export interface GitHubErrorPayload {
  kind: string;
  message: string;
  resetAt?: string;
}

export interface CopiedProject {
  id: string;
  url: string;
  title: string;
}
