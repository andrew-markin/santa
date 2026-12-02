export default defineAppConfig({
  ui: {
    // Controls are a size up by default: `lg` has the same text as `md`, only more padding,
    // so buttons are 36px tall instead of 32px. Fields follow, so they line up with the buttons
    // next to them.
    button: { defaultVariants: { size: 'lg' } },
    input: { defaultVariants: { size: 'lg' } },
    textarea: { defaultVariants: { size: 'lg' } },
    modal: { slots: { title: 'text-xl font-medium' } }
  }
})
