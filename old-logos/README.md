# Old logos (rollback)

Moved here on 2026-11-22 when the KL monogram replaced them.

- `icon.svg` was `app/icon.svg`, the stick-figure favicon.
- `opengraph-image.png` was `app/opengraph-image.png`, the three-words share card made by `npm run og`.

To roll back: move both files back into `app/`, then delete `public/favicon.*`,
`public/apple-touch-icon.png`, `public/icon-*.png`, `public/logo/` and `app/manifest.ts`,
and revert the `icons` block in `app/layout.tsx`.
