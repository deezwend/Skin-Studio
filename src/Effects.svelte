<script lang="ts">
  import { styles, type Effect } from "./design.ts";
  export let style: Effect["style"];
  export let strength: number;
  export let single: boolean;
  export let light: "left" | "right";
  export let color: string;
  export let seed: number;
  export let caption: string;
  export let target: string;
  export let blocked: boolean;
  export let save: () => void;
  export let close: () => void;
</script>

<h2>Efekt önizlemesi</h2>
<div class="scope">{caption}<br />{target}</div>
<div class="choices">
  {#each Object.entries(styles) as [k, v]}
    <button
      class:on={style === k}
      on:click={() => (style = k as Effect["style"])}>{v}</button
    >
  {/each}
</div>
<label
  >Alan<select bind:value={single}
    ><option value={false}>Tüm parça</option><option value={true}
      >Seçili yüz</option
    ></select
  ></label
>
<label for="strength">Şiddet <span>{strength}%</span></label>
<input
  id="strength"
  type="range"
  aria-label="Şiddet"
  min="1"
  max="100"
  bind:value={strength}
/>
{#if style === "tint"}<label
    >Hedef renk<input type="color" bind:value={color} /></label
  >
{:else if ["fabric", "leather", "hair", "denim"].includes(style)}
  <label
    >Doku deseni<input
      type="number"
      min="0"
      max="65535"
      bind:value={seed}
    /></label
  >
{:else if ["shade", "metal"].includes(style)}<label
    >Işık yönü<select bind:value={light}
      ><option value="left">Sol üst</option><option value="right"
        >Sağ üst</option
      ></select
    ></label
  >{/if}
{#if blocked}<p>
    Seçili alanda değişecek piksel yok. Katmanı, parçayı ve yüzeyi kontrol et.
  </p>{/if}
<div class="actions">
  <button on:click={close}>Vazgeç</button><button
    class="primary action"
    disabled={blocked}
    on:click={save}>Uygula</button
  >
</div>

<style>
  .scope {
    background: var(--tint);
    color: #5330bc;
    padding: 10px;
    border-radius: 8px;
    overflow-wrap: anywhere;
    font-size: 12px;
  }
  .choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px;
    margin: 14px 0;
  }
  .choices button {
    font-size: 11px;
    border: 1px solid var(--line);
    padding: 7px 2px;
    line-height: 1.4;
  }
  .choices .on {
    border-color: var(--accent);
  }
  label,
  .actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin: 15px 0 5px;
    font-size: 12px;
  }
  input {
    max-width: 100%;
    accent-color: var(--accent);
  }
  input[type="range"] {
    width: 100%;
  }
  input[type="number"] {
    width: 64px;
  }
  p {
    color: var(--muted);
    font-size: 12px;
  }
</style>
