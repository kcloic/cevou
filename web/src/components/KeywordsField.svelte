<script lang="ts">
  import { splitKeywords } from '../lib/fields'

  let {
    label,
    value,
    example,
    onchange,
  }: { label: string; value: string[] | undefined; example?: string; onchange: (value: string[]) => void } = $props()

  let text = $state('')

  $effect(() => {
    const outside = value ?? []
    if (splitKeywords(text).join('\u0000') !== outside.join('\u0000')) text = outside.join(', ')
  })
</script>

<label>
  {label}
  <input
    placeholder={example && `Ex. : ${example}`}
    value={text}
    oninput={(e) => {
      text = e.currentTarget.value
      onchange(splitKeywords(text))
    }}
    spellcheck="false"
  />
</label>
