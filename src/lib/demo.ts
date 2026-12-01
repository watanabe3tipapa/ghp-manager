import type { CopiedProject, TemplateRecord, Viewer } from "./types";

/**
 * Demo fixtures are intentionally plain data. The demo dashboard keeps all
 * changes in React state so it never touches KV or the GitHub API.
 */
export const DEMO_VIEWER: Viewer = {
  id: "U_demo",
  login: "demo-user",
  name: "デモユーザー",
  avatarUrl: "https://github.com/ghost.png",
};

export const DEMO_TEMPLATES: TemplateRecord[] = [
  {
    id: "tmpl_demo_sprint",
    projectId: "PVT_demo_sprint",
    projectUrl: "https://github.com/users/demo-user/projects/1",
    title: "Sprint Planning テンプレート",
    description:
      "週次スプリント用。Status / Priority / Story Points と、ベロシティ確認用のビューを用意しています。",
    ownerId: DEMO_VIEWER.id,
    createdAt: "2026-11-20T00:00:00.000Z",
  },
  {
    id: "tmpl_demo_bug",
    projectId: "PVT_demo_bug",
    projectUrl: "https://github.com/users/demo-user/projects/2",
    title: "Bug Triage テンプレート",
    description:
      "バグ報告の受付と優先度付け用。Severity / Component フィールドとトリアージ用ボード付き。",
    ownerId: DEMO_VIEWER.id,
    createdAt: "2026-11-24T00:00:00.000Z",
  },
  {
    id: "tmpl_demo_release",
    projectId: "PVT_demo_release",
    projectUrl: "https://github.com/users/demo-user/projects/3",
    title: "Release Checklist テンプレート",
    description:
      "リリース前の確認項目を Draft Issue で管理。ロードマップビューで次回リリースを俯瞰できます。",
    ownerId: DEMO_VIEWER.id,
    createdAt: "2026-11-28T00:00:00.000Z",
  },
];

export interface DemoImportResult {
  imported: number;
  skipped: number;
  templates: TemplateRecord[];
}

const demoProjectUrl = (index: number): string =>
  `https://github.com/users/${DEMO_VIEWER.login}/projects/${index}`;

export const createDemoCopy = (
  template: TemplateRecord,
  title: string,
): CopiedProject => {
  const index = DEMO_TEMPLATES.findIndex((item) => item.id === template.id);
  return {
    id: `PVT_demo_copy_${index < 0 ? DEMO_TEMPLATES.length + 1 : index + 1}`,
    title,
    url: demoProjectUrl(DEMO_TEMPLATES.length + 1),
  };
};

/** Mirrors the server-side merge: skip known template ids and project ids. */
export const mergeDemoTemplates = (
  current: TemplateRecord[],
  incoming: TemplateRecord[],
): DemoImportResult => {
  const knownIds = new Set(current.map((template) => template.id));
  const knownProjectIds = new Set(
    current.map((template) => template.projectId),
  );
  const added: TemplateRecord[] = [];
  let skipped = 0;

  for (const record of incoming) {
    if (knownIds.has(record.id) || knownProjectIds.has(record.projectId)) {
      skipped += 1;
      continue;
    }

    const owned = { ...record, ownerId: DEMO_VIEWER.id };
    knownIds.add(owned.id);
    knownProjectIds.add(owned.projectId);
    added.push(owned);
  }

  return { imported: added.length, skipped, templates: [...current, ...added] };
};
