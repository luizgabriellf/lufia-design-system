import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { StatusIcon } from "../StatusIcon";
import { Avatar, type AvatarSize, type AvatarTint } from "./Avatar";
import { AvatarGroup } from "./AvatarGroup";

const SIZES: AvatarSize[] = ["xs", "sm", "md", "lg", "xl"];
const TINTS: AvatarTint[] = ["1", "2", "3", "4", "neutral"];

/** An inline SVG photo, so the stories need no network. */
const PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#7a8ba8"/><circle cx="32" cy="25" r="11" fill="#dfe6f2"/><path d="M10 64c2-16 12-22 22-22s20 6 22 22z" fill="#dfe6f2"/></svg>',
  );
const BROKEN = "https://invalid.example/missing.png";

const NAMES = [
  "Ada Lovelace",
  "Maria da Silva",
  "Ana de Souza e Silva",
  "Élodie Östergård",
  "Madonna",
  "Acme Industries Ltd",
  "山田 太郎",
  "🚀 Rocket Labs",
  "🙂",
  "",
];

const meta = {
  title: "Components/Data display/Avatar",
  component: Avatar,
  parameters: { layout: "padded" },
  args: { name: "Ada Lovelace" },
  argTypes: {
    size: { control: "inline-radio", options: SIZES },
    shape: { control: "inline-radio", options: ["circle", "square"] },
    tint: { control: "inline-radio", options: [undefined, ...TINTS] },
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithImage: Story = { args: { src: PHOTO } };
/** A broken URL falls back to the initials, in the same box. */
export const MissingImage: Story = { args: { src: BROKEN } };
export const Organisation: Story = { args: { name: "Acme Industries Ltd", shape: "square" } };
/** Alone, without the name printed beside it, the avatar is an image named by `name`. */
export const Labelled: Story = { args: { decorative: false } };
export const WithBadge: Story = {
  args: {
    size: "xl",
    badge: <StatusIcon tone="success" variant="ring" size="sm" label="Active" />,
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
        <Avatar key={size} name="Ada Lovelace" size={size} />
      ))}
      {SIZES.map((size) => (
        <Avatar key={`i${size}`} name="Ada Lovelace" size={size} src={PHOTO} />
      ))}
    </Row>
  ),
};

/** The tint comes from the key, so a name always has the same colour; five tints in all. */
export const Tints: Story = {
  render: () => (
    <Row>
      {TINTS.map((tint) => (
        <Avatar key={tint} name={`Tint ${tint}`} tint={tint} />
      ))}
    </Row>
  ),
};

/** One word, particles, accents, CJK, emoji and an empty name (a generic person glyph). */
export const Names: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "0.5rem" }}>
      {NAMES.map((name) => (
        <div key={name} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <Avatar name={name} />
          <span>{name || "(empty name)"}</span>
        </div>
      ))}
    </div>
  ),
};

/** The name is printed beside the avatar; a long one wraps and the avatar keeps its size. */
export const LongName: Story = {
  render: () => (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", inlineSize: "14rem" }}>
      <Avatar name="Maximiliano Bartholomew de Albuquerque-Villanueva Junior" />
      <span style={{ overflowWrap: "anywhere" }}>
        Maximiliano Bartholomew de Albuquerque-Villanueva Junior
      </span>
    </div>
  ),
};

export const Group: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "1rem" }}>
      <AvatarGroup label="Assigned people">
        <Avatar name="Ada Lovelace" />
        <Avatar name="Grace Hopper" src={PHOTO} />
        <Avatar name="Alan Turing" />
      </AvatarGroup>
      <AvatarGroup
        label="Assigned people"
        max={3}
        size="sm"
        overflowLabel={(count) => `${count} more people`}
      >
        {[
          "Ada Lovelace",
          "Grace Hopper",
          "Alan Turing",
          "Katherine Johnson",
          "Linus Torvalds",
          "Margaret Hamilton",
        ].map((name) => (
          <Avatar key={name} name={name} />
        ))}
      </AvatarGroup>
    </div>
  ),
};

export const Phone320: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <Row>
        <Avatar name="Ada Lovelace" size="xl" />
        <Avatar name="Acme Industries" size="xl" shape="square" />
      </Row>
      <AvatarGroup label="Assigned people" max={4} size="lg">
        {NAMES.slice(0, 7).map((name) => (
          <Avatar key={name} name={name} />
        ))}
      </AvatarGroup>
    </div>
  ),
  globals: { viewport: { value: "w320", isRotated: false } },
};

export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={{ display: "grid", gap: "1rem" }}>
      <Row>
        <Avatar
          name="Ada Lovelace"
          size="xl"
          badge={<StatusIcon tone="success" variant="ring" size="sm" label="Active" />}
        />
        <Avatar name="Acme Industries" size="xl" shape="square" />
      </Row>
      <AvatarGroup label="Assigned people" max={3}>
        {NAMES.slice(0, 6).map((name) => (
          <Avatar key={name} name={name} />
        ))}
      </AvatarGroup>
    </div>
  ),
};

/** Every theme and mode: dark is the second column. In forced-colors mode the tint gives way to a border in text colour. */
export const AllThemes: Story = {
  render: () => (
    <ThemeMatrix>
      <div style={{ display: "grid", gap: "0.75rem" }}>
        <Row>
          {TINTS.map((tint) => (
            <Avatar key={tint} name={`Tint ${tint}`} tint={tint} size="lg" />
          ))}
          <Avatar name="Ada Lovelace" size="lg" src={PHOTO} />
        </Row>
        <AvatarGroup label="Assigned people" max={3}>
          {NAMES.slice(0, 5).map((name) => (
            <Avatar key={name} name={name} />
          ))}
        </AvatarGroup>
      </div>
    </ThemeMatrix>
  ),
};
