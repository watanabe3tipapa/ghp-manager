import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { ApiError, patchJson } from "../lib/client-api";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
} from "../lib/template-format";
import type { TemplateRecord } from "../lib/types";

interface Props {
  template: TemplateRecord;
  onClose: () => void;
  onUpdated: (template: TemplateRecord) => void;
  demo?: boolean;
}

interface UpdateResponse {
  template: TemplateRecord;
}

export function EditTemplateModal({ template, onClose, onUpdated, demo = false }: Props) {
  const [title, setTitle] = useState(template.title);
  const [description, setDescription] = useState(template.description);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();
    const trimmed = title.trim();

    if (!trimmed) {
      setError("テンプレート名を入力してください");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (demo) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        onUpdated({
          ...template,
          title: trimmed,
          description: description.trim(),
        });
        onClose();
        return;
      }

      const response = await patchJson<UpdateResponse>(
        `/api/templates?id=${encodeURIComponent(template.id)}`,
        { title: trimmed, description: description.trim() },
      );
      onUpdated(response.template);
      onClose();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "更新に失敗しました",
      );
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
        aria-labelledby="edit-modal-title"
      >
        <div className="modal-head">
          <h2 id="edit-modal-title">テンプレートを編集</h2>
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

        <form className="modal-body" onSubmit={handleSubmit}>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            雛形プロジェクト: <strong>{template.title}</strong>
          </p>

          <div className="field">
            <label htmlFor="edit-title">テンプレート名</label>
            <input
              id="edit-title"
              ref={inputRef}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={MAX_TITLE_LENGTH}
              disabled={submitting}
            />
          </div>

          <div className="field">
            <label htmlFor="edit-description">説明</label>
            <textarea
              id="edit-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={MAX_DESCRIPTION_LENGTH}
              disabled={submitting}
            />
            <span className="hint">{description.length} / {MAX_DESCRIPTION_LENGTH}</span>
          </div>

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
                  保存しています…
                </>
              ) : (
                "保存する"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditTemplateModal;
