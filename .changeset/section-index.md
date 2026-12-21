---
"@lufia/design-system": minor
---

New `SectionIndex` component: a wrapping row of links to the sections of the same page, for long pages such as reports. A plain click scrolls to the section (smoothly, instantly under reduced motion) and moves focus to it, setting `tabindex="-1"` on a target that cannot take focus. Links are 44px tall under a coarse pointer or on phones. Import from `@lufia/design-system/components/SectionIndex`.
