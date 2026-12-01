"use client";

import { useContext, useId, type HTMLAttributes, type ReactNode } from "react";
import { Collapse } from "../../motion/Collapse";
import { Card } from "../Card";
import { ChevronDownIcon, CloseIcon } from "../Icon/icons";
import { IconButton } from "../IconButton";
import { ProgressBar } from "../ProgressBar";
import { StatusIcon, type StatusTone } from "../StatusIcon";
import { SuccessCheck } from "../SuccessCheck";
import { VisuallyHidden } from "../VisuallyHidden";
import { useControllableState } from "../FormField/useControllableState";
import { SetupGuideDockContext } from "../SetupGuideDock/SetupGuideDockContext";
import styles from "./SetupGuide.module.css";

export type SetupGuideStatus = "todo" | "done" | "pending" | "unavailable";

export type SetupGuideStep = {
  /** Stable key: the React key, the value of `expandedKey` and an entry of `recentlyCompleted`. */
  key: string;
  /** The step's name. It is the label of the step's toggle. */
  title: ReactNode;
  /** What the step is and why it matters. Shown when the step is expanded. */
  description?: ReactNode;
  /**
   * `todo`: not started. `done`: finished. `pending`: started and waiting on something outside the person's hands (a
   * review, a verification); it counts as not done. `unavailable`: cannot be done by this person (a plan or role
   * limit); it is left out of the count. Each has its own icon shape and a text label, so it never rests on colour.
   */
  status: SetupGuideStatus;
  /**
   * A short note beside the title, such as a time estimate. It sits inside the step's toggle, so it is read as part of
   * its name: keep it short plain text.
   */
  meta?: ReactNode;
  /** The call to action, rendered as given: the app passes its own link or button. Shown for `todo` and `done` steps. */
  action?: ReactNode;
  /** Shown instead of `action` when the step is `pending` or `unavailable`: what is happening, or why it is not available. */
  note?: ReactNode;
  /** The `key` of a group in `groups`. A step without one, or with an unknown one, is listed before the groups. */
  group?: string;
};

export type SetupGuideGroup = {
  /** Stable key, matched by `SetupGuideStep.group`. */
  key: string;
  /** The visible heading of the group. */
  title: ReactNode;
};

export type SetupGuideStatusLabels = Record<SetupGuideStatus, string>;

export type SetupGuideComplete = {
  /** The headline shown when every available step is done. */
  title: ReactNode;
  /** A line under the headline. */
  description?: ReactNode;
  /** A call to action, rendered as given. */
  action?: ReactNode;
};

export type SetupGuideProps = Omit<HTMLAttributes<HTMLElement>, "title" | "children"> & {
  /** The visible heading of the guide. It also names the region. */
  title: ReactNode;
  /** One short line under the title. */
  description?: ReactNode;
  /** Heading level of `title` (2 to 5). Group headings take the next level. Default 2. */
  headingLevel?: 2 | 3 | 4 | 5;
  /** The steps, in order. Steps that are `unavailable` are listed but not counted. */
  steps: readonly SetupGuideStep[];
  /** Headings that split the steps into sections, in order. Leave out for a single flat list. */
  groups?: readonly SetupGuideGroup[];
  /** Accessible name of the progress bar ("Setup progress"). */
  progressLabel: string;
  /** The visible fraction next to the bar, built from the counts ("3 of 7 done"). Strings come from the app. */
  formatProgress: (done: number, total: number) => ReactNode;
  /** Screen-reader text read before each step's title, one per status. Strings come from the app. */
  statusLabels: SetupGuideStatusLabels;
  /** The `key` of the open step, or `null` for none (controlled). Only one step is open at a time. */
  expandedKey?: string | null;
  /** The `key` of the step open at first (uncontrolled), or `null` for none. Default: the first `todo` step. */
  defaultExpandedKey?: string | null;
  /** Called with the `key` of the step the person opened, or `null` when they closed the open one. */
  onExpandedChange?: (key: string | null) => void;
  /** Whether the guide is minimised to its header and progress (controlled). */
  collapsed?: boolean;
  /** Start minimised (uncontrolled). Default `false`. */
  defaultCollapsed?: boolean;
  /** Called with the new value when the person minimises or restores the guide. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Accessible name of the button that minimises the guide. The minimise button renders when both labels are given. */
  collapseLabel?: string;
  /** Accessible name of the button that restores a minimised guide. */
  expandLabel?: string;
  /** Called when the person dismisses the guide. The dismiss button renders when `dismissLabel` is also given. */
  onDismiss?: () => void;
  /** Accessible name of the dismiss button. */
  dismissLabel?: string;
  /**
   * The `key`s of steps that have just become done. Their check plays a short celebration once, as it appears. Clear it
   * from the app once shown. Progress changes animate on their own, whether or not this is set.
   */
  recentlyCompleted?: readonly string[];
  /** Shown above the steps when every step that is not `unavailable` is done. */
  complete?: SetupGuideComplete;
};

const TONE: Record<SetupGuideStatus, StatusTone> = {
  todo: "needsInput",
  done: "success",
  pending: "pending",
  unavailable: "neutral",
};

type Section = { key: string; title: ReactNode | null; steps: readonly SetupGuideStep[] };

function sectionsOf(
  steps: readonly SetupGuideStep[],
  groups: readonly SetupGuideGroup[] | undefined,
): Section[] {
  if (!groups || groups.length === 0) return [{ key: "", title: null, steps }];
  const known = new Set(groups.map((group) => group.key));
  const loose = steps.filter((step) => step.group === undefined || !known.has(step.group));
  return [
    ...(loose.length > 0 ? [{ key: "", title: null, steps: loose }] : []),
    ...groups
      .map((group) => ({
        key: group.key,
        title: group.title,
        steps: steps.filter((step) => step.group === group.key),
      }))
      .filter((section) => section.steps.length > 0),
  ];
}

/** What a step shows when it opens: its description and then the action, or the note for a step that cannot act. */
function panelOf(step: SetupGuideStep): { description: ReactNode; extra: ReactNode } {
  const acts = step.status === "todo" || step.status === "done";
  return { description: step.description, extra: acts ? step.action : step.note };
}

const present = (node: ReactNode) => node !== undefined && node !== null && node !== false && node !== "";

/**
 * A home-page card that walks a new person through setting up a product: a progress bar with a count, and a list of
 * steps in which one is open at a time, with its description and call to action. Each step has a status (`todo`, `done`,
 * `pending`, `unavailable`) that shows as an icon and as text. `unavailable` steps are left out of the count and `pending`
 * steps count as not done.
 *
 * The guide can be minimised to its header and progress, dismissed (the app decides what that means and may offer
 * `SetupGuideLauncher` to bring it back), and shows a `complete` message once every available step is done. It never moves
 * focus by itself. Steps that just became done (`recentlyCompleted`) play a short celebration; reduced motion shows the
 * result without it.
 *
 * Inside a `SetupGuideDock` the guide is the content of the dock's panel: it drops its card chrome, shows the dock's close
 * control where the minimise button would be, and is never collapsed (`collapsed` and its labels are ignored).
 */
export function SetupGuide({
  title,
  description,
  headingLevel = 2,
  steps,
  groups,
  progressLabel,
  formatProgress,
  statusLabels,
  expandedKey,
  defaultExpandedKey,
  onExpandedChange,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  collapseLabel,
  expandLabel,
  onDismiss,
  dismissLabel,
  recentlyCompleted,
  complete,
  className,
  ...rest
}: SetupGuideProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const bodyId = `${baseId}-body`;

  const counted = steps.filter((step) => step.status !== "unavailable");
  const total = counted.length;
  const done = counted.filter((step) => step.status === "done").length;
  const allDone = total > 0 && done === total;

  const [openKey, setOpenKey] = useControllableState<string | null>(
    expandedKey,
    defaultExpandedKey !== undefined
      ? defaultExpandedKey
      : (steps.find(
          (step) =>
            step.status === "todo" &&
            (present(step.description) || present(step.action) || present(step.note)),
        )?.key ?? null),
    onExpandedChange,
  );
  const dock = useContext(SetupGuideDockContext);
  const [collapsedState, setCollapsed] = useControllableState<boolean>(
    collapsedProp,
    defaultCollapsed,
    onCollapsedChange,
  );

  const collapsed = dock ? false : collapsedState;
  const celebrate = new Set(recentlyCompleted);
  const groupLevel = Math.min(6, headingLevel + 1) as 3 | 4 | 5 | 6;
  const GroupHeading = `h${groupLevel}` as const;
  const sections = sectionsOf(steps, groups);
  const canCollapse = !dock && collapseLabel !== undefined && expandLabel !== undefined;
  const canDismiss = onDismiss !== undefined && dismissLabel !== undefined;

  const action =
    dock || canCollapse || canDismiss ? (
      <div className={styles.actions}>
        {dock ? (
          <IconButton
            size="sm"
            aria-label={dock.closeLabel}
            icon={<ChevronDownIcon size="sm" />}
            onClick={dock.close}
          />
        ) : null}
        {canCollapse ? (
          <IconButton
            size="sm"
            aria-label={collapsed ? expandLabel : collapseLabel}
            aria-expanded={!collapsed}
            aria-controls={bodyId}
            className={styles.collapseButton}
            icon={<ChevronDownIcon size="sm" />}
            onClick={() => setCollapsed(!collapsed)}
          />
        ) : null}
        {canDismiss ? (
          <IconButton
            size="sm"
            aria-label={dismissLabel}
            icon={<CloseIcon size="sm" />}
            onClick={onDismiss}
          />
        ) : null}
      </div>
    ) : undefined;

  return (
    <Card
      {...rest}
      as="section"
      aria-labelledby={titleId}
      className={[styles.root, className].filter(Boolean).join(" ")}
      title={title}
      titleId={titleId}
      headingLevel={headingLevel}
      description={description}
      headerAction={action}
      data-docked={dock ? "" : undefined}
      data-collapsed={collapsed ? "" : undefined}
      data-complete={allDone ? "" : undefined}
    >
      <div className={styles.progress}>
        <ProgressBar
          className={styles.bar}
          size="sm"
          value={done}
          max={Math.max(total, 1)}
          label={progressLabel}
          tone={allDone ? "success" : "accent"}
          animateChanges
        />
        <span className={styles.figure}>{formatProgress(done, total)}</span>
      </div>
      {/* Live region present from the first render, so the completion is announced when it fills. */}
      <VisuallyHidden role="status">{allDone && complete ? complete.title : null}</VisuallyHidden>
      <Collapse id={bodyId} open={!collapsed}>
        <div className={styles.content}>
          {allDone && complete ? (
            <div className={styles.complete}>
              <SuccessCheck size="lg" className={styles.completeMark} />
              <div className={styles.completeText}>
                <p className={styles.completeTitle}>{complete.title}</p>
                {present(complete.description) ? (
                  <p className={styles.completeDescription}>{complete.description}</p>
                ) : null}
                {present(complete.action) ? (
                  <div className={styles.completeAction}>{complete.action}</div>
                ) : null}
              </div>
            </div>
          ) : null}
          {sections.map((section) => {
            const headingId = `${baseId}-group-${section.key}`;
            return (
              <div key={section.key} className={styles.section}>
                {section.title !== null ? (
                  <GroupHeading id={headingId} className={styles.groupTitle}>
                    {section.title}
                  </GroupHeading>
                ) : null}
                <ol className={styles.list} aria-labelledby={section.title !== null ? headingId : undefined}>
                  {section.steps.map((step) => {
                    const stepId = `${baseId}-step-${step.key}`;
                    const panelId = `${stepId}-panel`;
                    const { description: stepDescription, extra } = panelOf(step);
                    const expandable = present(stepDescription) || present(extra);
                    const open = expandable && openKey === step.key;
                    const heading = (
                      <>
                        <StatusIcon
                          tone={TONE[step.status]}
                          variant="ring"
                          size="sm"
                          className={styles.icon}
                          drawOn={step.status === "done" && celebrate.has(step.key)}
                        />
                        <span className={styles.title}>
                          <VisuallyHidden>{statusLabels[step.status]}:</VisuallyHidden> {step.title}
                        </span>
                        {present(step.meta) ? <span className={styles.meta}>{step.meta}</span> : null}
                        {expandable ? <ChevronDownIcon size="sm" className={styles.chevron} /> : null}
                      </>
                    );
                    return (
                      <li
                        key={step.key}
                        className={styles.step}
                        data-status={step.status}
                        data-state={open ? "open" : "closed"}
                        data-celebrate={step.status === "done" && celebrate.has(step.key) ? "" : undefined}
                      >
                        {expandable ? (
                          <button
                            type="button"
                            id={stepId}
                            className={styles.toggle}
                            aria-expanded={open}
                            aria-controls={panelId}
                            onClick={() => setOpenKey(open ? null : step.key)}
                          >
                            {heading}
                          </button>
                        ) : (
                          <div className={styles.toggle} data-static="">
                            {heading}
                          </div>
                        )}
                        {expandable ? (
                          <Collapse id={panelId} open={open}>
                            <div className={styles.panel}>
                              {present(stepDescription) ? (
                                <p className={styles.description}>{stepDescription}</p>
                              ) : null}
                              {present(extra) ? <div className={styles.extra}>{extra}</div> : null}
                            </div>
                          </Collapse>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      </Collapse>
    </Card>
  );
}
