import { useState } from "react";
import { ApiError, apiFetch } from "../lib/client-api";
import type { CopiedProject, TemplateRecord, Viewer } from "../lib/types";
import { CopyProjectModal } from "./CopyProjectModal";
import { EditTemplateModal } from "./EditTemplateModal";
import { TemplateJsonTools } from "./TemplateJsonTools";

interface Props {
  viewer: Viewer;
  initialTemplates: TemplateRecord[];
  /** Enables the in-memory demo: no GitHub API or KV writes. */
  demo?: boolean;
}

interface Banner {
  kind: "success" | "error";
  message: string;
  url?: string;
}

const formatDate = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium" }).format(date);
};

export function Dashboard({ viewer, initialTemplates, demo = false }: Props) {
  const [templates, setTemplates] = useState(initialTemplates);
  const [copyTarget, setCopyTarget] = useState<TemplateRecord | null>(null);
  const [editTarget, setEditTarget] = useState<TemplateRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);

  const handleDelete = async (template: TemplateRecord) => {
    const confirmed = window.confirm(
      `「${template.title}」をテンプレート一覧から削除しますか？\nGitHub 上のプロジェクトは削除されません。`,
    );
    if (!confirmed) return;

    if (demo) {
      setTemplates((current) =>
        current.filter((candidate) => candidate.id !== template.id),
      );
      setBanner({
        kind: "success",
        message: `「${template.title}」を一覧から削除しました（デモ）`,
      });
      return;
    }

    setDeletingId(template.id);
    setBanner(null);

    try {
      await apiFetch(`/api/templates?id=${encodeURIComponent(template.id)}`, {
        method: "DELETE",
      });
      setTemplates((current) =>
        current.filter((candidate) => candidate.id !== template.id),
      );
      setBanner({
        kind: "success",
        message: `「${template.title}」を一覧から削除しました`,
      });
    } catch (error) {
      setBanner({
        kind: "error",
        message:
          error instanceof ApiError ? error.message : "削除に失敗しました",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopied = (project: CopiedProject) => {
    setBanner({
      kind: "success",
      message: demo
        ? `「${project.title}」を複製しました（デモ）`
        : `「${project.title}」を複製しました`,
      url: demo ? undefined : project.url,
    });
    setCopyTarget(null);
  };

  const handleUpdated = (updated: TemplateRecord) => {
    setTemplates((current) =>
      current.map((template) =>
        template.id === updated.id ? updated : template,
      ),
    );
    setBanner({
      kind: "success",
      message: `「${updated.title}」を更新しました`,
    });
  };

  const handleImported = (result: {
    imported: number;
    skipped: number;
    templates: TemplateRecord[];
  }) => {
    setTemplates(result.templates);
    setBanner({
      kind: "success",
      message: `${result.imported} 件読み込みました（重複 ${result.skipped} 件をスキップ）`,
    });
  };

  return (
    <>
      {demo && (
        <div className="alert alert-info" role="status">
          <strong>デモモード</strong> — サンプルデータを表示しています。
          編集内容は保存されず、GitHub API も呼び出しません。
        </div>
      )}

      <div className="page-header">
        <div>
          <h1>テンプレート</h1>
          <p>
            {demo ? "デモ用のサンプルテンプレート" : `@${viewer.login} の雛形プロジェクト`}{" "}
            {templates.length} 件
          </p>
        </div>
        {demo ? (
          <a className="btn" href="/api/auth?next=/templates/new">
            ログインして登録
          </a>
        ) : (
          <a className="btn btn-primary" href="/templates/new">
            ＋ テンプレートを登録
          </a>
        )}
      </div>

      {banner && (
        <div
          className={`alert ${banner.kind === "success" ? "alert-success" : "alert-error"}`}
          role="status"
        >
          {banner.message}
          {banner.url && (
            <>
              {" "}
              <a href={banner.url} target="_blank" rel="noreferrer">
                GitHub で開く
              </a>
            </>
          )}
        </div>
      )}

      <TemplateJsonTools
        onImported={handleImported}
        demo={demo}
        templates={templates}
      />

      {templates.length === 0 ? (
        <div className="empty-state">
          <strong>テンプレートはまだありません</strong>
          <p>
            雛形にしたい GitHub Projects v2 を登録すると、ここからワンクリックで
            複製できるようになります。
          </p>
          <p style={{ marginTop: "1rem" }}>
            <a className="btn btn-primary" href="/templates/new">
              {demo ? "ログインして登録" : "最初のテンプレートを登録"}
            </a>
          </p>
        </div>
      ) : (
        <div className="template-list">
          {templates.map((template) => (
            <article key={template.id} className="card template-card">
              <div className="template-card-head">
                <div>
                  <h2>{template.title}</h2>
                  <div className="template-meta">
                    <span>登録 {formatDate(template.createdAt)}</span>
                    {demo ? (
                      <span>デモ用サンプル</span>
                    ) : (
                      <a
                        href={template.projectUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        GitHub で開く ↗
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {template.description ? (
                <p className="template-description">{template.description}</p>
              ) : (
                <p className="template-description" style={{ opacity: 0.7 }}>
                  説明はありません
                </p>
              )}

              <div className="template-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCopyTarget(template)}
                >
                  複製する
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setEditTarget(template)}
                >
                  編集
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleDelete(template)}
                  disabled={deletingId === template.id}
                >
                  {deletingId === template.id ? "削除しています…" : "一覧から削除"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {copyTarget && (
        <CopyProjectModal
          template={copyTarget}
          onClose={() => setCopyTarget(null)}
          onCopied={handleCopied}
          demo={demo}
        />
      )}

      {editTarget && (
        <EditTemplateModal
          template={editTarget}
          onClose={() => setEditTarget(null)}
          onUpdated={handleUpdated}
          demo={demo}
        />
      )}
    </>
  );
}

export default Dashboard;
