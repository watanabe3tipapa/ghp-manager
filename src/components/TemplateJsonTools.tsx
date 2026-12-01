import { useRef, useState } from "react";
import { ApiError, apiFetch, postJson } from "../lib/client-api";
import { mergeDemoTemplates } from "../lib/demo";
import {
  TEMPLATE_FORMAT_VERSION,
  createTemplateExport,
  parseTemplateExport,
  type TemplateExport,
} from "../lib/template-format";
import type { TemplateRecord } from "../lib/types";

interface ImportResponse {
  imported: number;
  skipped: number;
  templates: TemplateRecord[];
}

interface Props {
  onImported: (result: ImportResponse) => void;
  demo?: boolean;
  /** Current ledger, used for in-browser demo export/import. */
  templates?: TemplateRecord[];
}

const exportFileName = (): string => {
  const date = new Date().toISOString().slice(0, 10);
  return `ghp-manager-templates-${date}.json`;
};

export function TemplateJsonTools({
  onImported,
  demo = false,
  templates = [],
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async () => {
    setBusy("export");
    setError(null);
    try {
      const payload = demo
        ? createTemplateExport(templates)
        : await apiFetch<TemplateExport>("/api/templates/export");
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = exportFileName();
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "書き出しに失敗しました",
      );
    } finally {
      setBusy(null);
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;

    setBusy("import");
    setError(null);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);

      if (demo) {
        const payload = parseTemplateExport(parsed);
        if (!payload) {
          throw new ApiError({
            kind: "bad_request",
            message:
              "mercury-projects-template/v1 形式の JSON を指定してください",
          });
        }
        onImported(mergeDemoTemplates(templates, payload.templates));
        return;
      }

      const result = await postJson<ImportResponse>(
        "/api/templates/import",
        parsed,
      );
      onImported(result);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : requestError instanceof SyntaxError
            ? "JSON を解析できませんでした"
            : "読み込みに失敗しました",
      );
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <section className="card json-tools" aria-label="テンプレートの JSON 入出力">
      <div>
        <strong>テンプレートのバックアップ</strong>
        <p>
          <code>{TEMPLATE_FORMAT_VERSION}</code> 形式で書き出し・読み込みできます。
          読み込みは既存のテンプレートに追加され、重複はスキップされます。
          {demo && " デモではブラウザ内だけで動作します。"}
        </p>
        {error && <div className="alert alert-error">{error}</div>}
      </div>
      <div className="json-tools-actions">
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => void handleImport(event.target.files?.[0])}
        />
        <button
          type="button"
          className="btn"
          onClick={() => fileRef.current?.click()}
          disabled={busy !== null}
        >
          {busy === "import" ? "読み込み中…" : "JSON を読み込む"}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => void handleExport()}
          disabled={busy !== null}
        >
          {busy === "export" ? "書き出し中…" : "JSON を書き出す"}
        </button>
      </div>
    </section>
  );
}

export default TemplateJsonTools;
