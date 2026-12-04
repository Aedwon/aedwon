import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Workflow, followedSections } from "../components/Workflow";
import { PROMPT_PREVIEW_LINES } from "../components/PromptBlock";
import { loadWorkflowPage } from "@/lib/workflow/load";
import { buildAgentText, promptParts } from "@/lib/workflow/agent-text";
import { parseReply, replyWords } from "@/lib/workflow/reply";
import { GET } from "../agent.txt/route";
import sitemap from "@/app/sitemap";

vi.mock("next/font/local", () => ({ default: () => ({ className: "font", variable: "font-var" }) }));

const page = loadWorkflowPage();
const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const sectionOf = (id: string) => document.getElementById(id)!;
const original = window.matchMedia;

function mockMedia(opts: { wide?: boolean; reduce?: boolean }) {
  window.matchMedia = ((q: string) => ({
    matches: q.includes("min-width: 1100px") ? !!opts.wide : q.includes("reduce") ? !!opts.reduce : false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

/** Pretends the reader is on one section: that section's top sits at the reading line, later ones are below. */
async function readAt(id: string) {
  const order = followedSections(page);
  const idx = order.indexOf(id);
  order.forEach((sid, i) => {
    const el = document.getElementById(sid)!;
    el.getBoundingClientRect = () => ({ top: i <= idx ? 10 : 5000, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} }) as DOMRect;
  });
  await act(async () => {
    window.dispatchEvent(new Event("scroll"));
    await new Promise((r) => requestAnimationFrame(() => r(null)));
  });
}

/** jsdom has no layout. Give the company boxes a grid of boxes so the lines can be routed. */
function mockLayout() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const rect = (x: number, y: number, w: number, h: number) => ({ left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y, toJSON() {} }) as DOMRect;
    if (this.classList.contains("org-cell")) {
      const c = Number(this.style.getPropertyValue("--c"));
      const r = Number(this.style.getPropertyValue("--r"));
      return rect((c - 1) * 150, (r - 1) * 100, 120, 50);
    }
    return rect(0, 0, 440, 420);
  });
}

const litNodes = () => [...document.querySelectorAll(".org a.part.lit .nm")].map((n) => n.textContent).sort();
const litLines = () => document.querySelectorAll(".org .conn.lit").length;

let writeText: ReturnType<typeof vi.fn>;
beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  Element.prototype.scrollIntoView = vi.fn();
  mockMedia({ wide: true });
});
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  window.matchMedia = original;
});

describe("reading layout", () => {
  it("shows every part as a section with its approved paragraphs, in the copy's order", () => {
    render(<Workflow page={page} />);
    const order = [page.mindset, page.treatment, ...page.setup.parts, ...page.task.parts, page.paste, page.beforeAfter, page.oneTask, page.rulesGrew];
    const ids = [...document.querySelectorAll("section.wf-sec")].map((s) => s.id);
    expect(ids).toEqual(order.map((s) => s.id));
    for (const part of [...page.setup.parts, ...page.task.parts]) {
      const text = flat(sectionOf(part.id).textContent ?? "");
      expect(sectionOf(part.id).querySelector("h2")?.textContent).toBe(part.title);
      for (const p of part.paragraphs) expect(text).toContain(flat(p));
      for (const l of part.lines ?? []) expect(text).toContain(flat(l));
    }
  });

  it("ends the two-column area after Process improvement", () => {
    render(<Workflow page={page} />);
    const inTop = [...document.querySelectorAll(".wf-top section.wf-sec")].map((s) => s.id);
    expect(inTop[inTop.length - 1]).toBe("process-improvement");
    expect([...document.querySelectorAll(".wf-full section.wf-sec")].map((s) => s.id)).toEqual([page.paste.id, page.beforeAfter.id, page.oneTask.id, page.rulesGrew.id]);
  });

  it("shows the approved text of the other sections", () => {
    const { container } = render(<Workflow page={page} />);
    const text = flat(container.textContent ?? "");
    const expected = [
      page.title,
      page.line,
      page.snapshot.text,
      page.copyAll,
      ...page.mindset.paragraphs,
      ...page.treatment.paragraphs,
      ...page.paste.paragraphs,
      ...page.beforeAfter.paragraphs,
      page.beforeAfter.items.filter((i) => i.type === "quote")[0].text,
      ...page.oneTask.paragraphs,
      ...page.oneTask.steps.flatMap((s) => [`${s.lead} ${s.text}`, ...(s.quote ? [s.quote] : [])]),
      ...page.rulesGrew.items.flatMap((s) => [`${s.lead} ${s.text}`, ...(s.quote ? [s.quote] : [])]),
    ];
    for (const e of expected) expect(text).toContain(flat(e));
  });

  it("has no dropdown controls and no contents list", () => {
    render(<Workflow page={page} />);
    expect(document.querySelectorAll("[aria-expanded]").length).toBe(document.querySelectorAll(".prompt-foot button").length);
    expect(document.querySelector(".chev")).toBeNull();
    expect(document.querySelector("nav.toc")).toBeNull();
  });
});

describe("before and after", () => {
  const replies = page.beforeAfter.items.filter((i) => i.type === "reply");
  const quotes = page.beforeAfter.items.filter((i) => i.type === "quote");
  const body = () => (screen.getByRole("region", { name: "Reply" }).textContent ?? "").replace(/\s+/g, "");
  const words = (i: number) => replyWords(replies[i].text).replace(/\s+/g, "");

  it("starts on Before with his first message and the first reply in full", () => {
    render(<Workflow page={page} />);
    expect(screen.getByRole("button", { name: "Before" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "After" }).getAttribute("aria-pressed")).toBe("false");
    expect(document.querySelectorAll(".ba-quotes blockquote")).toHaveLength(1);
    expect(flat(document.querySelector(".ba-quotes")!.textContent ?? "")).toContain(quotes[0].text);
    expect(body()).toBe(words(0));
    const box = screen.getByRole("region", { name: "Reply" });
    expect(box.querySelector("h3")).not.toBeNull();
    expect(box.querySelector("ol li")).not.toBeNull();
    expect(box.querySelector("strong")).not.toBeNull();
    expect(box.querySelector("code")).not.toBeNull();
    expect(box.textContent).not.toMatch(/\*\*|###|`/);
  });

  it("switches to After with his two messages and the second reply, and back", () => {
    render(<Workflow page={page} />);
    fireEvent.click(screen.getByRole("button", { name: "After" }));
    expect(screen.getByRole("button", { name: "After" }).getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelectorAll(".ba-quotes blockquote")).toHaveLength(2);
    expect(body()).toBe(words(1));
    fireEvent.click(screen.getByRole("button", { name: "Before" }));
    expect(body()).toBe(words(0));
  });

  it("has no inner scroll box", () => {
    render(<Workflow page={page} />);
    expect(document.querySelector(".reply")!.getAttribute("tabindex")).toBeNull();
  });
});

describe("prompt blocks", () => {
  it("show short prompts whole and clip long ones to eight lines", () => {
    render(<Workflow page={page} />);
    for (const part of promptParts(page)) {
      const block = sectionOf(part.id).querySelector(".prompt")!;
      const shown = block.querySelector("pre")!.textContent;
      const lines = part.prompt!.split("\n");
      if (lines.length <= PROMPT_PREVIEW_LINES) {
        expect(shown).toBe(part.prompt);
        expect(block.querySelector(".prompt-foot")).toBeNull();
      } else {
        expect(shown).toBe(lines.slice(0, PROMPT_PREVIEW_LINES).join("\n"));
        expect(within(block as HTMLElement).getByRole("button", { name: "Show full prompt" })).toBeTruthy();
      }
    }
  });

  it("expand in place and collapse again", () => {
    render(<Workflow page={page} />);
    const part = promptParts(page).find((p) => p.prompt!.split("\n").length > PROMPT_PREVIEW_LINES)!;
    const block = sectionOf(part.id).querySelector(".prompt") as HTMLElement;
    fireEvent.click(within(block).getByRole("button", { name: "Show full prompt" }));
    expect(block.querySelector("pre")!.textContent).toBe(part.prompt);
    fireEvent.click(within(block).getByRole("button", { name: "Show less" }));
    expect(block.querySelector("pre")!.textContent).not.toBe(part.prompt);
  });

  it("copy the whole prompt even while it is clipped", async () => {
    render(<Workflow page={page} />);
    for (const part of promptParts(page)) {
      const block = sectionOf(part.id).querySelector(".prompt") as HTMLElement;
      fireEvent.click(within(block).getByRole("button", { name: "Copy" }));
      await waitFor(() => expect(writeText).toHaveBeenLastCalledWith(part.prompt));
      await within(block).findByRole("button", { name: "Copied" });
    }
  });

  it("copy every prompt with Copy for my agent", async () => {
    render(<Workflow page={page} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy for my agent" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toBe(buildAgentText(page));
    for (const p of promptParts(page)) expect(copied).toContain(p.prompt!);
  });
});

describe("the stage: boxes are links", () => {
  it("links every company box to the section that explains it", () => {
    render(<Workflow page={page} />);
    const expected: Record<string, string> = {
      "Company policy": "company-policy",
      "Project playbook": "project-playbook",
      Aedwon: "mindset",
      Lead: "the-org-chart",
      Advisor: "the-org-chart",
      Implementation: "the-org-chart",
      Bulk: "the-org-chart",
      Auditor: "outside-audit",
    };
    const links = [...document.querySelectorAll(".org a.part")];
    expect(links.map((a) => a.querySelector(".nm")!.textContent).sort()).toEqual(Object.keys(expected).sort());
    for (const a of links) {
      const label = a.querySelector(".nm")!.textContent!;
      expect(a.getAttribute("href")).toBe(`#${expected[label]}`);
      expect(document.getElementById(expected[label])).not.toBeNull();
    }
  });

  it("links every stop of the task path and the audit bracket to their sections", () => {
    render(<Workflow page={page} />);
    const stops = [...document.querySelectorAll(".tp a.tp-stop")];
    expect(stops.map((a) => a.getAttribute("href"))).toEqual(page.task.picture.line.map((id) => `#${id}`));
    expect(stops.map((a) => a.textContent)).toEqual(page.task.picture.line.map((id) => page.task.parts.find((p) => p.id === id)!.title));
    expect(document.querySelector('.tp-audit a.part')!.getAttribute("href")).toBe("#outside-audit");
    expect(stops.some((a) => a.getAttribute("href") === "#outside-audit")).toBe(false);
  });

  it("gives narrow screens a still list of the same links before the task sections", () => {
    render(<Workflow page={page} />);
    const list = document.querySelector(".path-list")!;
    expect([...list.querySelectorAll("a.part")].map((a) => a.getAttribute("href"))).toEqual([...page.task.picture.line, "outside-audit"].map((id) => `#${id}`));
    expect(list.nextElementSibling!.id).toBe(page.task.parts[0].id);
  });

  it("scrolls to the section and moves focus to its heading", () => {
    render(<Workflow page={page} />);
    fireEvent.click(document.querySelector('.stage a[href="#company-policy"]')!);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    expect(document.activeElement).toBe(document.getElementById("company-policy-title"));
  });

  it("jumps at once when reduced motion is requested", () => {
    mockMedia({ wide: true, reduce: true });
    render(<Workflow page={page} />);
    fireEvent.click(document.querySelector('.stage a[href="#outside-audit"]')!);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
  });
});

describe("the stage follows the reading", () => {
  const cases: [string, string[]][] = [
    ["mindset", ["Advisor", "Aedwon", "Auditor", "Bulk", "Company policy", "Implementation", "Lead", "Project playbook"]],
    ["treatment", ["Aedwon", "Lead"]],
    ["company-policy", ["Company policy"]],
    ["project-playbook", ["Project playbook"]],
    ["the-org-chart", ["Advisor", "Bulk", "Implementation", "Lead"]],
    ["codex", ["Auditor", "Bulk", "Implementation"]],
    ["tools", []],
  ];

  it("lights everything before the first section", async () => {
    mockLayout();
    render(<Workflow page={page} />);
    await waitFor(() => expect(document.querySelectorAll(".org .conn")).toHaveLength(7));
    expect(litNodes()).toHaveLength(8);
    expect(litLines()).toBe(7);
  });

  it.each(cases)("lights the right boxes while reading %s", async (id, expected) => {
    render(<Workflow page={page} />);
    await readAt(id);
    expect(litNodes()).toEqual(expected);
    for (const a of document.querySelectorAll(".org a.part:not(.lit)")) expect(a.classList.contains("back")).toBe(true);
  });

  it("lights the lines that belong to the section", async () => {
    mockLayout();
    render(<Workflow page={page} />);
    await waitFor(() => expect(document.querySelectorAll(".org .conn")).toHaveLength(7));
    const lines = () => [...document.querySelectorAll(".org .conn.lit")].length;
    await readAt("treatment");
    expect(lines()).toBe(1);
    await readAt("company-policy");
    expect(lines()).toBe(1);
    await readAt("project-playbook");
    expect(lines()).toBe(1);
    await readAt("the-org-chart");
    expect(lines()).toBe(3);
    await readAt("codex");
    expect(lines()).toBe(0);
    await readAt("tools");
    expect(lines()).toBe(0);
  });

  it("changes to the path of a task from Top-down approach and fills the line to the current stop", async () => {
    render(<Workflow page={page} />);
    const stage = document.querySelector(".stage")!;
    await readAt("tools");
    expect(stage.getAttribute("data-mode")).toBe("company");
    await readAt("top-down-approach");
    expect(stage.getAttribute("data-mode")).toBe("task");
    const states = () => [...document.querySelectorAll(".tp a.tp-stop")].map((a) => a.className.replace("tp-stop ", ""));
    expect(states()).toEqual(["current", "later", "later", "later", "later", "later", "later"]);
    await readAt("standards-before-work");
    expect(states()).toEqual(["done", "done", "current", "later", "later", "later", "later"]);
    expect((document.querySelector(".tp-fill") as HTMLElement).style.transform).toBe("scaleY(0.3333333333333333)");
    expect(document.querySelector(".tp-bracket")!.classList.contains("on")).toBe(false);
    await readAt("outside-audit");
    expect(states()).toEqual(["done", "done", "done", "done", "done", "later", "later"]);
    expect(document.querySelector(".tp-bracket")!.classList.contains("on")).toBe(true);
    expect(document.querySelector(".tp-audit a.part")!.classList.contains("lit")).toBe(true);
    expect(document.querySelector(".tp-return")!.classList.contains("on")).toBe(false);
    await readAt("process-improvement");
    expect(states()).toEqual(["done", "done", "done", "done", "done", "done", "current"]);
    expect(document.querySelector(".tp-return")!.classList.contains("on")).toBe(true);
  });

  it("keeps everything lit and the stage still on narrow screens", async () => {
    mockMedia({ wide: false });
    render(<Workflow page={page} />);
    await readAt("tools");
    expect(litNodes()).toHaveLength(8);
    await readAt("codex");
    expect(litNodes()).toHaveLength(8);
    expect(document.querySelector(".stage")!.getAttribute("data-mode")).toBe("company");
  });

  it("shows the picture at once under reduced motion", async () => {
    mockMedia({ wide: true, reduce: true });
    render(<Workflow page={page} />);
    expect(document.querySelectorAll(".stage .signature").length).toBeGreaterThan(0);
  });
});

describe("reply reader", () => {
  it("reads headings, lists, rules, bold and code", () => {
    const blocks = parseReply("### Title\n\ntext **bold** and `code`\n\n1. one\n2. two\n\n---\n- a\n- b");
    expect(blocks.map((b) => b.t)).toEqual(["h", "p", "ol", "hr", "ul"]);
  });
});

describe("unlisted page", () => {
  it("serves every prompt as plain text", async () => {
    const res = GET();
    expect(res.headers.get("content-type")).toMatch(/^text\/plain/);
    const body = await res.text();
    for (const p of promptParts(page)) expect(body).toContain(p.prompt!);
  });

  it("tells search engines not to index it", async () => {
    const { metadata } = await import("../layout");
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.alternates?.canonical).toBe("/workflow");
  });

  it("is absent from the sitemap", () => {
    expect(sitemap().some((e) => e.url.includes("/workflow"))).toBe(false);
  });
});
