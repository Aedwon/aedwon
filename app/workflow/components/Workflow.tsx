import type { ReactNode } from "react";
import type { LeadItem, WorkflowPage, WorkflowPart } from "@/lib/workflow/types";
import { buildAgentText } from "@/lib/workflow/agent-text";
import { parseInline } from "@/lib/workflow/inline";
import { BeforeAfter } from "./BeforeAfter";
import { CopyButton } from "./CopyButton";
import { PromptBlock } from "./PromptBlock";
import { Reader } from "./Reader";
import { Stage } from "./Stage";
import { TaskPicture } from "./TaskPicture";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="wf-sec" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="wf-h" tabIndex={-1}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Quote({ text }: { text: string }) {
  return (
    <blockquote className="note">
      <p>{text}</p>
    </blockquote>
  );
}

function Prose({ paragraphs }: { paragraphs: string[] }) {
  return (
    <div className="wf-prose">
      {paragraphs.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </div>
  );
}

function PartSection({ part }: { part: WorkflowPart }) {
  return (
    <Section id={part.id} title={part.title}>
      <Prose paragraphs={part.paragraphs} />
      {part.lines ? (
        <ul className="model-list">
          {part.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : null}
      {part.prompt ? <PromptBlock text={part.prompt} /> : null}
    </Section>
  );
}

function Inline({ source }: { source: string }) {
  return (
    <>
      {parseInline(source).map((s, i) =>
        s.href ? (
          <a key={i} href={s.href} target="_blank" rel="noopener noreferrer">
            {s.text}
          </a>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

function LeadText({ item }: { item: LeadItem }) {
  return (
    <>
      <p>
        <span className="lead">{item.lead}</span> {item.text}
      </p>
      {item.quote ? <Quote text={item.quote} /> : null}
    </>
  );
}

/** The sections the stage follows, in page order. */
export function followedSections(page: WorkflowPage): string[] {
  return [page.mindset.id, page.treatment.id, ...page.setup.parts.map((p) => p.id), ...page.task.parts.map((p) => p.id)];
}

export function Workflow({ page }: { page: WorkflowPage }) {
  return (
    <main className="wf-wrap">
      <Reader sections={followedSections(page)} className="wf-top">
        <header className="wf-head">
          <h1>{page.title}</h1>
          <p className="wf-line">{page.line}</p>
          <p className="wf-snap">
            <time dateTime={page.snapshot.iso}>{page.snapshot.text}</time>
          </p>
          <CopyButton text={buildAgentText(page)} label={page.copyAll} className="btn btn-primary" />
        </header>

        <Stage setup={page.setup} task={page.task} />

        <div className="wf-main">
          <Section id={page.mindset.id} title={page.mindset.title}>
            <Prose paragraphs={page.mindset.paragraphs} />
          </Section>
          <Section id={page.treatment.id} title={page.treatment.title}>
            <Prose paragraphs={page.treatment.paragraphs} />
          </Section>

          {page.setup.parts.map((p) => (
            <PartSection key={p.id} part={p} />
          ))}

          <figure className="pic path-list" aria-label={page.task.label}>
            <TaskPicture task={page.task} />
          </figure>
          {page.task.parts.map((p) => (
            <PartSection key={p.id} part={p} />
          ))}
        </div>
      </Reader>

      <div className="wf-full">
        <Section id={page.paste.id} title={page.paste.title}>
          <Prose paragraphs={page.paste.paragraphs} />
          <table className="tbl">
            <thead>
              <tr>
                {page.paste.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.paste.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) => (
                    <td key={i} data-l={page.paste.head[i]}>
                      <Inline source={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section id={page.beforeAfter.id} title={page.beforeAfter.title}>
          <Prose paragraphs={page.beforeAfter.paragraphs} />
          <BeforeAfter items={page.beforeAfter.items} />
        </Section>

        <Section id={page.oneTask.id} title={page.oneTask.title}>
          <Prose paragraphs={page.oneTask.paragraphs} />
          <ol className="steps">
            {page.oneTask.steps.map((s) => (
              <li key={s.lead}>
                <LeadText item={s} />
              </li>
            ))}
          </ol>
        </Section>

        <Section id={page.rulesGrew.id} title={page.rulesGrew.title}>
          <ul className="grew">
            {page.rulesGrew.items.map((s) => (
              <li key={s.lead}>
                <LeadText item={s} />
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </main>
  );
}
