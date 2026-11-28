import React from "react";
import type { Question } from "../types";
type Props = {
  outlines: any;
  course: string;
  chapter: string;
  search: string;
  quick: boolean;
  setQuick: (v: boolean) => void;
  all: Question[];
  action: (fn: () => Promise<any>) => Promise<void>;
  api: any;
};
export function KnowledgePage({
  outlines,
  course,
  chapter,
  search,
  quick,
  setQuick,
  all,
  action,
  api,
}: Props) {
  const term = search.trim().toLocaleLowerCase();
  const matches = (value: any) =>
    !term || JSON.stringify(value).toLocaleLowerCase().includes(term);
  const available = (outlines.courses || []).filter(
    (c: any) => !course || c.name === course,
  );
  const visible = available.map((c: any) => ({
    ...c,
    chapters: c.chapters
      .filter((ch: any) => !chapter || ch.name === chapter)
      .map((ch: any) => ({
        ...ch,
        sections: (ch.sections || [])
          .map((s: any) => ({
            ...s,
            items: (s.items || []).filter((item: any) =>
              matches([ch.name, ch.title, ch.overview, s.name, item]),
            ),
          }))
          .filter((s: any) => s.items.length),
      }))
      .filter((ch: any) => ch.sections.length),
  }));
  const found = visible.some((c: any) => c.chapters.length);
  if (!available.length)
    return (
      <section className="empty">
        <h2>此课程尚未添加知识讲义</h2>
        <p>当前课程可先使用章节练习。</p>
      </section>
    );
  return (
    <div className="knowledge-reader">
      <div className="knowledge-tools">
        <label>
          <input
            type="checkbox"
            checked={quick}
            onChange={(e) => setQuick(e.target.checked)}
          />
          只看速记
        </label>
        <span className="muted">先复习概念，再进入章节练习巩固</span>
      </div>
      {!found && (
        <section className="empty" role="status">
          <h2>没有找到匹配的知识点</h2>
          <p>请清空搜索词，或切换章节后重试。</p>
        </section>
      )}
      {visible
        .filter((c: any) => c.chapters.length)
        .map((c: any) => (
          <section className="knowledge-paper" key={c.name}>
            <div className="knowledge-heading">
              <div>
                <h2>{c.name}</h2>
                <p className="muted">
                  {c.chapters.length} 个知识章节 · 本课程题库{" "}
                  {all
                    .filter((q) => q.course === c.name)
                    .length.toLocaleString()}{" "}
                  题
                </p>
              </div>
              {c.docx_filename && (
                <button
                  onClick={() =>
                    action(() => api.exportOutline(c.docx_filename))
                  }
                >
                  下载完整 DOCX 提纲
                </button>
              )}
              {c.source_pdf && (
                <button
                  onClick={() =>
                    action(() => api.openStudyResource(c.source_pdf))
                  }
                >
                  打开原始 PDF 提纲
                </button>
              )}
            </div>
            {c.source_pdf && (
              <div className="knowledge-intro">
                {c.description?.map((line: string) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            )}
            {!chapter && (
              <nav className="knowledge-toc" aria-label="讲义目录">
                {c.chapters.map((ch: any, i: number) => (
                  <a
                    href={"#knowledge-" + encodeURIComponent(c.name) + "-" + i}
                    key={ch.name}
                  >
                    {ch.name}
                  </a>
                ))}
              </nav>
            )}
            {c.chapters.map((ch: any, i: number) => (
              <section
                className="knowledge-chapter"
                key={ch.name}
                id={"knowledge-" + encodeURIComponent(c.name) + "-" + i}
              >
                <h3 className="knowledge-chapter-title">
                  {ch.name}
                  {ch.title && " · " + ch.title}
                </h3>
                <p className="muted">{ch.overview}</p>
                {ch.sections.map((s: any, si: number) => (
                  <div key={s.name + si}>
                    {ch.sections.length > 1 && <h4>{s.name}</h4>}
                    {s.items.map((item: any, index: number) => (
                      <article
                        className="knowledge-topic"
                        key={item.title + index}
                      >
                        <h4>{item.title}</h4>
                        {!quick && item.body && (
                          <p className="knowledge-body">{item.body}</p>
                        )}
                        {!!item.remember?.length && (
                          <div className="knowledge-recall">
                            <strong>速记</strong>
                            <ul>
                              {item.remember.map((t: string) => (
                                <li key={t}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {!quick && !!item.supplement?.length && (
                          <p>{item.supplement.join("；")}</p>
                        )}
                        {!quick && !!item.pitfalls?.length && (
                          <p className="caution">
                            易混易错：{item.pitfalls.join("；")}
                          </p>
                        )}
                        {!!item.editorial?.length && (
                          <p className="knowledge-editorial">
                            编校说明：{item.editorial.join("；")}
                          </p>
                        )}
                        {!!item.source_pages?.length && (
                          <p className="muted knowledge-source">
                            来源：{c.source_title || (c.source_pdf === 'marxism-outline' ? '《马原》划重点' : '课程知识要点')} · PDF 第{" "}
                            {item.source_pages.join("、")} 页
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                ))}
              </section>
            ))}
          </section>
        ))}
    </div>
  );
}
