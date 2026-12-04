---
name: Factory Floor
colors:
  primary: '#F4C21B'
  on-primary: '#16233A'
  primary-container: '#FFF1BF'
  on-primary-container: '#4A3A00'
  secondary: '#16233A'
  on-secondary: '#FFFFFF'
  secondary-container: '#DCE1EA'
  on-secondary-container: '#16233A'
  tertiary: '#2C4A7A'
  on-tertiary: '#FFFFFF'
  background: '#ECEDE9'
  on-background: '#16233A'
  surface: '#ECEDE9'
  surface-dim: '#E1E2DD'
  surface-bright: '#F5F5F2'
  surface-container-lowest: '#FFFFFF'
  surface-container-low: '#F7F7F5'
  surface-container: '#F1F2EF'
  surface-container-high: '#E6E7E3'
  surface-container-highest: '#DDDFDA'
  on-surface: '#16233A'
  on-surface-variant: '#556070'
  inverse-surface: '#16233A'
  inverse-on-surface: '#E8ECF2'
  inverse-primary: '#F4C21B'
  outline: '#8A93A0'
  outline-variant: '#D3D6D1'
  success: '#1E7F4F'
  on-success: '#FFFFFF'
  success-container: '#DDF0E5'
  on-success-container: '#0F4A2D'
  error: '#C4352B'
  on-error: '#FFFFFF'
  error-container: '#F8DEDB'
  on-error-container: '#7A1C15'
  warning: '#9A6A00'
  warning-container: '#FFF1BF'
  code-surface: '#16233A'
  on-code-surface: '#E8ECF2'
typography:
  display-lg:
    fontFamily: Archivo
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.01em
    fontStretch: 125%
  headline-md:
    fontFamily: Archivo
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: 0
    fontStretch: 112%
  title-sm:
    fontFamily: Archivo
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 22px
    letterSpacing: 0
    fontStretch: 100%
  body-base:
    fontFamily: Archivo
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 23px
    letterSpacing: 0
  body-sm:
    fontFamily: Archivo
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 19px
    letterSpacing: 0
  station-label:
    fontFamily: Archivo
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.01em
    fontStretch: 118%
  reward-xl:
    fontFamily: Archivo
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.01em
    fontStretch: 112%
  code:
    fontFamily: IBM Plex Mono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0
rounded:
  none: 0
  sm: 3px
  DEFAULT: 4px
  md: 6px
  lg: 10px
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 32px
---

## Brand & Style

Coding Task Factory is a pipeline that reads a real software repository
(pallets/click) and manufactures AI-coding benchmark tasks, each one proven
by tests. The interface is the factory floor: it shows raw material going in,
the stations it passes through, and inspected product coming out.

The personality is industrial, exact and calm. It borrows from factory
signage, inspection tags and machine panels, not from consumer apps. Nothing
is decorative: every rule, colour and label tells the viewer where a task is
in the line or whether it passed inspection. The audience is hackathon judges
and engineers, often watching a screen recording, so the most important
evidence must read in under three seconds.

## Colors

**Concrete** (#ECEDE9) is the floor: the page background. Work happens on
**Sheet** white (#FFFFFF) surfaces placed on it.

**Ink** (#16233A), a deep navy, carries all text, the sidebar and code
surfaces. It replaces black everywhere.

**Safety yellow** (#F4C21B) is used in exactly two places: the production
line band and the single primary action on a screen ("Run batch"). It never
appears as text colour, decoration or a second button. If yellow is on screen
somewhere else, it is wrong.

**Pass green** (#1E7F4F) and **Fail red** (#C4352B) are reserved for test
outcomes and rewards (1.0 / 0.0, passed / failed, verified / unverified).
They are never used for branding or navigation. Pair every status colour with
a word or icon so it is readable without colour.

**Steel** (#556070 text, #8A93A0 outlines, #D3D6D1 dividers) handles
secondary text, borders and quiet structure.

## Typography

**Archivo** is the only interface family. Its width axis does the
expressive work: page titles and production-line station names are set wide
(118–125% stretch), like stencilled factory signage; body copy and tables use
normal width for reading. Weights stay at 400, 600 and 700.

**IBM Plex Mono** is used only for literal machine content: commit hashes,
file paths, test IDs, terminal commands and file contents. It is never used
for labels, headings or status words.

All text is sentence case. No all-caps labels, no tracked-out eyebrows above
headings. Status words read as words ("Verified", "Rejected: duplicate axis"),
not shouted codes.

The reward numbers (0.0 and 1.0) are the largest type in a task view
(`reward-xl`), because they are the proof.

## Layout & Spacing

A fixed left sidebar (248px, Ink) holds navigation. The work area is a
max 1280px column on Concrete with 32px margins on desktop, 16px on mobile.

The main screen is organised top to bottom in the order the factory works:
production line, then work order (input) and output side by side, then the
audit log. Inputs sit on the left, outputs on the right. Content is
left-aligned throughout; nothing is centred except empty states.

Spacing follows a 4px unit. Related controls sit 8px apart; separate groups
24px; major sections 32px. Dense data (task rows, test lists) uses row
dividers, not individual cards.

## Elevation & Depth

The floor is flat. There are no drop shadows and no gradients. Depth comes
from surface contrast only:

1. **Floor**: Concrete background.
2. **Sheet**: white work surfaces with a 1px Steel divider (#D3D6D1) border.
3. **Machine panels**: Ink surfaces (sidebar, production line, code viewers)
   sit "above" the floor by contrast alone.

## Shapes

Shapes are mechanical and slightly softened, and the radius encodes the
object's role:

- Production line band and code panels: 3px (machine parts).
- Buttons, inputs and selects: 4px.
- Sheets (work surfaces): 6px.
- Status chips and station counters: full pill.

Never apply one radius to everything.

## Components

### Production line (signature component)

A full-width Ink band at the top of the main screen. Seven stations, left to
right, joined by thin connectors: Ideate, Novelty check, Variation guard,
Reference solver, Package, Docker trial, Harbor check. Each station shows its
name (`station-label`, Inverse-on-surface) and a count below in Safety yellow
(e.g. "6 ideas", "1 rejected", "5 solved"). The final station shows
"nop 0.0 / oracle 1.0". While a batch runs, a narrow yellow-and-ink hazard
stripe moves along the connectors; when idle, the stripe is static. With
reduced motion it never moves.

### Buttons

Primary: Safety yellow fill, Ink text, 4px radius, 40px tall, one per screen.
Secondary: white fill, 1px Steel outline, Ink text. Text buttons: Ink text,
underline on hover. Button labels are verbs in sentence case ("Run batch",
"Copy command", "Download tasks.jsonl").

### Task row with reward strip

Each generated task is one row on a Sheet: task title (title-sm), its
variation axis and click area in body-sm Steel, tries used, and on the right
a reward strip reading "Before 0.0 → After 1.0" with 0.0 in Fail red and 1.0
in Pass green. Unverified tasks show "Unverified" in Fail red with a reason.

### Inspection sheet

The detail view of one task. Top: the two rewards at `reward-xl` side by side
(before / after), then three verdict checks with icons (task is solvable,
feature test discriminates, regressions held), then counts (feature tests,
regression tests kept passing).

### Status chips

Pill shape, tinted container with darker same-family text: Verified (success
container), Unverified (error container), Rejected (warning container),
Sample data (secondary container).

### Input fields

White fill, 1px Steel outline, 4px radius, label always visible above in
body-sm Steel. Focus: 2px Ink outline. Machine values (paths, hashes) inside
fields use IBM Plex Mono.

### Code viewer

Ink surface, Inverse-on-surface text in IBM Plex Mono, 3px radius, file list
on the left as a quiet list with the active file marked by a white background
and a 3px Ink left rule.
