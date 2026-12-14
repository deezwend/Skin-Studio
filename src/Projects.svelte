<script lang="ts">
  import {
    Archive,
    FolderOpen,
    Copy,
    History,
    HardDrive,
    ExternalLink,
    X,
    Save,
    RefreshCw,
    Undo2,
    Trash2,
  } from "@lucide/svelte";
  import type { Meta } from "./skin.ts";
  import Logo from "./Logo.svelte";
  export let active: Meta | undefined;
  export let refresh: (id?: number) => Promise<void>;
  export let openReleases: () => void;
  let dialog: HTMLDialogElement;
  const tabs = ["Proje", "Geçmiş", "Arşiv", "Yedekler", "Hakkında"];
  let tab = 0,
    busy = false,
    message = "",
    failed = false,
    name = "",
    available = false;
  let selected: Meta | undefined;
  let info:
    | {
        data: string;
        version: string;
        archived: Meta[];
        backups: { name: string; size: number; time: number }[];
      }
    | undefined;
  let history:
    | {
        pos: number;
        revision: number;
        frames: { pos: number; image: string }[];
      }
    | undefined;
  const labels: Record<string, string> = {
    legacy: "Eski kurulum",
    daily: "Otomatik",
    manual: "Elle",
    delete: "Silme öncesi",
    restore: "Geri yükleme öncesi",
    upgrade: "Güncelleme öncesi",
  };
  async function api(cmd: string, fields: object = {}) {
    const r = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cmd, ...fields }),
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.error);
    return data;
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    busy = true;
    message = "";
    failed = false;
    try {
      await fn();
    } catch (e) {
      failed = true;
      message = e instanceof Error ? e.message : "İşlem tamamlanamadı.";
    } finally {
      busy = false;
    }
  }
  function show(i: number) {
    void run(async () => {
      tab = i;
      selected = active;
      name = active?.name ?? "";
      history = undefined;
      info = await api("library");
      if (i === 1 && selected)
        history = await api("timeline", { id: selected.id });
    });
  }
  function open() {
    dialog.showModal();
    show(active ? 0 : 2);
  }
  export function openAbout() {
    dialog.showModal();
    show(4);
  }
  function manage(item: Meta, action: string, position?: number) {
    if (
      action === "delete" &&
      !confirm(
        "“" +
          item.name +
          "” ve geçmişi silinsin mi? Önce otomatik yedek alınacak.",
      )
    )
      return;
    void run(async () => {
      const result = await api("manage", {
        action,
        id: item.id,
        revision: item.revision,
        ...(action === "rename" ? { name: name.trim() } : {}),
        position,
      });
      await refresh(
        action === "archive" || action === "delete" ? undefined : result.id,
      );
      if (action === "delete") {
        info = await api("library");
        message = "Proje yedeklenip silindi.";
      } else dialog.close();
    });
  }
  function restore(file: string) {
    if (
      !confirm(
        "Yedekteki tüm projeler yeni kopyalar olarak eklensin mi? Mevcut projeler korunacak.",
      )
    )
      return;
    void run(async () => {
      const result = await api("restore", { file });
      await refresh();
      info = await api("library");
      message = result.count + " proje geri yüklendi.";
    });
  }
  function updates() {
    void run(async () => {
      available = false;
      const res = await api("updates");
      available = res.available;
      message = available
        ? "Yeni sürüm mevcut · v" + res.latest
        : "Güncelsin. Son yayın v" + res.latest;
    });
  }
</script>

<button title="Proje yönetimi" aria-label="Proje yönetimi" on:click={open}
  ><FolderOpen size={17} /></button
>
<dialog bind:this={dialog} aria-label="Proje yönetimi">
  <div class="line title">
    <FolderOpen size={20} /><strong>Proje yönetimi</strong><button
      aria-label="Yönetimi kapat"
      on:click={() => dialog.close()}><X size={18} /></button
    >
  </div>
  <nav>
    {#each tabs as title, i}<button
        aria-pressed={tab === i}
        class:chosen={tab === i}
        disabled={busy}
        on:click={() => show(i)}>{title}</button
      >{/each}
  </nav>
  {#if tab === 0 && selected}
    <p>
      #{selected.id} · {selected.model === "slim" ? "Slim" : "Classic"} · Sürüm {selected.revision}
    </p>
    <form
      class="line"
      on:submit|preventDefault={() => selected && manage(selected, "rename")}
    >
      <input maxlength="60" aria-label="Proje adı" bind:value={name} />
      <button
        class="action primary"
        disabled={busy || !name.trim() || name.trim() === selected.name}
        ><Save size={14} />Adı kaydet</button
      >
    </form>
    <div class="line tools">
      <button
        class="action"
        disabled={busy}
        on:click={() => selected && manage(selected, "duplicate")}
        ><Copy size={15} />Çoğalt</button
      >
      <button class="action" disabled={busy} on:click={() => show(1)}
        ><History size={15} />Geçmişi gör</button
      >
      <button
        class="action"
        disabled={busy}
        on:click={() => selected && manage(selected, "archive")}
        ><Archive size={15} />Arşivle</button
      >
    </div>
    <p>
      Arşivlenen projeler MCP listesinden kaldırılır. İstediğin zaman geri
      alabilirsin.
    </p>
  {:else if tab === 1 && selected}
    <strong>{selected.name}</strong>
    <p>
      Bir adımı seçerek o görünümü katmanlarıyla yeni bir projeye kopyala. Son
      100 geri alma adımı saklanır.
    </p>
    {#if history}<div class="frames">
        {#each history.frames as frame}
          <button
            class:chosen={frame.pos === history.pos}
            disabled={busy}
            on:click={() =>
              selected &&
              history &&
              manage(
                { ...selected, revision: history.revision },
                "duplicate",
                frame.pos,
              )}
            title="Yeni proje olarak aç"
          >
            <img
              src={"data:image/png;base64," + frame.image}
              alt={"Adım " + frame.pos}
              width="72"
              height="96"
            />
            {frame.pos === history.pos ? "Şu an" : "Adım " + frame.pos}
          </button>
        {/each}
      </div>{/if}
  {:else if tab === 2}
    {#each info?.archived ?? [] as item}
      <div class="line row">
        <span>{item.name} · #{item.id}</span>
        <button
          class="action"
          disabled={busy}
          on:click={() => manage(item, "unarchive")}
          ><Undo2 size={14} />Geri al</button
        >
        <button
          class="danger"
          aria-label={item.name + " projesini sil"}
          disabled={busy}
          on:click={() => manage(item, "delete")}><Trash2 size={16} /></button
        >
      </div>
    {:else}<p>Arşivde proje yok.</p>{/each}
  {:else if tab === 3}
    <button
      class="action primary"
      disabled={busy}
      on:click={() =>
        run(async () => {
          await api("backup");
          info = await api("library");
          message = "Yedek doğrulandı.";
        })}><HardDrive size={15} />Şimdi yedekle</button
    >
    <p>
      Son 14 günlük otomatik yedek saklanır. Geri yükleme, projeleri ve
      geçmişlerini kopya olarak ekler.
    </p>
    {#each info?.backups ?? [] as backup}
      <div class="line row">
        <span title={backup.name}
          >{labels[backup.name.split("-")[0]]}<small
            >{new Date(backup.time).toLocaleString("tr-TR")} · {Math.ceil(
              backup.size / 1024,
            )} KB</small
          ></span
        >
        <button
          class="action"
          disabled={busy}
          on:click={() => restore(backup.name)}>Geri yükle</button
        >
      </div>
    {/each}
  {:else if tab === 4}
    <section aria-label="Skin Studio hakkında" class="about">
      <div class="line">
        <Logo size={44} />
        <h2>Skin Studio</h2>
        {#if info}<span class="version">v{info.version}</span>{/if}
      </div>
      <p>
        Classic ve Slim modelleri için 64×64 Minecraft skinleri tasarla.
        Katmanları düzenle, sonucu 3B önizlemede incele ve PNG olarak indir.
      </p>
    </section>
    <p>
      Projelerin bu bilgisayarda saklanır. MCP ile bağladığın ajanlar aynı
      projeler üzerinde çalışır. MineSkin’e yükleme isteğe bağlıdır.
    </p>
    {#if info}
      <div class="folder">
        <HardDrive size={16} />
        <div><strong>Ortak veri klasörü</strong><small>{info.data}</small></div>
      </div>
    {/if}
    <div class="line">
      <button class="action" disabled={busy} on:click={updates}
        ><RefreshCw size={14} />Güncellemeleri denetle</button
      >
      <button class="action" class:primary={available} on:click={openReleases}
        ><ExternalLink size={14} />GitHub’da son sürüm</button
      >
    </div>
  {:else}<p>
      Aktif proje yok. Arşivden bir proje seçebilir veya ajanla yeni bir proje
      oluşturabilirsin.
    </p>{/if}
  {#if busy || message}<p class:danger={failed} role="status">
      {busy ? "İşlem sürüyor…" : message}
    </p>{/if}
</dialog>

<style>
  dialog {
    width: min(560px, 94vw);
    max-height: 88dvh;
    white-space: normal;
    overflow-wrap: anywhere;
    scrollbar-width: thin;
  }
  .line,
  nav {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .title {
    font-size: 17px;
    margin-bottom: 16px;
  }
  .title :global(svg):first-child {
    color: var(--accent);
  }
  .title strong,
  .row span,
  input {
    flex: 1;
    min-width: 0;
  }
  nav {
    gap: 3px;
    margin-bottom: 20px;
    border-bottom: 1px solid var(--line);
    padding-bottom: 10px;
  }
  nav button {
    font-weight: 700;
    padding: 0 10px;
    color: var(--text-soft);
    width: auto;
  }
  nav button.chosen,
  .chosen {
    background: var(--tint);
    color: var(--accent);
  }
  p,
  small {
    font-size: 12px;
    line-height: 1.6;
    color: var(--text-soft);
    margin: 12px 0;
  }
  small {
    display: block;
    margin: 2px 0;
  }
  input {
    background: var(--surface-2);
    border: 1px solid var(--line-strong);
    padding: 8px 10px;
    border-radius: 8px;
  }
  .about {
    background: linear-gradient(120deg, var(--tint), var(--surface-2));
    padding: 18px;
    border-radius: 12px;
  }
  .about h2 {
    margin: 0 3px;
    color: var(--text);
    font-size: 22px;
    letter-spacing: -0.7px;
    text-transform: none;
  }
  .about p {
    margin-bottom: 0;
  }
  .version {
    background: var(--surface);
    color: var(--accent);
    padding: 4px 9px;
    font-size: 12px;
    font-weight: 700;
    border-radius: 12px;
  }
  .folder {
    display: grid;
    grid-template-columns: 16px 1fr;
    gap: 10px;
    font-size: 12px;
    margin: 18px 0;
    user-select: text;
  }
  .tools {
    margin: 18px 0;
  }
  .danger {
    color: var(--danger);
  }
  .row {
    border-top: 1px solid var(--line);
    padding: 10px 0;
  }
  .frames {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
    gap: 8px;
  }
  .frames button {
    width: auto;
    height: auto;
    flex-direction: column;
    border: 1px solid var(--line);
    padding: 8px 0;
    font-size: 12px;
  }
  .frames button.chosen {
    border-color: var(--accent);
  }
  img {
    image-rendering: pixelated;
  }
</style>
