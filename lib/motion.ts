// Read once at scene mount (not per frame): does the user ask for reduced
// motion? The 3D stages use this to hold their idle animations — LED pulse,
// balance wobble — at a steady state instead of looping. Guarded for SSR even
// though every caller is a client-only scene.
export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}
