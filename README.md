# Skin Studio

Yerel 64×64 Minecraft skin editörü ve MCP sunucusu. Windows'ta Node.js 24.12+ veya 26 kullan. Editör ve MCP aynı SQLite dosyasını kullanır. Proje için ayrıca bir model API anahtarı gerekmez.

## Başlatma

Windows'ta `Skin Studio.cmd` dosyasına çift tıkla. Açılan terminali kapatınca o terminalde çalışan sunucu kapanır. Sunucu zaten açıksa başlatıcı editörü yeniden açar.

Kaynak koddan kurulum ve derleme için proje dizininde çalıştır.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

[Editör](http://127.0.0.1:37164) yalnızca bu bilgisayarda dinler. İlk açılışta Mor Gece örneği yüklenir. Başlığın yanındaki menüden projeyi seç. + ile yeni bir proje oluştur. PNG içe aktarırken kol genişliğini seç. Slim 3, Classic 4 piksel kullanır. Kaynak PNG'nin üzerine yazılmaz.

- V döndürür, B boyar, E dış katmanı siler, G bitişik rengi doldurur, I renk alır.
- Sağ sürükleme ile döndür, Shift ve sağ sürükleme ile kaydır, tekerlek ile yakınlaştır. 2B haritada sağ sürükleme kaydırır.
- Sol paneldeki kilit her iki katmanı korur. Göz simgeleri yalnızca görünümü etkiler. 3B görünümde etkin katmana, 2B haritada doğrudan tıklanan yüzeye çizilir.
- Ctrl+Z geri alır, Ctrl+Y yineler. Tüm düzenlemeler diske yazılır. Geri aldıktan sonra yeni çizim yaparsan yineleme geçmişi silinir.
- Ana katmanda saydam piksel varsa dışa aktarmadan önce doldur. İkinci katmanda saydamlık kullanılabilir.
- Yerel arayüz açık projedeki dış değişiklikleri yaklaşık saniyede bir kontrol eder. Yeni açılan projelere kendiliğinden geçmez. Aynı anda yazma girişiminde eski sürümü kullanan düzenleme reddedilir.

## 0.4 · Canlı AI Vitrini ve Hızlı Ajan Motoru

- **Canlı 3D Vitrin Modu:** Uygulama artık varsayılan olarak sade bir 3D vitrin olarak açılır. Ajan MCP üzerinden değişiklik yaptığında arayüz SSE (`/api/events`) ile anında güncellenir ve bildirim gösterir. Manuel piksel düzenleme için üst bardaki **İnce ayar** düğmesiyle klasik editör çekmecesi açılabilir.
- **Önce / Sonra Kıyasla & Sürükle-Bırak:** Üst bardaki kıyasla düğmesiyle bir önceki sürümle anlık karşılaştırma yapabilir, pencereye herhangi bir 64×64 PNG sürükleyip bırakabilir veya **Yeni skin → Minecraft adı** sekmesinden Mojang üzerinden doğrudan skin çekebilirsin.
- **Masaüstü Mini / Üstte Tut Modu:** Masaüstü penceresinde **Üstte tut** ve **Mini mod** (420×560 kompakt vitrin) düğmeleriyle sohbet penceresinin yanında canlı önizleme tutabilirsin.
- **Güçlü MCP Pipeline (`compose_skin`):** Tek araç çağrısında 1–32 katman/parça/efekt/simetrik boyama adımını atomik uygulayıp tek 2×2 **contact sheet** önizlemesi döner. Grup hedefleri (`all`, `arms`, `legs`, `limbs`, `clothing`, `torso`), `autoShade` / `recolor` efektleri, `import_username`, mutlak yol destekli `import_skin`, opsiyonel `revision`, 20 hazır parça ve 3 hazır MCP Prompt (`restyle_skin`, `from_username`, `from_description`) eklendi.

## 0.3 · Ajan bağlantıları

Uygulamada **Ajanlar → Bağla** kullanıcı düzeyinde Codex, Claude Code, Antigravity veya Cursor ayarını ekler. Kurulum sihirbazında istemciler başlangıçta seçili değildir. **Test et** yerel MCP oturumu açıp araç listesini ve proje okumasını doğrular. İstemcinin kendisini ayrıca yeniden başlatmak ve gerekiyorsa erişimi onaylamak gerekir.

**Talimatı kopyala** düğmesi, seçilen ajan için kurulum ve veri klasörüne uygun bir PowerShell komutu verir. Stüdyo penceresi açılmadan da [ajan bağlantı rehberi](CONNECT.md) kullanılabilir. Geliştirme dizininde örnek komut `node src/connect.ts connect antigravity`. Aşağıdaki eski yerel yöntem sadece bu projeye bağlanmak isteyenler içindir.

## Projeye özel MCP bağlantısı

`node setup-mcp.mjs` bu klasöre özel bağlantı dosyalarını üretir. Mevcut dosyalar korunur. Başka bir klasöre taşırsan çıktıdaki mutlak yolları kontrol et.

| İstemci | Yerel dosya | Kontrol |
|---|---|---|
| Codex | `.codex/config.toml` | `codex mcp get skin-studio` |
| Claude Code | `.mcp.json` | `claude mcp get skin-studio` |
| Antigravity | `.agents/mcp_config.json` | Proje içindeki `/mcp` görünümü |

İstemciyi bu proje klasöründe yeni oturumla aç. İlk kullanımda istemci güven veya sunucu onayı isteyebilir. MCP süreci doğrudan `node src/mcp.ts` üzerinden stdio ile başlatılır. Web editörünün açık olması gerekmez.

### Ajan için kullanım

1. `list_projects` ile projeyi bul. Alternatif olarak `create_skin` ile `blank` veya `violet` şablonundan başla. `import_skin` sadece `studio-data/imports` içindeki PNG dosya adını kabul eder.
2. `inspect_skin` için `geometry: true` ver. `read_face` ile ham pikselleri incele. Sağ ve sol karaktere göredir. Her yüzeyde (0,0) sol üst köşedir. `base` ile `outer` ayrı yüzeylerdir.
3. `apply_operations` ile 1–256 işlemi tek sürüm olarak gönder. `pattern` satırlarında nokta mevcut pikseli korur. Ayrıca `pixels`, `fill`, `flood`, `mirror`, `replace` desteklenir. Renkler #RRGGBB veya #RRGGBBAA. Silme için #00000000 kullan.
4. `set_locks` tüm kilit listesini değiştirir. Kilitli bölgeleri kullanıcı istemeden açma. `history` ile undo veya redo uygula. Sürüm çakışmasında projeyi yeniden incele.
5. `render_skin` ile ön, arka, yan ve çapraz görünüşleri kontrol et. `focus` tek parçayı gösterir. `inspect_skin` ile ana katmanı doğrula, `export_skin` ile PNG kaydet.

Örnek tek işlem paketi, gövdenin arkasına beş piksellik bir işaret ekler. Gerçek id ve revision değerlerini okuyarak kullan.

```json
{
  "id": 1, "revision": 1,
  "operations": [{
    "op": "pattern", "part": "body", "face": "back", "layer": "outer",
    "x": 2, "y": 3, "rows": [".A.", "ABA", ".A."],
    "palette": {"A": "#B99CFF", "B": "#FFFFFF"}
  }]
}
```

### Komut satırı

Yerleşik MCP bağlantısı olmayan oturumlarda aynı sunucuya yerel istemci ile erişilebilir.

```powershell
node cli.mjs tools
node cli.mjs list_projects
'{"id":1,"geometry":true}' | node cli.mjs inspect_skin -
'{"id":1,"views":["front","back","threeQuarter"]}' | node cli.mjs render_skin -
```

Veriler `studio-data/studio.sqlite` dosyasında, CLI önizlemeleri `previews` ve MCP çıktıları `exports` altındadır. Yedek almak için tüm stüdyo işlemlerini kapatıp studio-data klasörünün tamamını kopyala. Alternatif klasör için tüm süreçlerde aynı mutlak `SKIN_STUDIO_DATA` yolunu tanımla.

### Test

`npm.cmd run check`, `npm.cmd test`, `npm.cmd run build` ve ardından `npm.cmd run test:ui` çalıştır. Arayüz testi Edge kullanır ve ayrı bir test veritabanı açar.

### 0.2 · Tasarım katmanları ve masaüstü

Minecraft katmanı model üzerindeki derinliği belirler. Tasarım katmanı ise çizimin hangi düzenlenebilir sayfaya gideceğini belirler. Eski kayıtlar Orijinal olarak açılır. En fazla 24 katman kullanılabilir. Her adım otomatik kaydedilir. Parçalar sekmesinde renk seçip katman olarak ekle. Giysiler altındaki kabartma ayrıntılarını örter. Ceketi gizlediğinde altındaki çizimler yeniden görünür.

Efekt sekmesinde şiddet ve alanı seç, model üzerinde inceleyip Uygula düğmesine bas. Efekt etkin tasarım katmanının dolu piksellerini değiştirir. Kaydetmeden önce sekmeden ayrılırsan önizleme iptal edilir. Kilitli bir vücut parçasına dokunan işlemler reddedilir.

[Ajana yönelik tasarım rehberi](DESIGN.md) koordinat, parça, efekt ve MCP örneklerini içerir.

Windows x64 masaüstü paketini üretmek için Rust MSVC, Windows SDK, Inno Setup 6 ve Node.js ile `npm.cmd run desktop` çalıştır. Uygulama Windows WebView2 Runtime kullanır. Kurulum dosyası `release/Skin-Studio-0.3.0-Setup.exe` altında üretilir. Kurulu kopya kendi studio-data klasörünü kullanır. Proje klasöründeki `Skin Studio Desktop.cmd` ise yerel sürüm verilerini ve önceki projeleri açar. Her iki durumda da iki farklı stüdyo sürümünden aynı veritabanına eşzamanlı yazma.

### Sınırlar

Özel ortografik yazılım çizicisi oyun içi ışığı ve yarı saydam yüzeyleri yaklaşık gösterir. 64×32 dönüştürme ve HD skin desteği yoktur.
