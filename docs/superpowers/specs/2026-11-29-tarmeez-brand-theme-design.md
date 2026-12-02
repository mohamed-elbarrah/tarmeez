# Tarmeez brand theme

Use the supplied brand board as the color reference. Approximate its royal blue and deep navy in the global shadcn stylesheet. Use semantic light and dark tokens for primary actions, focus indicators, surfaces, text, and the sidebar. Keep the auth feature panel navy in both modes with dedicated surface, foreground, and accent roles. Replace the landing gradient's teal stop with the theme primary.

Keep the existing wordmark, page structure, theme activation, and data color semantics. The colors live in `apps/web/src/app/globals.css`; Tailwind utilities consume its tokens. Do not modify generated shadcn components.

Verify readable token pairs in both modes, visible keyboard focus on changed surfaces, and a successful frontend lint, typecheck, and production build when supported by the environment.
