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
  return (
    <>
      {course &&
        !(outlines.courses || []).some((c: any) => c.name === course) && (
          <section className="empty">
            <h2>此课程尚未添加知识讲义</h2>
            <p>可以先进入练习，或从设置页查看本地原卷。</p>
          </section>
        )}
      <div className="toolbar">
        <label>
          <input
            type="checkbox"
            checked={quick}
            onChange={(e) => setQuick(e.target.checked)}
          />
          只看速记
        </label>
      </div>
      {(outlines.courses || [])
        .filter((c: any) => !course || c.name === course)
        .map((c: any) => (
          <section key={c.name}>
            <h2>{c.name}</h2>
            <p className="muted">
              本课程题库 {all.filter((q) => q.course === c.name).length} 题 ·{" "}
              {c.chapters.length} 个知识章节
            </p>
            <button
              onClick={() => action(() => api.exportOutline(c.docx_filename))}
            >
              下载完整 DOCX 提纲
            </button>
            {c.chapters
              .filter((ch: any) => !chapter || ch.name === chapter)
              .map((ch: any) => (
                <div key={ch.name}>
                  <h3>{ch.name}</h3>
                  <p>{ch.overview}</p>
                  {ch.sections?.map((section: any) =>
                    section.items
                      ?.filter(
                        (item: any) =>
                          !search || JSON.stringify(item).includes(search),
                      )
                      .map((item: any, i: number) => (
                        <article className="question" key={section.name + i}>
                          <h3>{item.title}</h3>
                          {!quick && <p>{item.body}</p>}
                          {(item.remember || []).map((t: string) => (
                            <p key={t}>• {t}</p>
                          ))}
                          {!quick && (
                            <>
                              <p>{item.supplement?.join("；")}</p>
                              <p className="caution">
                                {item.pitfalls?.join("；")}
                              </p>
                            </>
                          )}
                        </article>
                      )),
                  )}
                </div>
              ))}
          </section>
        ))}
    </>
  );
}
