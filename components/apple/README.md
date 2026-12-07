# Legacy Apple-style reference kit

This directory is **not** part of the production UI stack.

- **Use instead:** `useTheme()` from `@/context/ThemeContext` (backed by `lib/theme.ts`), plus `components/layout`, `components/ui`, and `components/admin` where applicable.
- **Do not** add new imports of `@/components/apple/...` from application routes or shared feature components.
- **Purpose:** Keep older dark-theme token experiments and component APIs available for visual or API reference while the app uses the light, Canva-aligned kit.

Safe to delete this folder in a future cleanup if you no longer need the reference.
