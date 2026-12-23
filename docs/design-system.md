# Design System

The design system ports the Schoolers web identity (navy `#104863` / teal
`#8be0e9` palette, Inter typography, card/surface system) into React Native
tokens and shared `Schoolers*` components so every native module looks
consistent without duplicating styles.

## Tokens

`src/design-system/tokens/` (ported from the web `src/styles/tokens.css`):

| Token group | File | Contents |
|---|---|---|
| Colors | `colors.ts` | Brand (`primary`, `primaryLight`, `primaryDark`, `secondary`, `accent`, `journeyAccent`), status palettes, neutrals, surfaces/text, borders, inputs/focus, overlays, on-dark ghost controls |
| Spacing & layout | `spacing.ts` | `spacing` (`space1`…`space12`), `radii` (`sm`…`full`), `controls` (`compact` 36, `default` 44, `large` 48, `hitSlop` 8), `layout` (screen padding, header 60, bottom nav 62, drawer 296), `shadows` (`sm`, `md`, `lg` with Android `elevation`) |
| Typography | `typography.ts` | Inter family intent, sizes (`pageTitle` 26 … `xxl` 28), weights (`regular`…`extrabold`), line heights, letter spacing |

## Theme

- `src/design-system/theme/ThemeProvider.tsx` exposes `theme`
  (`{colors, spacing, radii, controls, layout, shadows, typography}`),
  `ThemeProvider` and `useTheme()`.
- `App.tsx` wraps the tree in `ThemeProvider`; components also fall back to
  the default theme context, so unit tests can render components directly.
- Screens and components pull every color/size from `useTheme()` instead of
  hard-coded hex values. Dynamic theme-driven inline styles are the norm;
  `react-native/no-inline-styles` is disabled in `.eslintrc.js` for this
  reason.

## Components

All components live in `src/design-system/components/` and are re-exported
from `src/design-system` (`SchoolersButton`, types and helpers included).

| Component | Purpose / notes |
|---|---|
| `SchoolersButton` | Pressable button with `primary`, `secondary`, `outline`, `ghost`, `onDark`, `danger`, `subtle` variants; `compact`/`default`/`large` sizes; `disabled`, `loading` (spinner + busy state), `fullWidth`, left/right icons |
| `SchoolersInput` | Label, required marker, left icon, right accessory (e.g. password toggle), focus border, hint vs. error text; forwards a ref to the `TextInput` |
| `SchoolersDropdown` | Single-select modal option sheet with selected state, placeholder, error/hint, empty-options disable |
| `SchoolersCard` | Surface card with optional title/subtitle/header action; pressable when `onPress` is given |
| `SchoolersBadge` | Pill label with `neutral`, `primary`, `success`, `warning`, `danger`, `info` tones, optional icon, `sm`/`md` |
| `SchoolersAvatar` | Circular image avatar with initials fallback (`getInitials`); falls back when the image fails |
| `SchoolersDatePicker` | Pure-JS modal calendar (no extra native module) with `minDate`/`maxDate`, month navigation, Today/Clear; helpers `formatDateValue` / `parseDateValue` for `YYYY-MM-DD` |
| `SchoolersBottomSheet` | Bottom-anchored modal sheet with handle, title/subtitle, scrollable body, footer, backdrop/close dismissal, safe-area inset |
| `SchoolersConfirmationDialog` | Centered confirmation modal with optional danger tone/icon and loading state |
| `SchoolersLoader` | Activity indicator with optional label, `fullScreen` mode; accessible `progressbar` role |
| `SchoolersEmptyState` | Empty-list placeholder with icon, title, description and optional action |
| `SchoolersErrorState` | Error placeholder with default title "Something went wrong", message and retry action |
| `SchoolersSearchBar` | Search input with icon, search return key and clear button |
| `SchoolersFilterSheet` | Multi-section filter sheet with single/multi-select chips, local draft until Apply, and Reset |
| `SchoolersPagination` | Hidden for a single page; Previous/Next controls and "Page X of Y" |
| `SchoolersAppHeader` | Dark navy header with optional menu trigger (`Open navigation menu`), title/subtitle, trailing action and top safe area |
| `SchoolersNavigationDrawer` | Slide-in dark drawer with school branding/logo, display name, role badge, scrollable items (active/badge states) and sign-out footer |
| `SchoolersBottomNavigation` | Bottom tab bar with icons, labels, active state and optional badges |

## Usage

```tsx
import {
  SchoolersButton,
  SchoolersCard,
  SchoolersInput,
  useTheme,
} from '@/design-system';

function Example() {
  const {colors, spacing} = useTheme();
  return (
    <SchoolersCard title="Example" style={{margin: spacing.space4}}>
      <SchoolersInput label="Name" placeholder="Enter a name" />
      <SchoolersButton
        label="Save"
        fullWidth
        style={{marginTop: spacing.space3, backgroundColor: colors.primary}}
      />
    </SchoolersCard>
  );
}
```

## Conventions

- Prefix exported components with `Schoolers`; keep reusable primitives here
  and feature-specific pieces inside `src/features/<module>/components/`.
- Provide `accessibilityRole`/`accessibilityLabel`/`accessibilityState` and a
  `testID` where useful; screens and tests rely on these.
- Modal sheets/dialogs use `accessibilityViewIsModal`; React Native Testing
  Library treats their sibling backdrops as hidden from accessibility queries
  (pass `{includeHiddenElements: true}` when targeting a backdrop in tests).
- Tokens are ported values, not a live import from the web repo. If the web
  token file changes, update `src/design-system/tokens/` and note it in the
  relevant module PR.
- Component tests live in `tests/design-system/components.test.tsx` (46 tests
  covering all 18 components).
