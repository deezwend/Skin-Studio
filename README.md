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

[Web arayüzü](http://127.0.0.1:37164) yalnızca bu bilgisayarda dinler. Masaüstü sürümü kendi boş portunu seçer. Pencereyi kapattığında sunucusu da kapanır. Ajanların başlattığı stdio MCP işlemleri bağımsız çalışır.

## Projeler ve yükseltme

EXE, kaynak kod ve tüm kullanıcı bağlantıları varsayılan olarak `%USERPROFILE%\AppData\Local\Skin Studio\studio-data` klasörünü kullanır. Özel test profili için `SKIN_STUDIO_DATA` değişkenine ayrı bir mutlak yol ver. Bu durumda otomatik eski veri aktarımı devre dışı kalır.

Güncellemeden önce çalışmanı kaydet ve Skin Studio penceresini kapat. Mevcut sürümü kaldırmadan yeni kurucuyu aynı klasörde çalıştır. 0.6.1 ve üzerindeki kurucular, SHA-256 değeri aynıysa açık MCP oturumlarının kullandığı `node.exe` dosyasını korur. Dosya değişmişse ve kullanımda ise ilgili ajanları kapatıp yeniden dene. Yeni MCP araçlarını kullanmak için güncellemeden sonra ajan bağlantısını yeniden başlat. Kurulum günlüğü `%TEMP%` klasöründe `Setup Log` adıyla bulunur.

Kurulu uygulama ilk çalıştırıldığında önceki kurulumun `studio-data` klasörünü yedekleyip içe aktarır. Kaynak sürüm ayrıca proje dizini ve `release/app` içindeki eski verileri ilk çalıştırmada bir defa taşır. Her kaynak için tüm projeler yeni kimliklerle eklenir. Aynı adlı kayıtlar, tasarım katmanları, geçmiş, kilitler ve orijinal dosyalar korunur. İçe ve dışa aktarılan dosyalar çakışırsa kopyaya yeni ad verilir. Aktarımdan sonra ajanları yeniden başlat ve proje kimliklerini `list_projects` ile yenile.

Başlıktaki klasör simgesi **Proje yönetimi** ekranını açar.

- Projeyi yeniden adlandır, çoğalt veya arşivle. Silme işlemi yalnızca arşivde, onay ve yedekleme sonrasında yapılır.
- **Geçmiş** bölümünde bir önizleme seçerek o adımı yeni projeye kopyala. Yeni düzenlemelerde son 100 geri alma adımı saklanır.
- **Yedekler** bölümünden SQLite anlık görüntüsü al. Geri yüklemede yedekteki tüm projeler geçmişleriyle ayrı kopyalar olarak eklenir. Otomatik yedekler uygulama veya MCP çalışırken günlük alınır ve son 14 tanesi tutulur. Elle alınan, silme, aktarma ve yükseltme yedekleri ayrıca saklanır. Cihaz dışında da bir kopya bulundurmak için `backups`, `imports` ve `exports` klasörlerini kopyala.
- **Uygulama** sekmesinde GitHub sürümlerini isteğe bağlı denetle. Uygun sürümü indirip aynı dizine kur. Yükleyici kayıtlara dokunmaz. Seçtiğin ajan bağlantılarını kurar.
- Modeli sürükleyerek döndür, Shift ile kaydır, tekerlek ile yakınlaştır. MCP çizimleri ve katman değişiklikleri canlı izlenir. **MineSkin** ile yükleme isteğe bağlıdır. Varsayılan görünürlük **Liste dışı**. İstersen **Herkese açık** seçeneğini kullanabilirsin.

## Ajan bağlantıları

Uygulamada **Ajanlar → Bağla** kullanıcı düzeyinde Codex, Claude Code, Antigravity veya Cursor ayarını ekler. Masaüstü kurucusu ajan ayarlarına dokunmaz. İlk açılışta kayıtlı bağlantın yoksa istediğin ajanları bağlayabilir veya **Şimdilik atla** ile devam edebilirsin. Bu seçim ekranı aynı veri klasörü için tekrar açılmaz. Logolar [Lobe Icons](https://github.com/lobehub/lobe-icons) paketinden gelir. **Test et** yerel MCP oturumu açıp araç listesini ve proje okumasını doğrular. İstemcinin kendisini ayrıca yeniden başlatmak ve gerekiyorsa erişimi onaylamak gerekir.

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

1. `list_projects` ile projeyi bul. Alternatif olarak `create_skin` ile `blank` veya `violet` şablonundan başla. `import_skin` için `imports` içindeki dosya adını veya mutlak PNG yolunu ver.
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

### Masaüstü paketi

[Ajana yönelik tasarım rehberi](DESIGN.md) koordinat, parça, efekt ve MCP örneklerini içerir.

Windows x64 masaüstü paketini üretmek için Rust MSVC, Windows SDK, Inno Setup 6 ve Node.js ile `npm.cmd run desktop` çalıştır. Uygulama Windows WebView2 Runtime kullanır. Sürüm kaynağı `package.json` içindeki version alanıdır. `npm.cmd run version:sync` yerel sürüm bilgilerini eşitler. Kurulum dosyası `release/Skin-Studio-<sürüm>-Setup.exe` altında üretilir. `npm.cmd run test:desktop` geçici kurulumda WebView2, yeniden kurulum, MCP, örnek kimlik bilgisi ve çökme kurtarma kontrollerini çalıştırır. Windows'ta PowerShell 7 gerekir.

### Sınırlar

Özel ortografik yazılım çizicisi oyun içi ışığı ve yarı saydam yüzeyleri yaklaşık gösterir. 64×32 dönüştürme ve HD skin desteği yoktur.
