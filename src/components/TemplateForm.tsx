import { useState, type SyntheticEvent } from "react";
import { ApiError, postJson } from "../lib/client-api";
import type { ProjectSummary, TemplateRecord } from "../lib/types";

interface Props {
  projects: ProjectSummary[];
}

interface CreateResponse {
  template: TemplateRecord;
}

export function TemplateForm({ projects }: Props) {
  const initialProject = projects[0];
  const [projectId, setProjectId] = useState(initialProject?.id ?? "");
  const [title, setTitle] = useState(initialProject?.title ?? "");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleProjectChange = (nextId: string) => {
    const previous = projects.find((project) => project.id === projectId);
    const next = projects.find((project) => project.id === nextId);

    setProjectId(nextId);
    if (next && (title.trim() === "" || title === previous?.title)) {
      setTitle(next.title);
    }
  };

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();

    if (!projectId) {
      setError("登録するプロジェクトを選択してください");
      return;
    }
    if (!title.trim()) {
      setError("テンプレート名を入力してください");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await postJson<CreateResponse>("/api/templates", {
        projectId,
        title: title.trim(),
        description: description.trim(),
      });
      window.location.assign("/");
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "登録に失敗しました",
      );
      setSubmitting(false);
    }
  };

  if (projects.length === 0) {
    return (
      <div className="empty-state">
        <strong>登録できるプロジェクトがありません</strong>
        <p>
          GitHub で Projects v2 のプロジェクトを作成してから、このページを
          再読み込みしてください。
        </p>
        <p style={{ marginTop: "1rem" }}>
          <a
            className="btn"
            href="https://github.com/issues/projects"
            target="_blank"
            rel="noreferrer"
          >
            GitHub でプロジェクトを作成 ↗
          </a>
        </p>
      </div>
    );
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="template-project">雛形にするプロジェクト</label>
        <select
          id="template-project"
          value={projectId}
          onChange={(event) => handleProjectChange(event.target.value)}
          disabled={submitting}
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.title}
              {project.closed ? "（クローズ済み）" : ""}
            </option>
          ))}
        </select>
        <span className="hint">
          Views・カスタムフィールド・Draft Issue を持つプロジェクトを選びます。
        </span>
      </div>

      <div className="field">
        <label htmlFor="template-title">テンプレート名</label>
        <input
          id="template-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          disabled={submitting}
        />
      </div>

      <div className="field">
        <label htmlFor="template-description">説明（任意）</label>
        <textarea
          id="template-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={500}
          placeholder="例: 週次スプリント用。Status / Priority / Story Points 付き"
          disabled={submitting}
        />
        <span className="hint">{description.length} / 500</span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-actions">
        <a className="btn btn-ghost" href="/">
          キャンセル
        </a>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? (
            <>
              <span className="spinner" aria-hidden="true" />
              登録しています…
            </>
          ) : (
            "テンプレートとして登録"
          )}
        </button>
      </div>
    </form>
  );
}

export default TemplateForm;
