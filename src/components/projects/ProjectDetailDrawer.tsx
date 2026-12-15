"use client";

import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  FolderKanban,
  IndianRupee,
  ListChecks,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  ProjectPriority,
  ProjectRecord,
  ProjectStatus,
  ProjectTask,
} from "@/lib/projects";

export type TeamMember = { id: string; name: string };

const STATUSES: ProjectStatus[] = [
  "Planning",
  "In Progress",
  "Under Review",
  "Completed",
];
const PRIORITIES: ProjectPriority[] = ["High", "Medium", "Low"];

const priorityTone: Record<ProjectPriority, string> = {
  High: "bg-rose-500/10 text-rose-500 border-rose-500/20",
  Medium: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  Low: "bg-sky-500/10 text-sky-500 border-sky-500/20",
};

const statusTone: Record<ProjectStatus, string> = {
  Planning: "bg-sky-500/10 text-sky-500",
  "In Progress": "bg-brand-primary/10 text-brand-primary",
  "Under Review": "bg-violet-500/10 text-violet-500",
  Completed: "bg-brand-green/15 text-brand-teal dark:text-brand-green",
};

type ProjectDetailDrawerProps = {
  project: ProjectRecord;
  teamPool: TeamMember[];
  canEdit: boolean;
  canCreate: boolean;
  canDelete: boolean;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<ProjectRecord>, msg?: string) => void;
  onOpenWizardEdit: (p: ProjectRecord) => void;
  onDuplicate: (p: ProjectRecord) => void;
  onRequestDelete: (p: ProjectRecord) => void;
};

export function ProjectDetailDrawer({
  project,
  teamPool,
  canEdit,
  canCreate,
  canDelete,
  onClose,
  onUpdate,
  onOpenWizardEdit,
  onDuplicate,
  onRequestDelete,
}: ProjectDetailDrawerProps) {
  const [newTaskName, setNewTaskName] = useState("");
  const [newTaskAssignee, setNewTaskAssignee] = useState(
    project.team[0] ?? ""
  );
  const [newTaskHours, setNewTaskHours] = useState("2");
  const [taskFilter, setTaskFilter] = useState<"all" | "pending" | "done">("all");

  const doneCount = project.tasks.filter((t) => t.done).length;
  const totalCount = project.tasks.length;
  const progress = totalCount
    ? Math.round((doneCount / totalCount) * 100)
    : project.status === "Completed"
      ? 100
      : 0;
  const totalHours = project.tasks.reduce((sum, t) => sum + (t.hours ?? 0), 0);
  const doneHours = project.tasks
    .filter((t) => t.done)
    .reduce((sum, t) => sum + (t.hours ?? 0), 0);
  const allTasksDone = totalCount > 0 && doneCount === totalCount;

  const filteredTasks = project.tasks
    .map((task, idx) => ({ task, idx }))
    .filter(({ task }) => {
      if (taskFilter === "pending") return !task.done;
      if (taskFilter === "done") return task.done;
      return true;
    });

  function toggleTask(index: number) {
    if (!canEdit) return;
    const nextTasks = project.tasks.map((t, i) =>
      i === index ? { ...t, done: !t.done } : t
    );
    onUpdate(project.id, { tasks: nextTasks });
  }

  function updateTaskField(index: number, patch: Partial<ProjectTask>) {
    if (!canEdit) return;
    const nextTasks = project.tasks.map((t, i) =>
      i === index ? { ...t, ...patch } : t
    );
    onUpdate(project.id, { tasks: nextTasks });
  }

  function removeTask(index: number) {
    if (!canEdit) return;
    const nextTasks = project.tasks.filter((_, i) => i !== index);
    onUpdate(project.id, { tasks: nextTasks }, "Task removed.");
  }

  function addTask() {
    if (!canEdit || !newTaskName.trim()) return;
    const hrs = parseFloat(newTaskHours);
    const nextTask: ProjectTask = {
      name: newTaskName.trim(),
      done: false,
      ...(newTaskAssignee ? { assignee: newTaskAssignee } : {}),
      ...(Number.isFinite(hrs) && hrs > 0 ? { hours: hrs } : {}),
    };
    onUpdate(
      project.id,
      { tasks: [...project.tasks, nextTask] },
      "Task added."
    );
    setNewTaskName("");
  }

  function toggleTeamMember(memberId: string) {
    if (!canEdit) return;
    const exists = project.team.includes(memberId);
    const nextTeam = exists
      ? project.team.filter((id) => id !== memberId)
      : [...project.team, memberId];
    onUpdate(project.id, { team: nextTeam });
  }

  function toggleAllTasks(markDone: boolean) {
    if (!canEdit || project.tasks.length === 0) return;
    onUpdate(
      project.id,
      { tasks: project.tasks.map((t) => ({ ...t, done: markDone })) },
      markDone ? "All tasks marked done." : "All tasks reopened."
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-surface-border bg-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-surface-border px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-background px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                {project.id}
              </span>
              <span className="rounded-full bg-brand-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                {project.category}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${priorityTone[project.priority]}`}
              >
                {project.priority} Priority
              </span>
            </div>
            <h2 className="mt-2 text-lg font-bold text-foreground">
              {project.title}
            </h2>
            <p className="mt-0.5 text-xs text-muted">{project.client}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDuplicate(project);
                }}
                title="Duplicate project"
                className="rounded-lg border border-surface-border p-2 text-muted transition-colors hover:border-brand-primary/40 hover:text-brand-primary"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWizardEdit(project);
                }}
                title="Edit full project"
                className="rounded-lg border border-surface-border p-2 text-muted transition-colors hover:border-brand-primary/40 hover:text-brand-primary"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => onRequestDelete(project)}
                title="Delete project"
                className="rounded-lg border border-surface-border p-2 text-muted transition-colors hover:border-rose-500/40 hover:text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-muted hover:bg-background hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Quick Status & Priority Controls */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-muted">
                Stage / Status
              </label>
              <select
                disabled={!canEdit}
                value={project.status}
                onChange={(e) => {
                  const next = e.target.value as ProjectStatus;
                  const nextTasks =
                    next === "Completed"
                      ? project.tasks.map((t) => ({ ...t, done: true }))
                      : project.tasks;
                  onUpdate(
                    project.id,
                    { status: next, tasks: nextTasks },
                    `Moved to ${next}.`
                  );
                }}
                className={`w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs font-semibold focus:border-brand-primary focus:outline-none disabled:opacity-70 ${statusTone[project.status]}`}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s} className="bg-surface text-foreground">
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-muted">
                Priority
              </label>
              <select
                disabled={!canEdit}
                value={project.priority}
                onChange={(e) =>
                  onUpdate(
                    project.id,
                    { priority: e.target.value as ProjectPriority },
                    "Priority updated."
                  )
                }
                className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs font-semibold text-foreground focus:border-brand-primary focus:outline-none disabled:opacity-70"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Metrics Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-surface-border bg-background/60 p-3">
              <p className="flex items-center gap-1 text-[10px] font-medium text-muted">
                <IndianRupee className="h-3 w-3" /> Budget
              </p>
              <p className="mt-1 text-sm font-bold tabular-nums">
                ₹{project.budget.toFixed(2)}L
              </p>
            </div>
            <div className="rounded-xl border border-surface-border bg-background/60 p-3">
              <p className="flex items-center gap-1 text-[10px] font-medium text-muted">
                <Calendar className="h-3 w-3" /> Timeline
              </p>
              <p className="mt-1 truncate text-xs font-semibold">
                {project.startDate || "—"} → {project.due || "—"}
              </p>
            </div>
            <div className="rounded-xl border border-surface-border bg-background/60 p-3">
              <p className="flex items-center gap-1 text-[10px] font-medium text-muted">
                <ListChecks className="h-3 w-3" /> Completion
              </p>
              <p className="mt-1 text-sm font-bold tabular-nums text-brand-primary">
                {progress}% ({doneCount}/{totalCount})
              </p>
            </div>
            <div className="rounded-xl border border-surface-border bg-background/60 p-3">
              <p className="flex items-center gap-1 text-[10px] font-medium text-muted">
                <Clock className="h-3 w-3" /> Effort
              </p>
              <p className="mt-1 text-sm font-bold tabular-nums">
                {totalHours > 0 ? `${doneHours}/${totalHours}h` : "—"}
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-background">
              <div
                className="nova-gradient h-full rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            {allTasksDone && project.status !== "Completed" && canEdit && (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-brand-green/30 bg-brand-green/10 px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-brand-teal dark:text-brand-green">
                  <Sparkles className="h-3.5 w-3.5" /> All tasks are completed!
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(
                      project.id,
                      { status: "Completed" },
                      "Project marked Completed."
                    )
                  }
                  className="rounded-lg bg-brand-teal px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                >
                  Mark Completed
                </button>
              </div>
            )}
          </div>

          {/* Team Assignment */}
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
              <Users className="h-3.5 w-3.5" /> Assigned Team ({project.team.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {teamPool.map((m) => {
                const active = project.team.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => toggleTeamMember(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors disabled:cursor-default ${
                      active
                        ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                        : "border border-surface-border bg-background text-muted hover:text-foreground"
                    }`}
                  >
                    <span className="grid h-4 w-4 place-items-center rounded-full bg-brand-primary/15 text-[8px] font-bold text-brand-primary">
                      {m.id}
                    </span>
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Task Checklist */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <FolderKanban className="h-3.5 w-3.5" /> Deliverables &amp; Tasks (
                {doneCount}/{totalCount})
              </p>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center rounded-lg border border-surface-border bg-background p-0.5 text-[10px] font-semibold">
                  {(["all", "pending", "done"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setTaskFilter(f)}
                      className={`rounded-md px-2 py-0.5 capitalize transition-colors ${
                        taskFilter === f
                          ? "bg-brand-primary/15 text-brand-primary"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                {canEdit && project.tasks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleAllTasks(!allTasksDone)}
                    className="rounded-lg border border-surface-border px-2 py-1 text-[10px] font-semibold text-muted hover:border-brand-primary/40 hover:text-brand-primary"
                  >
                    {allTasksDone ? "Reopen all" : "Complete all"}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {filteredTasks.map(({ task, idx }) => (
                <div
                  key={`${idx}-${task.name}`}
                  className="group flex items-center gap-2.5 rounded-xl border border-surface-border bg-background/50 px-3 py-2 transition-colors hover:border-brand-primary/30"
                >
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => toggleTask(idx)}
                    className={`grid h-4.5 w-4.5 shrink-0 place-items-center rounded border transition-colors ${
                      task.done
                        ? "border-brand-green bg-brand-green/20 text-brand-teal dark:text-brand-green"
                        : "border-surface-border hover:border-brand-primary"
                    }`}
                  >
                    {task.done && <CheckCircle2 className="h-3.5 w-3.5" />}
                  </button>

                  <input
                    disabled={!canEdit}
                    value={task.name}
                    onChange={(e) =>
                      updateTaskField(idx, { name: e.target.value })
                    }
                    className={`min-w-0 flex-1 bg-transparent text-xs font-medium focus:outline-none ${
                      task.done
                        ? "text-muted line-through"
                        : "text-foreground"
                    }`}
                  />

                  <select
                    disabled={!canEdit}
                    value={task.assignee ?? ""}
                    onChange={(e) =>
                      updateTaskField(idx, {
                        assignee: e.target.value || undefined,
                      })
                    }
                    title="Task assignee"
                    className="rounded-lg border border-surface-border bg-surface px-1.5 py-1 text-[10px] font-semibold text-muted focus:border-brand-primary focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {teamPool.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-0.5 rounded-lg border border-surface-border bg-surface px-1.5 py-0.5">
                    <input
                      disabled={!canEdit}
                      type="number"
                      min={0}
                      step={0.5}
                      value={task.hours ?? ""}
                      placeholder="0"
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        updateTaskField(idx, {
                          hours: Number.isFinite(v) && v > 0 ? v : undefined,
                        });
                      }}
                      title="Estimated hours"
                      className="w-8 bg-transparent text-right text-[10px] tabular-nums text-foreground focus:outline-none"
                    />
                    <span className="text-[10px] text-muted">h</span>
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeTask(idx)}
                      title="Remove task"
                      className="rounded p-1 text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:text-rose-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}

              {filteredTasks.length === 0 && (
                <p className="rounded-xl border border-dashed border-surface-border py-6 text-center text-xs text-muted">
                  {project.tasks.length === 0
                    ? "No tasks yet. Add the first deliverable below."
                    : `No ${taskFilter} tasks.`}
                </p>
              )}
            </div>

            {canEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addTask();
                }}
                className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-surface-border bg-background/40 p-2"
              >
                <input
                  value={newTaskName}
                  onChange={(e) => setNewTaskName(e.target.value)}
                  placeholder="Add new task or milestone..."
                  className="min-w-[160px] flex-1 bg-transparent px-2 py-1 text-xs focus:outline-none"
                />
                <select
                  value={newTaskAssignee}
                  onChange={(e) => setNewTaskAssignee(e.target.value)}
                  className="rounded-lg border border-surface-border bg-surface px-2 py-1 text-[11px] text-muted focus:outline-none"
                >
                  <option value="">Assignee</option>
                  {teamPool.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} · {m.name.split(" ")[0]}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1 rounded-lg border border-surface-border bg-surface px-2 py-1">
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={newTaskHours}
                    onChange={(e) => setNewTaskHours(e.target.value)}
                    className="w-8 bg-transparent text-right text-[11px] tabular-nums focus:outline-none"
                  />
                  <span className="text-[10px] text-muted">h</span>
                </div>
                <button
                  type="submit"
                  disabled={!newTaskName.trim()}
                  className="nova-gradient inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </form>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
