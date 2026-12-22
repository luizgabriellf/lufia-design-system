import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { FileTextIcon, InboxIcon } from "../Icon/icons";
import { StatusIcon } from "../StatusIcon";
import { Thumbnail, type ThumbnailSize, type ThumbnailTint } from "./Thumbnail";

const SIZES: ThumbnailSize[] = ["xs", "sm", "md", "lg", "xl"];
const TINTS: ThumbnailTint[] = ["accent", "success", "warning", "ai", "neutral"];

/** An inline SVG photo, so the stories need no network. */
const PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64"><rect width="96" height="64" fill="#8a9a7b"/><rect x="14" y="12" width="68" height="40" rx="6" fill="#e6ecd9"/><circle cx="34" cy="28" r="7" fill="#8a9a7b"/><path d="M22 52l20-18 14 12 10-8 14 14z" fill="#8a9a7b"/></svg>',
  );
const BROKEN = "https://invalid.example/missing.png";

const meta = {
  title: "Components/Data display/Thumbnail",
  component: Thumbnail,
  parameters: { layout: "padded" },
  args: { icon: <FileTextIcon size="1em" /> },
  argTypes: {
    size: { control: "inline-radio", options: SIZES },
    fit: { control: "inline-radio", options: ["cover", "contain"] },
    tint: { control: "inline-radio", options: [undefined, ...TINTS] },
  },
} satisfies Meta<typeof Thumbnail>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithPhoto: Story = { args: { src: PHOTO, size: "xl" } };
/** The photo is cropped to fill the square by default; `contain` shows all of it. */
export const Contain: Story = { args: { src: PHOTO, size: "xl", fit: "contain" } };
/** A broken URL falls back to the icon, in the same box. */
export const MissingPhoto: Story = { args: { src: BROKEN, size: "lg" } };
export const NoPhotoNoIcon: Story = { args: { icon: undefined } };
/** With `alt` the thumbnail is an image with that name; without it, it is hidden from assistive technology. */
export const Labelled: Story = { args: { src: PHOTO, alt: "Front view of the item", size: "lg" } };
export const WithBadge: Story = {
  args: {
    size: "xl",
    icon: <InboxIcon size="1em" />,
    badge: <StatusIcon tone="warning" variant="ring" size="sm" label="Low stock" />,
  },
};

function Row({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" }}>{children}</div>
  );
}

export const Sizes: Story = {
  render: () => (
    <Row>
      {SIZES.map((size) => (
        <Thumbnail key={size} size={size} icon={<FileTextIcon size="1em" />} />
      ))}
      {SIZES.map((size) => (
        <Thumbnail key={`p${size}`} size={size} src={PHOTO} />
      ))}
    </Row>
  ),
};

export const Tints: Story = {
  render: () => (
    <Row>
      {TINTS.map((tint) => (
        <Thumbnail key={tint} tint={tint} size="lg" icon={<FileTextIcon size="1em" />} />
      ))}
    </Row>
  ),
};

/** The name is printed beside the thumbnail; a long one wraps and the square keeps its size. */
export const LongName: Story = {
  render: () => (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", inlineSize: "14rem" }}>
      <Thumbnail icon={<InboxIcon size="1em" />} tintKey="long" />
      <span style={{ overflowWrap: "anywhere" }}>
        A very long name of a thing that wraps onto several lines without moving the square
      </span>
    </div>
  ),
};

export const Phone320: Story = {
  render: () => (
    <Row>
      <Thumbnail
        size="xl"
        src={PHOTO}
        badge={<StatusIcon tone="success" variant="ring" size="sm" label="Ready" />}
      />
      <Thumbnail size="xl" src={BROKEN} icon={<InboxIcon size="1em" />} />
      <Thumbnail size="xl" icon={<FileTextIcon size="1em" />} tint="accent" />
    </Row>
  ),
  globals: { viewport: { value: "w320", isRotated: false } },
};

export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl">
      <Row>
        <Thumbnail
          size="xl"
          icon={<InboxIcon size="1em" />}
          badge={<StatusIcon tone="warning" variant="ring" size="sm" label="Low stock" />}
        />
        <Thumbnail size="xl" src={PHOTO} />
      </Row>
    </div>
  ),
};

/** Every theme and mode: dark is the second column. In forced-colors mode the tint gives way to a border in text colour. */
export const AllThemes: Story = {
  render: () => (
    <ThemeMatrix>
      <Row>
        {TINTS.map((tint) => (
          <Thumbnail key={tint} tint={tint} size="lg" icon={<FileTextIcon size="1em" />} />
        ))}
        <Thumbnail size="lg" src={PHOTO} />
      </Row>
    </ThemeMatrix>
  ),
};
