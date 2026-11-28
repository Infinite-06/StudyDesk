import React from "react";
type Props = {
  state: any;
  update: (patch: any) => void;
  apiKey: string;
  setApiKey: (value: string) => void;
  catalog: any[];
  action: (fn: () => Promise<any>) => Promise<void>;
  api: any;
};
export function SettingsPage({
  state,
  update,
  apiKey,
  setApiKey,
  catalog,
  action,
  api,
}: Props) {
  return (
    <section className="panel">
      <h2>AI 解析</h2>
      <p>调用你配置的服务生成解析。API Key 仅保留在本次会话中。</p>
      {["baseUrl", "model"].map((k) => (
        <label className="field" key={k}>
          {k === "baseUrl" ? "API 地址" : "模型名称"}
          <input
            value={state.settings[k]}
            onChange={(e) =>
              update({
                settings: { ...state.settings, [k]: e.target.value },
              })
            }
          />
        </label>
      ))}
      <label className="field">
        API Key
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
        />
      </label>
      <h2>课程原卷核对</h2>
      <p>点击打开本地原卷，按题目旁标注的 PDF 页码定位。</p>
      <div className="source-list">
        {catalog.map((source: any) => (
          <button
            key={source.file}
            onClick={() =>
              action(() =>
                api.openSource(source.relativePath.replace(/^data\//, ""), 1),
              )
            }
          >
            {source.file} · {source.pages} 页
          </button>
        ))}
      </div>
      <h2>数据备份</h2>
      <div className="toolbar">
        <button onClick={() => action(() => api.backup())}>
          导出完整学习备份
        </button>
        <button
          onClick={() =>
            action(async () => {
              if (!confirm("用备份恢复本地学习数据？")) return;
              const result = await api.restore();
              if (result) location.reload();
            })
          }
        >
          恢复备份
        </button>
      </div>
      <p className="muted">题库、错题、收藏、笔记和练习进度保存在本机。</p>
    </section>
  );
}
