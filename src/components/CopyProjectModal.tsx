import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { ApiError, postJson } from "../lib/client-api";
import { createDemoCopy } from "../lib/demo";
import { COPY_PROJECT_MUTATION } from "../lib/graphql-operations";
import type { CopiedProject, TemplateRecord } from "../lib/types";

interface Props {
  template: TemplateRecord;
  onClose: () => void;
  onCopied: (project: CopiedProject) => void;
  demo?: boolean;
}

interface CopyResponse {
  data: {
    copyProjectV2: {
      projectV2: CopiedProject;
    };
  };
}

export function CopyProjectModal({ template, onClose, onCopied, demo = false }: Props) {
  const [title, setTitle] = useState(template.title);
  const [includeDraftIssues, setIncludeDraftIssues] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CopiedProject | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();
    const trimmed = title.trim();

    if (!trimmed) {
      setError("新しいプロジェクト名を入力してください");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (demo) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        const project = createDemoCopy(template, trimmed);
        setResult(project);
        onCopied(project);
        return;
      }

      const response = await postJson<CopyResponse>("/api/graphql", {
        query: COPY_PROJECT_MUTATION,
        variables: {
          input: {
            projectId: template.projectId,
            ownerId: template.ownerId,
            title: trimmed,
            includeDraftIssues,
          },
        },
      });

      const project = response.data.copyProjectV2.projectV2;
      setResult(project);
      onCopied(project);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "複製に失敗しました",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-modal-title"
      >
        <div className="modal-head">
          <h2 id="copy-modal-title">テンプレートから複製</h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="閉じる"
            disabled={submitting}
          >
            ×
          </button>
        </div>

        {result ? (
          <div className="modal-body">
            <div className="alert alert-success">
              「{result.title}」を複製しました{demo ? "（デモ）" : ""}。
            </div>
            {demo ? (
              <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
                デモのため、実際の GitHub プロジェクトは作成されません。
              </p>
            ) : (
              <p>
                <a href={result.url} target="_blank" rel="noreferrer">
                  GitHub で新しいプロジェクトを開く
                </a>
              </p>
            )}
            <div className="form-actions">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                閉じる
              </button>
            </div>
          </div>
        ) : (
          <form className="modal-body" onSubmit={handleSubmit}>
            <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
              元のプロジェクト: <strong>{template.title}</strong>
            </p>

            <div className="field">
              <label htmlFor="copy-title">新しいプロジェクト名</label>
              <input
                id="copy-title"
                ref={inputRef}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={120}
                disabled={submitting}
              />
            </div>

            <label className="checkbox">
              <input
                type="checkbox"
                checked={includeDraftIssues}
                onChange={(event) => setIncludeDraftIssues(event.target.checked)}
                disabled={submitting}
              />
              Draft Issue も複製する
            </label>

            <p style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
              Views・カスタムフィールド・Draft Issue が複製されます。既存の
              Issue / Pull Request は複製されません。
            </p>

            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onClose}
                disabled={submitting}
              >
                キャンセル
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    複製しています…
                  </>
                ) : (
                  "複製する"
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
