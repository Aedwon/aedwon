import type { TaskContent } from "@/lib/workflow/types";
import { NodeLink } from "./NodeLink";

/** The still list of the task's stops, for narrow screens. The wide layout shows the live path in the stage instead. */
export function TaskPicture({ task }: { task: TaskContent }) {
  const byId = (id: string) => task.parts.find((p) => p.id === id)!;
  return (
    <div className="task">
      <ol className="line">
        {task.picture.line.map((id) => (
          <li key={id}>
            <div className="part-cell">
              <NodeLink to={id} label={byId(id).title} />
            </div>
          </li>
        ))}
      </ol>
      <div className="task-rule" aria-hidden="true" />
      {task.picture.optional.map((o) => (
        <div className="opt part-cell" key={o.id}>
          <NodeLink to={o.id} label={byId(o.id).title} sub={o.sub} outside />
        </div>
      ))}
    </div>
  );
}
