# MCP Skin Editor ve Beyin

Oturum başında Beyin'in sunduğu bağlamı proje dosyalarıyla doğrula. Gerekirse `py.exe -3.13 -B E:/Beyin/beyin.py context` ile MCP Skin Editor kayıtlarını ara.

Kullanıcı hafıza kullanımını kapatmışsa veya [kaydetme] ya da [nosave] yazmışsa kayıt oluşturma. Salt okunur incelemeleri ve soru-cevap turlarını kaydetme.

Kalıcı teknik kararları ve tamamlanan geliştirmeleri Beyin CLI ile `note-create` kullanarak `knowledge/concepts/mcp-skin-editor-...` altında özetle. Doğrulama sonuçlarını ve açık işleri belirt. Ardından `receipt` ile SessionStart çıktısındaki oturum kimliğini `--session`, not yolunu `--ref` olarak kullan. Gizli bilgileri kaydetme.

## Git

Her değişiklikten sonra `main` dalına commit atılmalıdır.
