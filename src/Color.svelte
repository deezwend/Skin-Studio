<script lang="ts">
  import { Pipette, Check } from "@lucide/svelte";
  import { rgba, hex } from "./skin.ts";
  export let color: string;
  export let pick: () => void;
  export let palette: string[];
  let hue = 260,
    sat = 0.7,
    value = 0.96;
  let last = "";
  const colors = [
    "#ffffff",
    "#d4d2e0",
    "#888296",
    "#504966",
    "#27243e",
    "#151327",
    "#fbd3ae",
    "#f0a17c",
    "#c17258",
    "#974448",
    "#774643",
    "#533441",
    "#f06286",
    "#ff8853",
    "#f9c34e",
    "#8fd879",
    "#37c9bc",
    "#40baf9",
    "#5970ed",
    "#8058f4",
    "#bd84fa",
    "#ee8cdb",
    "#ed4b54",
    "#a92361",
  ];
  function set(c: string) {
    const [r, g, b] = rgba(c).map((n) => n / 255),
      max = Math.max(r, g, b),
      d = max - Math.min(r, g, b);
    if (d)
      hue =
        ((max === r
          ? (g - b) / d
          : max === g
            ? (b - r) / d + 2
            : (r - g) / d + 4) *
          60 +
          360) %
        360;
    sat = max ? d / max : 0;
    value = max;
    last = c;
  }
  $: if (color !== last) set(color);
  function update() {
    const data = new Uint8ClampedArray(
      [5, 3, 1].map((n) => {
        const k = (n + hue / 60) % 6;
        return 255 * value * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1)));
      }),
    );
    last = color = hex(new Uint8ClampedArray([...data, 255]), 0);
  }
  function drag(e: PointerEvent) {
    const t = e.currentTarget as HTMLElement;
    if (e.type === "pointerdown") t.setPointerCapture(e.pointerId);
    if (!t.hasPointerCapture(e.pointerId)) return;
    const r = t.getBoundingClientRect();
    sat = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    value = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    update();
  }
  let skin = true;
</script>

<h2>
  Renk seçici <button title="Damlalık (I)" on:click={pick}
    ><Pipette size={17} /></button
  >
</h2>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="spectrum"
  style:background-color={"hsl(" + hue + " 100% 50%)"}
  on:pointerdown={drag}
  on:pointermove={drag}
>
  <i style:left={sat * 100 + "%"} style:top={(1 - value) * 100 + "%"}></i>
</div>
<input
  class="hue"
  type="range"
  aria-label="Renk tonu"
  min="0"
  max="360"
  bind:value={hue}
  on:input={(e) => {
    hue = +e.currentTarget.value;
    update();
  }}
/>
<div class="hex">
  <span style:background={color}></span><input
    aria-label="Renk kodu"
    maxlength="9"
    value={color.toUpperCase()}
    on:change={(e) => {
      let s = e.currentTarget.value.trim();
      if (!s.startsWith("#")) s = "#" + s;
      if (/^#[\da-f]{6}$/i.test(s)) color = s.toLowerCase();
      e.currentTarget.value = color.toUpperCase();
    }}
  /><small>HEX</small>
</div>
<hr />
<h2>
  Palet <select
    aria-label="Palet"
    on:change={(e) => (skin = e.currentTarget.value === "Skin")}
    ><option>Skin</option><option>Temel</option></select
  >
</h2>
<div class="palette">
  {#each (skin ? palette : colors).slice(0, 30) as c}
    <button
      class:chosen={c === color}
      title={c}
      style:background={c}
      on:click={() => (color = c)}
      >{#if c === color}<Check size={14} strokeWidth={3} />{/if}</button
    >
  {/each}
</div>

<style>
  .spectrum {
    height: clamp(106px, 19vh, 202px);
    background-image:
      linear-gradient(transparent, #000),
      linear-gradient(90deg, white, transparent);
    border-radius: 10px;
    position: relative;
    cursor: crosshair;
    touch-action: none;
    box-shadow: inset 0 0 0 1px #0001;
  }
  i,
  .hue::-webkit-slider-thumb {
    position: absolute;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    box-shadow: 0 1px 4px #14122480;
    border: 2px solid white;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }
  .hue {
    width: 100%;
    appearance: none;
    background: linear-gradient(
      to right,
      #ff2222,
      #ff0,
      #0f0,
      cyan,
      blue,
      magenta,
      #ff2222
    );
    border-radius: 20px;
    height: 11px;
    margin: 20px 0;
    display: block;
    cursor: pointer;
  }
  .hue::-webkit-slider-thumb {
    appearance: none;
    position: static;
    transform: none;
    background: transparent;
    width: 17px;
    height: 17px;
    border-width: 3px;
  }
  .hex {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px;
    border: 1px solid var(--line);
    border-radius: 9px;
  }
  .hex span {
    width: 27px;
    height: 27px;
    border-radius: 5px;
    box-shadow: inset 0 0 0 1px #0001;
  }
  .hex input {
    font: 600 13px monospace;
    width: 86px;
    flex: 1;
    color: inherit;
    border: none;
    min-width: 0;
  }
  .hex small {
    margin-right: 5px;
    font-size: 10px;
    color: #858398;
  }
  .palette {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 8px;
  }
  .palette button {
    aspect-ratio: 1;
    border-radius: 7px;
    box-shadow: inset 0 0 0 1px #0001;
    color: white;
    filter: drop-shadow(0 1px 1px #18152b0a);
  }
  .palette button:hover {
    transform: scale(1.09);
  }
  .palette button.chosen {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .palette :global(svg) {
    filter: drop-shadow(0 1px 2px #302458aa);
  }
</style>
