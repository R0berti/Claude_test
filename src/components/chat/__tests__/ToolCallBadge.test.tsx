import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, test, expect } from "vitest";
import { ToolCallBadge } from "../ToolCallBadge";

afterEach(cleanup);

function makeInvocation(
  toolName: string,
  args: Record<string, unknown>,
  state: "call" | "result" = "result",
  result: unknown = "Success"
) {
  if (state === "result") {
    return { toolCallId: "test", toolName, args, state, result } as const;
  }
  return { toolCallId: "test", toolName, args, state } as const;
}

test("str_replace_editor create → 'Creating App.tsx'", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "create", path: "App.tsx" })} />);
  expect(screen.getByText("Creating App.tsx")).toBeTruthy();
});

test("str_replace_editor str_replace → 'Editing Button.tsx'", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "str_replace", path: "Button.tsx" })} />);
  expect(screen.getByText("Editing Button.tsx")).toBeTruthy();
});

test("str_replace_editor insert → 'Editing index.tsx'", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "insert", path: "index.tsx" })} />);
  expect(screen.getByText("Editing index.tsx")).toBeTruthy();
});

test("str_replace_editor view → 'Reading utils.ts'", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "view", path: "utils.ts" })} />);
  expect(screen.getByText("Reading utils.ts")).toBeTruthy();
});

test("str_replace_editor undo_edit → 'Undoing edit in Card.tsx'", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "undo_edit", path: "Card.tsx" })} />);
  expect(screen.getByText("Undoing edit in Card.tsx")).toBeTruthy();
});

test("file_manager rename → 'Renaming OldName.tsx'", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("file_manager", { command: "rename", path: "OldName.tsx" })} />);
  expect(screen.getByText("Renaming OldName.tsx")).toBeTruthy();
});

test("file_manager delete → 'Deleting TempFile.tsx'", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("file_manager", { command: "delete", path: "TempFile.tsx" })} />);
  expect(screen.getByText("Deleting TempFile.tsx")).toBeTruthy();
});

test("unknown tool falls back to tool name", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("some_other_tool", {})} />);
  expect(screen.getByText("some_other_tool")).toBeTruthy();
});

test("completed state renders green dot, not spinner", () => {
  const { container } = render(
    <ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "create", path: "App.tsx" }, "result", "ok")} />
  );
  expect(container.querySelector(".bg-emerald-500")).toBeTruthy();
  expect(container.querySelector(".animate-spin")).toBeNull();
});

test("in-progress state renders spinner, not green dot", () => {
  const { container } = render(
    <ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "create", path: "App.tsx" }, "call")} />
  );
  expect(container.querySelector(".animate-spin")).toBeTruthy();
  expect(container.querySelector(".bg-emerald-500")).toBeNull();
});

test("nested path extracts just the filename", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "str_replace", path: "src/components/Button.tsx" })} />);
  expect(screen.getByText("Editing Button.tsx")).toBeTruthy();
});
