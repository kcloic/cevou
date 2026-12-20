<script lang="ts">
  import { splitKeywords } from './lib/fields'

  let { label, value, onchange }: { label: string; value: string[] | undefined; onchange: (value: string[]) => void } =
    $props()

  let text = $state('')

  $effect(() => {
    const outside = value ?? []
    if (splitKeywords(text).join('\u0000') !== outside.join('\u0000')) text = outside.join(', ')
  })
</script>

<label>
  {label}
  <input bind:value={text} oninput={() => onchange(splitKeywords(text))} spellcheck="false" />
</label>
