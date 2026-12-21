<script lang="ts">
  import { tick, type Snippet } from 'svelte'

  let {
    label,
    text = label,
    children,
  }: { label: string; text?: string; children: Snippet<[(action: () => void) => void]> } = $props()

  let open = $state(false)
  let button = $state<HTMLElement>()
  let content = $state<HTMLElement>()
  let menu = $state<HTMLElement>()

  function items(): HTMLElement[] {
    return [...content!.querySelectorAll<HTMLElement>('.menu-item')].map((item) => item.querySelector('input') ?? item)
  }

  async function openByKey(e: KeyboardEvent) {
    if (!['Enter', ' ', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    open = true
    await tick()
    items()[0]?.focus()
  }

  function move(e: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step || !content!.contains(document.activeElement)) return
    e.preventDefault()
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLElement)
    all[(at + step + all.length) % all.length].focus()
  }

  function choose(action: () => void) {
    open = false
    action()
  }
</script>

<svelte:window
  onpointerdown={(e) => {
    if (open && !menu!.contains(e.target as Node)) open = false
  }}
  onkeydown={(e) => {
    if (open && e.key === 'Escape') {
      open = false
      button!.focus()
    }
  }}
/>

<details
  class="menu"
  bind:this={menu}
  bind:open
  onkeydown={move}
  onfocusout={(e) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) open = false
  }}
>
  <summary
    class="btn btn-secondary"
    aria-label={text === label ? undefined : label}
    bind:this={button}
    onkeydown={openByKey}>{text}</summary
  >
  <div class="menu-content" bind:this={content} role="group" aria-label={label}>
    {@render children(choose)}
  </div>
</details>
