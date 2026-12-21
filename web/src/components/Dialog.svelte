<script lang="ts">
  import { onMount, type Snippet } from 'svelte'

  type Action = { label: string; run: () => void }

  let {
    label,
    safe,
    risky,
    danger = false,
    form = false,
    children,
  }: { label: string; safe: Action; risky: Action; danger?: boolean; form?: boolean; children: Snippet } = $props()

  let dialog: HTMLDialogElement
  let safeButton: HTMLButtonElement

  onMount(() => {
    dialog.showModal()
    ;((form && dialog.querySelector<HTMLElement>('input, select')) || safeButton).focus()
    return () => dialog.close()
  })
</script>

<dialog
  bind:this={dialog}
  role={form ? 'dialog' : 'alertdialog'}
  aria-label={label}
  class="dialog"
  oncancel={(e) => {
    e.preventDefault()
    safe.run()
  }}
>
  <form
    class="dialog-form"
    onsubmit={(e) => {
      e.preventDefault()
      risky.run()
    }}
  >
    <h2 class="dialog-title">{label}</h2>
    {@render children()}
    <div class="dialog-actions">
      <button type="button" class="btn btn-secondary" bind:this={safeButton} onclick={safe.run}>{safe.label}</button>
      <button type="submit" class="btn {danger ? 'btn-danger' : form ? 'btn-primary' : 'btn-outline'}">{risky.label}</button>
    </div>
  </form>
</dialog>
