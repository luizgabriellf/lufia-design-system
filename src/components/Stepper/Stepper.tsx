"use client";

import type { HTMLAttributes } from "react";
import { useLufia } from "../LufiaProvider";
import { StatusIcon } from "../StatusIcon/StatusIcon";
import styles from "./Stepper.module.css";

export type StepDef = {
  /** Stable key. */
  key: string;
  /** Short label shown under/next to the step number. */
  label: string;
  /**
   * What the step holds, independent of where the user is. Leave it out to keep the default: a step before `current` reads as
   * complete. `complete` shows a check, `incomplete` (visited but unfinished) a dashed dot with an exclamation mark, and
   * `error` a cross; each is also read out after the step's name, so it never relies on colour alone. The active step keeps
   * its number and is only announced.
   */
  status?: StepStatus;
};

/** What a step holds: all its required input is in, some is missing, or it has errors. */
export type StepStatus = "complete" | "incomplete" | "error";

export type StepperProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  /** The steps, in order. The step at `current` is active, the ones before it are done. */
  steps: StepDef[];
  /** Index of the active step (0-based). */
  current: number;
  /** Optional: jump to an already-visited step. */
  onStepClick?: (index: number) => void;
};

/**
 * Mobile-first step indicator. On small screens it shows a compact
 * "X / N" caption with the active label plus a dot strip; from 600px
 * it expands into the full numbered row with connectors. The visually-hidden
 * status remains available at every viewport width so screen readers announce
 * each parent-driven step transition.
 */
export function Stepper({ steps, current, onStepClick, className, ...rest }: StepperProps) {
  const { labels } = useLufia();
  const statusText: Record<StepStatus, string> = {
    complete: labels.stepComplete,
    incomplete: labels.stepIncomplete,
    error: labels.stepError,
  };
  const activeLabel = steps[current]?.label ?? "";

  return (
    <div {...rest} className={[styles.stepper, className].filter(Boolean).join(" ")}>
      <span className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">
        {current + 1} / {steps.length}: {activeLabel}
      </span>

      {/* Compact caption — visible on small screens */}
      <p className={styles.caption} aria-hidden="true">
        <span className={styles.captionCount}>
          {current + 1} / {steps.length}
        </span>
        <span className={styles.captionLabel}>{activeLabel}</span>
      </p>

      <ol className={styles.list}>
        {steps.map((step, i) => {
          const state = i < current ? "done" : i === current ? "active" : "todo";
          // An explicit status replaces the default "passed means done"; the active step keeps its number.
          const status = step.status;
          const shown = state === "active" || !status ? undefined : status;
          const mark =
            shown === "incomplete" ? (
              <StatusIcon tone="warning" variant="mark" size="sm" />
            ) : shown === "error" ? (
              <StatusIcon tone="danger" variant="mark" size="sm" />
            ) : shown === "complete" || (!status && state === "done") ? (
              <StatusIcon tone="success" variant="mark" size="sm" />
            ) : (
              i + 1
            );
          const name = `${i + 1}. ${step.label}${status ? `, ${statusText[status]}` : ""}`;
          return (
            <li
              key={step.key}
              className={`${styles.step} ${styles[state]}${shown ? ` ${styles[shown]}` : ""}`}
              data-status={status}
              aria-current={state === "active" ? "step" : undefined}
            >
              {onStepClick && i < current ? (
                <button type="button" className={styles.dot} onClick={() => onStepClick(i)} aria-label={name}>
                  {mark}
                </button>
              ) : (
                <span className={styles.dot}>
                  <span aria-hidden="true">{mark}</span>
                  <span className={styles.srOnly}>{name}</span>
                </span>
              )}
              <span className={styles.label} aria-hidden="true">
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
