<script lang="ts">
  import Icon from './Icon.svelte'

  let {
    name,
    label,
    disabled = false,
    onclick,
  }: { name: 'up' | 'down' | 'trash'; label: string; disabled?: boolean; onclick: () => void } = $props()
</script>

<button class="btn-icon" aria-label={label} title={label} {disabled} {onclick}><Icon {name} /></button>
