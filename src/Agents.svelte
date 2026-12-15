<script lang="ts">
  import {
    Plug,
    Copy,
    RefreshCw,
    Trash2,
    Check,
    Terminal,
    X,
    LoaderCircle,
  } from "@lucide/svelte";
  import type { Agent, Action, status } from "./agents.ts";
  type Entry = ReturnType<typeof status>;
  let modal: HTMLDialogElement;
  let rows: Entry[] = [],
    json = "",
    selected: Agent = "codex",
    manual = "",
    note = "",
    failure = false,
    working = false;
  let data = "",
    version = "",
    script = "";
  let docs: Agent | undefined;
  const marks = {
    codex: ">_",
    claude: "✳",
    antigravity: "A",
    cursor: "C",
    pi: "π",
    kimi: "K",
    deepseek: "D",
    gemini: "G",
    opencode: "O",
  };
  const guide = {
    codex:
      "Codex uygulamasını açıp oturum aç. Ayarlardan MCP sunucularını kontrol et.",
    claude:
      "Claude Code'u kurup çalıştır. Sohbette /mcp ile sunucuları kontrol et.",
    antigravity:
      "Antigravity'yi aç. Customizations -> Installed -> MCP Servers bölümüne bak.",
    cursor: "Cursor'ı aç. Cursor Settings içinde MCP sunucularını kontrol et.",
    pi: "Pi'yi kurup terminalde çalıştır. /mcp ile sunucu durumunu kontrol et.",
    kimi: "Kimi Code'u açıp oturum aç. TUI içinde /mcp ile sunucuları kontrol et.",
    deepseek:
      "DeepSeek Harness'ı kur. dsh --profile web --dump-config çıktısında mcp-skin-studio kaydını kontrol et.",
    gemini: "Gemini CLI'ı kurup aç. /mcp ile sunucuları kontrol et.",
    opencode: "OpenCode'u aç. Ayarlardaki MCP bölümünden sunucuyu kontrol et.",
  };
  const urls = {
    codex: "https://developers.openai.com/codex/",
    claude: "https://code.claude.com/docs/en/overview",
    antigravity: "https://antigravity.google/",
    cursor: "https://cursor.com/downloads",
    pi: "https://pi.dev/docs",
    kimi: "https://www.kimi.com/code/docs/en/kimi-code-cli/",
    deepseek: "https://github.com/deepseek-ai/deepseek-harness",
    gemini: "https://github.com/google-gemini/gemini-cli",
    opencode: "https://opencode.ai/docs/mcp-servers/",
  };
  async function api(request: object) {
    const r = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    if (!r.ok) throw Error("Bağlantı yöneticisi yanıt vermedi.");
    return r.json();
  }
  function feedback(text: string, err = false) {
    note = text;
    failure = err;
    manual = "";
  }
  async function refresh() {
    const result = await api({ cmd: "agents" });
    rows = result.agents;
    json = result.json;
    data = result.data;
    version = result.version;
    script = result.script;
  }
  async function run(agent?: Agent, action: Action = "status") {
    if (working) return;
    working = true;
    feedback("");
    docs = undefined;
    try {
      if (agent) {
        selected = agent;
        const result = await api({ cmd: "agent", agent, action });
        feedback(
          rows.find((r) => r.agent === agent)?.label + " · " + result.message,
          !result.ok,
        );
      }
      await refresh();
    } catch {
      feedback(
        "Sunucuya erişilemiyor. Uygulamayı yeniden başlatıp tekrar dene.",
        true,
      );
    } finally {
      working = false;
    }
  }
  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      feedback(label + " kopyalandı.");
    } catch {
      feedback("Metni seçip Ctrl+C ile kopyala.");
      manual = text;
    }
  }
  export function open() {
    modal.showModal();
    void run();
  }
</script>

<button
  class="action launch"
  aria-label="Ajan bağlantıları"
  title="Ajan bağlantıları"
  on:click={open}><Plug size={15} /><span>Ajanlar</span></button
>
<dialog bind:this={modal} aria-labelledby="agents-title">
  <div class="headline">
    <div class="badge"><Plug size={21} /></div>
    <div>
      <h2 id="agents-title">Ajan bağlantıları</h2>
      <p>Kullanıcı hesabı · MCP yapılandırması</p>
    </div>
    <div class="spacer"></div>
    <button title="Yenile" disabled={working} on:click={() => run()}
      ><RefreshCw size={16} /></button
    >
    <button title="Bağlantı penceresini kapat" on:click={() => modal.close()}
      ><X size={18} /></button
    >
  </div>
  <p class="intro">
    Skin Studio v{version} · Kullanıcı kayıtları<br />
    <span title={script} style="overflow-wrap:anywhere"
      >Veri klasörü · {data}</span
    ><br />
    Test, yeni başlatılan MCP sürümünü ve araç sayısını gösterir. Açık oturumları
    güncellemeden sonra yenile.
  </p>
  <div class="clients">
    {#each rows as r}
      {@const configured = r.state === "configured"}
      {@const warn = r.state === "error" || r.state === "conflict"}
      <div class="item">
        <div class={"mark " + r.agent}>{marks[r.agent]}</div>
        <div class="title">
          <strong>{r.label}</strong>
          {#if configured}<small class="green"
              ><Check size={13} /> Kayıtlı</small
            >
          {:else if warn}<small class="warn"
              >{r.state === "conflict"
                ? "Ad çakışması"
                : "Ayar okunamadı"}</small
            >
          {:else if r.detected}<small>Algılandı</small>
          {:else}<button
              class="help-link"
              on:click={() => (docs = docs === r.agent ? undefined : r.agent)}
              >Algılanmadı · Rehber</button
            >{/if}
        </div>
        <div class="spacer"></div>
        {#if configured}
          <button
            class="action"
            disabled={working}
            aria-label={r.label + " bağlantısını test et"}
            on:click={() => run(r.agent, "test")}>Test et</button
          >
          <button
            class="trash"
            title={r.label + " bağlantısını kaldır"}
            disabled={working}
            on:click={() => run(r.agent, "remove")}><Trash2 size={15} /></button
          >
        {:else if warn}
          <button
            class="action"
            on:click={() =>
              feedback(
                r.message ||
                  "Başka bir skin-studio kaydı var. Var olan kayıt değiştirilmedi.",
                true,
              )}>Ayrıntı</button
          >
        {:else}
          <button
            class="action primary"
            disabled={working}
            aria-label={r.label + " bağla"}
            on:click={() => run(r.agent, "connect")}>Bağla</button
          >
        {/if}
      </div>
      {#if docs === r.agent}<div class="guide">
          {guide[r.agent]}<button
            on:click={() => copy(urls[r.agent], "Kurulum adresi")}
            ><Copy size={13} /> Kurulum adresini kopyala</button
          >
        </div>{/if}
    {/each}
  </div>
  <div class="feedback" class:warn={failure} role="status">
    {#if working}<LoaderCircle size={15} /> Kontrol ediliyor…{:else if note}{note}{:else}Bağladıktan
      sonra ajanı yeniden başlat.{/if}
  </div>
  <div class="delegate">
    <strong><Terminal size={15} /> Manuel kurulum talimatı</strong>
    <p>İstemciyi seçip talimatı sohbete yapıştır.</p>
    <div class="line">
      <select aria-label="Bağlanacak ajan" bind:value={selected}
        >{#each rows as row}<option value={row.agent}>{row.label}</option
          >{/each}</select
      >
      <button
        class="action copy-btn"
        disabled={!rows.length || working}
        on:click={() =>
          copy(
            rows.find((r) => r.agent === selected)!.prompt,
            "Bağlantı talimatı",
          )}><Copy size={14} />Talimatı kopyala</button
      >
    </div>
  </div>
  <button
    class="other"
    disabled={!json}
    on:click={() => copy(json, "MCP yapılandırması")}
    ><Copy size={14} /> Diğer MCP istemcileri için JSON kopyala</button
  >
  {#if manual}<textarea
      aria-label="Kopyalanacak metin"
      readonly
      value={manual}
      on:focus={(e) => e.currentTarget.select()}
    ></textarea>{/if}
</dialog>

<style>
  .launch {
    color: var(--accent);
    background: var(--tint);
    border-color: transparent;
  }
  .launch:hover {
    background: var(--tint-hover);
  }
  dialog {
    white-space: normal;
    width: min(500px, 94vw);
    max-height: 92dvh;
    padding: 22px;
    scrollbar-width: thin;
  }
  .headline,
  .item,
  .line,
  .feedback,
  small,
  .delegate strong {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .headline button,
  .trash {
    width: 30px;
    height: 30px;
    color: var(--muted);
  }
  .headline h2 {
    font-size: 17px;
    margin: 0 0 2px;
  }
  p,
  small,
  .help-link,
  .feedback {
    font-size: 12px;
    color: var(--muted);
    margin: 0;
    line-height: 1.5;
  }
  .badge,
  .mark {
    border-radius: 10px;
    width: 38px;
    height: 38px;
    display: grid;
    place-items: center;
    background: var(--tint);
    color: var(--accent);
  }
  .intro {
    margin: 14px 0;
    color: var(--text-soft);
  }
  .clients {
    border: 1px solid var(--line);
    border-radius: 12px;
    overflow: hidden;
  }
  .item {
    padding: 10px 12px;
  }
  .item + .item {
    border-top: 1px solid var(--line);
  }
  .mark {
    font: 800 15px monospace;
    width: 32px;
    height: 32px;
  }
  .codex {
    background: var(--mark-codex-bg);
    color: var(--mark-codex-fg);
  }
  .claude {
    background: var(--mark-claude-bg);
    color: var(--mark-claude-fg);
    font-size: 21px;
  }
  .cursor {
    background: var(--mark-cursor-bg);
    color: var(--mark-cursor-fg);
  }
  .title {
    display: grid;
    gap: 2px;
  }
  .help-link,
  .guide button {
    width: auto;
    height: auto;
    font-size: 11px;
    color: var(--accent);
    justify-content: flex-start;
  }
  small {
    gap: 3px;
    font-size: 11px;
  }
  .green {
    color: var(--ok);
  }
  .warn {
    color: var(--danger);
  }
  .trash:hover {
    background: var(--danger-bg);
    color: var(--danger);
  }
  .action {
    font-size: 12px;
    height: 32px;
  }
  .item .action {
    min-width: 74px;
  }
  .feedback {
    min-height: 42px;
    padding: 8px 1px;
  }
  .delegate {
    background: var(--surface-2);
    padding: 13px;
    border-radius: 12px;
  }
  .delegate strong {
    gap: 6px;
  }
  .delegate p {
    margin: 4px 0 10px;
  }
  .line select {
    flex: 1;
    height: 32px;
    min-width: 0;
  }
  .copy-btn {
    background: var(--surface);
    color: var(--accent);
  }
  .other {
    width: 100%;
    height: auto;
    margin-top: 12px;
    font-size: 12px;
    padding: 6px;
    color: var(--muted);
  }
  .guide {
    padding: 11px 12px;
    background: var(--surface-2);
    font-size: 12px;
  }
  .guide button {
    margin-top: 6px;
    color: var(--accent);
  }
  textarea {
    width: 100%;
    height: 80px;
    margin-top: 8px;
    background: var(--surface-2);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 8px;
    font-family: monospace;
    font-size: 11px;
    user-select: text;
  }
  @media (max-width: 1030px) {
    .launch span {
      display: none;
    }
  }
  @media (max-width: 480px) {
    dialog {
      padding: 15px;
    }
    .headline {
      gap: 5px;
    }
    .badge {
      display: none;
    }
    .item {
      padding: 9px 7px;
      gap: 7px;
    }
    .line {
      flex-wrap: wrap;
    }
    .line select {
      min-width: 118px;
    }
    .help-link {
      font-size: 10px;
    }
    .mark {
      width: 26px;
      height: 26px;
    }
    .action {
      padding: 0 9px;
    }
  }
</style>
