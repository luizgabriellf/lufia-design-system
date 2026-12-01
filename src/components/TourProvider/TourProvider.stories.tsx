import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useMemo, useState } from "react";
import { Button } from "../Button";
import { MoreActions } from "../MoreActions";
import {
  TourProvider,
  TourStartButton,
  useTours,
  type TourProviderLabels,
  type TourProviderProps,
} from "./TourProvider";
import type { TourDefinition } from "./tourMachine";

const labels: TourProviderLabels = {
  next: "Next",
  back: "Back",
  skip: "Skip tour",
  close: "Close tour",
  finish: "Done",
  skipStep: "Skip step",
  doHint: "Do this on the page to continue",
  seeking: "Opening this part of the page…",
  blocked: "Close the open window to see this part",
  stepOf: (current, total, tour) => `${tour.title} · step ${current} of ${total}`,
};

const tours: TourDefinition[] = [
  {
    id: "getting-started",
    title: "Getting started",
    steps: [
      {
        target: "create",
        title: "Create a project",
        body: "Projects hold your tasks. Start with this button.",
      },
      {
        route: "/team",
        target: "invite",
        title: "Invite a teammate",
        body: "The tour moved to the Team page for you. Send an invite from here.",
        placement: "bottom",
      },
      {
        target: "archive",
        title: "Archive old work",
        body: "Archiving lives in this menu, so the spotlight is on the menu button until you open it.",
      },
      {
        route: "/projects",
        title: "That is all",
        body: "Reopen this tour from the help menu whenever you like.",
      },
    ],
  },
  {
    id: "try-it",
    title: "Try it",
    steps: [
      { target: "create", mode: "do", title: "Create a project", body: "Press the button to continue." },
      { title: "Nice", body: "You did it." },
    ],
  },
];

/** The host's router in miniature: a path with a query, and a `navigate` that swaps it. */
function useFakeRouter(initial: string) {
  const [path, setPath] = useState(initial);
  const location = useMemo(() => {
    const [pathname = "/", search = ""] = path.split(/(?=\?)/);
    return { pathname, search };
  }, [path]);
  return { location, navigate: setPath };
}

/** Starts a tour once, when it mounts, so a story opens with the card already showing. */
function StartOnMount({ tourId, stepIndex }: { tourId: string; stepIndex?: number }) {
  const tourApi = useTours();
  useEffect(() => {
    tourApi?.start(tourId, stepIndex);
    // Once, when the story mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

type DemoProps = Partial<Omit<TourProviderProps, "children" | "tours">> & {
  /** A tour to start when the story loads. */
  autoStart?: { tourId: string; stepIndex?: number };
};

function Demo({ autoStart, ...props }: DemoProps) {
  const { location, navigate } = useFakeRouter("/projects");
  return (
    <TourProvider
      tours={tours}
      location={location}
      navigate={navigate}
      storageKey="lufia.story.tours"
      labels={labels}
      missingBody="This is not on the page right now. You can skip the step or leave the tour."
      standInNote="It is in this menu: press the button to open it."
      dialogLayout={{ dock: true, beside: true, clipSpotlight: true }}
      compactOnTyping={{ hideBelowHeight: 480 }}
      {...props}
    >
      {autoStart ? <StartOnMount {...autoStart} /> : null}
      <div style={{ display: "grid", gap: "1rem", padding: "1.5rem", minBlockSize: "24rem" }}>
        <nav aria-label="Pages" style={{ display: "flex", gap: "0.75rem" }}>
          <Button
            variant={location.pathname === "/projects" ? "primary" : "secondary"}
            onClick={() => navigate("/projects")}
          >
            Projects
          </Button>
          <Button
            variant={location.pathname === "/team" ? "primary" : "secondary"}
            onClick={() => navigate("/team")}
          >
            Team
          </Button>
        </nav>
        {location.pathname === "/projects" ? (
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
            <Button variant="primary" data-tour="create">
              New project
            </Button>
            <MoreActions
              label="More actions"
              items={[
                { key: "archive", label: "Archive", attributes: { "data-tour": "archive" } },
                { key: "export", label: "Export" },
              ]}
            />
            <TourStartButton tourId="getting-started">Show me around</TourStartButton>
            <TourStartButton tourId="try-it">Let me try it</TourStartButton>
          </div>
        ) : (
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <Button variant="primary" data-tour="invite">
              Invite a teammate
            </Button>
          </div>
        )}
      </div>
    </TourProvider>
  );
}

const meta = {
  title: "Components/Overlays/TourProvider",
  component: Demo,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Press "Show me around": the tour starts, then moves to the Team page by itself and comes back. */
export const Default: Story = {};
/** The tour is already running when the story loads. */
export const Running: Story = { args: { autoStart: { tourId: "getting-started" } } };
/** A `do` step waits for a click on its target; the next button is hidden. */
export const WaitsForTheTarget: Story = { args: { autoStart: { tourId: "try-it" } } };
/** An anchor held by a closed overflow menu is stood in for by the menu button, with `standInNote`. */
export const InsideAMenu: Story = { args: { autoStart: { tourId: "getting-started", stepIndex: 2 } } };
