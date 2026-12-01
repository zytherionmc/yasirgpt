import type {
  ChatModel,
  ImageRatio,
  ImageStyle,
  PersonaId,
  QuickTemplate,
  QuickTemplateCategory,
  ToolCategory,
  WritingTool,
} from '../types.ts';

export const MODELS: Array<{ id: ChatModel; label: string; note: string }> = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Ücretsiz)', note: 'Ücretsiz · Canlı web ve çok modlu (yoğunlukta otomatik geçişli)' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite (Ücretsiz Hızlı)', note: 'Ücretsiz · Düşük gecikmeli yedek model' },
  { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini (OpenAI)', note: 'OpenAI API kredisi gerektirir' },
  { id: 'gpt-4.1', label: 'GPT-4.1 (OpenAI)', note: 'OpenAI API kredisi gerektirir' },
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini (OpenAI)', note: 'OpenAI API kredisi gerektirir' },
  { id: 'gpt-4o', label: 'GPT-4o (OpenAI)', note: 'OpenAI API kredisi gerektirir' },
];

export const PERSONAS: Array<{ id: PersonaId; label: string; note: string }> = [
  { id: 'general', label: 'Genel Asistan', note: 'Dengeli ve net yanıtlar' },
  { id: 'developer', label: 'Kıdemli Yazılımcı', note: 'Mimari, kod ve hata ayıklama' },
  { id: 'researcher', label: 'Araştırmacı', note: 'Tablolar, kanıtlar ve analiz' },
  { id: 'teacher', label: 'Öğretmen', note: 'Adım adım sade anlatım' },
  { id: 'writer', label: 'Editör & Yazar', note: 'Akıcı metin ve hikâyeleştirme' },
  { id: 'strategist', label: 'İş Stratejisti', note: 'Karar matrisi ve eylem planı' },
];

export const STARTER_PROMPTS = [
  'Bu hafta için odaklanma ve çalışma planı hazırla.',
  'React uygulamalarında performans optimizasyonu için 5 somut teknik ver.',
  'Bir ürün lansmanı için kısa ve dikkat çekici açılış metni yaz.',
  'Yapay zekâ destekli bir girişim fikrini riskleri ve fırsatlarıyla analiz et.',
];

export const TOOL_CATEGORIES: Array<{ id: ToolCategory; label: string }> = [
  { id: 'all', label: 'Tümü (24)' },
  { id: 'writing', label: 'Yazı & İçerik' },
  { id: 'code', label: 'Kod & Teknik' },
  { id: 'business', label: 'İş & Kariyer' },
  { id: 'analysis', label: 'Eğitim & Analiz' },
];

export const WRITING_TOOLS: WritingTool[] = [
  {
    id: 'ceviri',
    name: 'Çeviri',
    category: 'writing',
    description: 'Metni hedef dile anadili akıcılığında ve bağlamını koruyarak çevirir.',
    placeholder: 'Çevirmek istediğin metni buraya yapıştır…',
    optionLabel: 'Hedef Dil',
    options: ['İngilizce', 'Türkçe', 'Almanca', 'Fransızca', 'İspanyolca', 'Arapça', 'Rusça', 'Japonca'],
    buildPrompt: (input, option, tone) =>
      `Aşağıdaki metni ${option || 'İngilizce'} diline, anadili gibi doğal bir dille çevir.${tone ? ` Üslup: ${tone}.` : ''} Sadece çeviriyi yaz.\n\nMetin:\n${input}`,
  },
  {
    id: 'ozet',
    name: 'Özetleyici',
    category: 'analysis',
    description: 'Uzun metinleri tek cümlelik özet ve net maddelere indirger.',
    placeholder: 'Özetlenecek makale, not veya metni buraya yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki metni Türkçe olarak özetle. En başta bir cümlelik genel özet ver, ardından en fazla 8 madde ile temel noktaları yaz.\n\nMetin:\n${input}`,
  },
  {
    id: 'eposta',
    name: 'E-posta Yazarı',
    category: 'business',
    description: 'Konu satırı ve kapanışıyla gönderime hazır e-posta üretir.',
    placeholder: 'Kime, hangi konuda ve ne amaçla yazacağını kısaca anlat…',
    optionLabel: 'Üslup',
    options: ['Resmî', 'Samimi', 'Kısa ve net', 'İkna edici'],
    buildPrompt: (input, option) =>
      `Aşağıdaki bilgilerden yola çıkarak gönderime hazır bir e-posta yaz. Üslup: ${option || 'Resmî'}. 'Konu:' satırıyla başla, ardından gövdeyi ve kapanışı ekle.\n\nBilgiler:\n${input}`,
  },
  {
    id: 'blog',
    name: 'Blog Yazısı',
    category: 'writing',
    description: 'Başlık, alt başlıklar ve sonuç içeren kapsamlı makale kurar.',
    placeholder: 'Blog yazısının konusunu, hedef kitlesini veya anahtar noktalarını yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki konu hakkında Türkçe bir blog yazısı yaz. Etkileyici bir başlık, kısa bir giriş, alt başlıklarla ayrılmış gövde ve uygulanabilir bir sonuç bölümü olsun.\n\nKonu:\n${input}`,
  },
  {
    id: 'sosyal',
    name: 'Sosyal Medya',
    category: 'writing',
    description: 'Seçilen platforma uygun kanca başlıklar, metinler ve etiketler üretir.',
    placeholder: 'Paylaşacağın konu, ürün veya duyuruyu yaz…',
    optionLabel: 'Platform',
    options: ['Instagram', 'X (Twitter)', 'LinkedIn', 'TikTok', 'YouTube'],
    buildPrompt: (input, option) =>
      `${option || 'Instagram'} için içerik üret. Sırayla: 1) 3 dikkat çekici başlık alternatifi, 2) 3 farklı açıklama metni, 3) 10 alakalı etiket.\n\nKonu:\n${input}`,
  },
  {
    id: 'fikir',
    name: 'Fikir Üretici',
    category: 'business',
    description: 'Kalıpların dışında 10 özgün fikir ve uygulama açıklaması sunar.',
    placeholder: 'Hangi alanda veya projede fikir aradığını yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki konuda 10 farklı, yaratıcı fikir üret. Her fikri adlandır, altına 2 cümlelik açıklama ve ilk uygulama adımını yaz.\n\nKonu:\n${input}`,
  },
  {
    id: 'kod',
    name: 'Kod Yardımcısı',
    category: 'code',
    description: 'Çalışan kodu, çalışma mantığını ve dikkat edilecek noktaları üretir.',
    placeholder: 'İstediğin kodu, hatayı veya çözmek istediğin problemi yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki istek veya hata mesajı için çözüm üret. Önce temiz çalışan kodu ver, sonra çalışma mantığını madde madde açıkla, en sonda olası kenar durumlara değin.\n\nİstek:\n${input}`,
  },
  {
    id: 'kod_inceleme',
    name: 'Kod İnceleme',
    category: 'code',
    description: 'Kodu güvenlik, performans ve okunabilirlik açısından denetler.',
    placeholder: 'İncelenmesini istediğin kodu buraya yapıştır…',
    optionLabel: 'Odak',
    options: ['Genel Kalite', 'Güvenlik', 'Performans', 'Temiz Mimari'],
    buildPrompt: (input, option) =>
      `Aşağıdaki kodu "${option || 'Genel Kalite'}" odağıyla incele. Bulduğun sorunları önem sırasıyla listele ve iyileştirilmiş kod sürümünü paylaş.\n\nKod:\n${input}`,
  },
  {
    id: 'sql',
    name: 'SQL Oluşturucu',
    category: 'code',
    description: 'Doğal dilden optimize SQL sorgusu ve indeks önerisi çıkarır.',
    placeholder: 'Tablolarını ve almak istediğin veriyi Türkçe anlat…',
    optionLabel: 'Veritabanı',
    options: ['PostgreSQL', 'MySQL', 'SQLite', 'SQL Server'],
    buildPrompt: (input, option) =>
      `${option || 'PostgreSQL'} için aşağıdaki isteğe uygun, güvenli ve optimize bir SQL sorgusu yaz. Sorguyu kod bloğunda ver, ardından kısa açıklama ve gerekirse indeks önerisi ekle.\n\nİstek:\n${input}`,
  },
  {
    id: 'regex',
    name: 'Regex Oluşturucu',
    category: 'code',
    description: 'Düzenli ifade deseni, parça açıklaması ve eşleşme örnekleri üretir.',
    placeholder: 'Eşleştirmek istediğin metin kalıbını tarif et (örn: TR telefon numarası)…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki kural için Regex (Regular Expression) deseni oluştur. Deseni, her parçasının ne işe yaradığını ve eşleşen / eşleşmeyen 3'er test örneğini yaz.\n\nKural:\n${input}`,
  },
  {
    id: 'json_donustur',
    name: 'Veri Dönüştürücü',
    category: 'code',
    description: 'Dağınık not veya metinden temiz JSON, CSV veya tablo çıkarır.',
    placeholder: 'Dönüştürmek istediğin ham metni veya listeyi yapıştır…',
    optionLabel: 'Çıktı Formatı',
    options: ['JSON', 'CSV', 'Markdown Tablo', 'YAML'],
    buildPrompt: (input, option) =>
      `Aşağıdaki ham veriyi ayrıştırıp temiz ve geçerli ${option || 'JSON'} formatına dönüştür.\n\nHam veri:\n${input}`,
  },
  {
    id: 'duzelt',
    name: 'Yazım Düzeltme',
    category: 'writing',
    description: 'İmla, noktalama ve anlatım hatalarını değişiklik listesiyle düzeltir.',
    placeholder: 'Kontrol edilmesini istediğin Türkçe metni yapıştır…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki metindeki yazım, dilbilgisi ve noktalama hatalarını düzelt. Önce düzeltilmiş metni, sonra 'Değişiklikler' başlığı altında yaptığın düzeltmeleri madde madde yaz.\n\nMetin:\n${input}`,
  },
  {
    id: 'plan',
    name: 'Planlayıcı',
    category: 'business',
    description: 'Zaman çizelgesi, tahmini süre ve kontrol listesi çıkarır.',
    placeholder: 'Ulaşmak istediğin hedefi ve varsa süreyi yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki hedef için uygulanabilir bir plan çıkar. Zaman çizelgesi halinde adımlar ver, her adıma tahmini süre ve başarı ölçütü ekle, en sonda kontrol listesi yaz.\n\nHedef:\n${input}`,
  },
  {
    id: 'toplanti',
    name: 'Toplantı Özeti',
    category: 'business',
    description: 'Toplantı notlarından kararlar ve aksiyon tablosu oluşturur.',
    placeholder: 'Ham toplantı notlarını veya konuşma dökümünü yapıştır…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki toplantı notlarını düzenle: 1) Genel Özet, 2) Alınan Kararlar, 3) Aksiyon Maddeleri (Görev | Sorumlu | Öncelik tablosu).\n\nNotlar:\n${input}`,
  },
  {
    id: 'urun',
    name: 'Ürün Açıklaması',
    category: 'business',
    description: 'Fayda odaklı e-ticaret metni, öne çıkan özellikler ve SEO başlığı yazar.',
    placeholder: 'Ürünün adını, teknik özelliklerini ve hedef kitlesini yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki ürün için ikna edici bir Türkçe e-ticaret açıklaması yaz: Dikkat çekici başlık, kısa hikâye/fayda paragrafı, 5 teknik özellik maddesi ve arama dostu alt başlıklar ekle.\n\nÜrün:\n${input}`,
  },
  {
    id: 'seo',
    name: 'SEO Stratejisi',
    category: 'writing',
    description: 'Anahtar kelime kümeleri, meta başlık ve meta açıklama üretir.',
    placeholder: 'Sayfanın konusunu veya hedef sektörünü yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki konu için Türkçe SEO paketi hazırla: 10 anahtar kelime (arama niyetiyle), 3 meta başlık (<60 karakter), 3 meta açıklama (<155 karakter) ve H2 içerik iskeleti.\n\nKonu:\n${input}`,
  },
  {
    id: 'youtube',
    name: 'YouTube Senaryosu',
    category: 'writing',
    description: 'İlk 15 saniyelik kanca, akış, B-roll notları ve kapanış çağrısı kurar.',
    placeholder: 'Videonun konusunu, süresini ve hedef kitlesini yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki konu için akıcı bir YouTube video senaryosu yaz: İlk 15 saniye kancası (hook), bölüm başlıkları, konuşma metni, B-roll görsel notları ve kapanış çağrısı ekle.\n\nKonu:\n${input}`,
  },
  {
    id: 'dilekce',
    name: 'Resmî Dilekçe',
    category: 'business',
    description: 'Kurum ve makamlara uygun formatta Türkçe dilekçe taslağı hazırlar.',
    placeholder: 'Hangi kuruma, ne talebiyle yazılacağını ve temel bilgileri yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki bilgilere göre Türk resmî yazışma kurallarına uygun bir dilekçe taslağı oluştur. Eksik kişisel alanları [AD SOYAD], [T.C. KİMLİK NO] gibi yer tutucularla bırak.\n\nBilgiler:\n${input}`,
  },
  {
    id: 'soru',
    name: 'Soru Üretici',
    category: 'analysis',
    description: 'Seçilen zorluk seviyesinde 10 soru ve cevap anahtarı oluşturur.',
    placeholder: 'Soruların hazırlanacağı konuyu veya ders notunu yaz…',
    optionLabel: 'Zorluk',
    options: ['Kolay', 'Orta', 'Zor'],
    buildPrompt: (input, option) =>
      `Aşağıdaki konu hakkında ${option || 'Orta'} seviyede 10 soru hazırla. Soruları numaralandır ve en sonda 'Cevap Anahtarı' başlığı altında kısa cevapları ver.\n\nKonu:\n${input}`,
  },
  {
    id: 'mulakat',
    name: 'Mülakat Hazırlığı',
    category: 'business',
    description: 'Pozisyona özel teknik ve davranışsal sorularla örnek yanıtlar üretir.',
    placeholder: 'Başvurduğun pozisyonu, deneyim seviyeni ve şirket alanını yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki pozisyon için 5 teknik ve 3 davranışsal mülakat sorusu hazırla. Her sorunun altına güçlü bir yanıt stratejisi ve kısa örnek cevap ekle.\n\nPozisyon:\n${input}`,
  },
  {
    id: 'eli5',
    name: 'Basit Anlatım',
    category: 'analysis',
    description: 'Karmaşık teknik veya bilimsel konuları günlük benzetmelerle sadeleştirir.',
    placeholder: 'Anlaşılmasını istediğin karmaşık kavramı veya metni yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki konuyu hiç teknik bilgisi olmayan birine anlatır gibi sadeleştir. Günlük hayattan somut benzetmeler kullan ve sonunda 3 maddelik hızlı özet ver.\n\nKonu:\n${input}`,
  },
  {
    id: 'arti_eksi',
    name: 'Karar Analizi',
    category: 'analysis',
    description: 'Seçeneklerin artılarını, eksilerini ve risklerini tabloyla kıyaslar.',
    placeholder: 'Karar vermeye çalıştığın ikilemi veya seçenekleri yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki karar konusu için karşılaştırmalı bir analiz yap: Artılar, Eksiler, Gizli Riskler tablosu ve net bir öneri sun.\n\nKonu:\n${input}`,
  },
  {
    id: 'sunum',
    name: 'Sunum Metni',
    category: 'writing',
    description: '8 slaytlık başlık, madde ve konuşma notu iskeleti kurar.',
    placeholder: 'Sunumun konusunu ve hedef kitlesini yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki konu için 8 slaytlık sunum metni hazırla. Her slaytı 'Slayt 1: Başlık' biçiminde yaz, altına en fazla 3 madde ve 2 cümlelik konuşma notu ekle.\n\nKonu:\n${input}`,
  },
  {
    id: 'cv',
    name: 'CV Metni',
    category: 'business',
    description: 'Profil, deneyim ve öne çıkan başarılarla özgeçmiş taslağı hazırlar.',
    placeholder: 'Deneyimlerini, becerilerini ve hedeflediğin rolü yaz…',
    options: [],
    buildPrompt: (input) =>
      `Aşağıdaki bilgilerden etkileyici bir özgeçmiş metni kur. 'Profil', 'Deneyim', 'Beceriler' ve 'Öne çıkan başarılar' başlıklarını kullan; her deneyimi sonuç odaklı maddelerle yaz.\n\nBilgiler:\n${input}`,
  },
];

export const IMAGE_STYLES: Array<{ id: ImageStyle; note: string }> = [
  { id: 'Sinematik', note: 'Dramatik ışık ve sığ alan derinliği' },
  { id: '3D Render', note: 'Yüksek detaylı stüdyo 3D sahne' },
  { id: 'Anime', note: 'Temiz çizgiler ve canlı renkler' },
  { id: 'Dijital Sanat', note: 'Konsept illüstrasyon dokusu' },
  { id: 'Minimal', note: 'Düz tasarım ve sade kompozisyon' },
  { id: 'Fotoğraf', note: 'Doğal ışık ve 50mm lens gerçekçiliği' },
  { id: 'İzometrik UI', note: 'İzometrik teknik ve geometrik sahne' },
  { id: 'Poster & Tipografi', note: 'Editoryal afiş ve güçlü renk paleti' },
];

export const IMAGE_RATIOS: Array<{ id: ImageRatio; label: string }> = [
  { id: '1:1', label: 'Kare (1:1)' },
  { id: '16:9', label: 'Yatay (16:9)' },
  { id: '9:16', label: 'Dikey (9:16)' },
];

export const IMAGE_PRESETS = [
  'Gece vakti İstanbul Boğazında ışıklı Kız Kulesi ve su yansımaları',
  'Minimalist dağ zirvesinde gün doğumu, geometrik katmanlı ufuk',
  'Fütüristik izometrik çalışma masası ve holografik ekranlar',
  'Yağmurlu sokakta neon tabelalar altında yürüyen kırmızı şemsiyeli figür',
];

export const CODE_TEMPLATES = [
  {
    label: 'Pomodoro Zamanlayıcı',
    prompt: 'Koyu temalı, 25/5 dakika odaklanma ve mola modlu, sesli uyarı verebilen, tur sayacına sahip modern bir Pomodoro zamanlayıcı yap.',
  },
  {
    label: 'Birim & Döviz Hesaplayıcı',
    prompt: 'Uzunluk, ağırlık, sıcaklık ve KDV hesaplamalarını anlık çeviren temiz bir hesaplama aracı yap.',
  },
  {
    label: 'Kanban Görev Panosu',
    prompt: 'Yapılacak, Sürüyor ve Tamamlandı sütunlarına yeni kart eklenebilen, kartları taşıyabilen ve localStorage ile kaydeden Kanban panosu yap.',
  },
  {
    label: 'Renk Paleti Üretici',
    prompt: 'Tek tıkla uyumlu 5 renkli palet üreten, hex kodlarını kopyalayan ve kilitlenebilen etkileşimli bir renk paleti aracı yap.',
  },
];

export const QUICK_TEMPLATE_CATEGORIES: Array<{ id: QuickTemplateCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'followup', label: 'Takip Komutları' },
  { id: 'writing', label: 'Yazı & Çeviri' },
  { id: 'code', label: 'Kod & Teknik' },
  { id: 'planning', label: 'Plan & Analiz' },
  { id: 'custom', label: 'Özel' },
];

export const DEFAULT_QUICK_TEMPLATES: QuickTemplate[] = [
  {
    id: 'qt-ozetle',
    title: 'Kısaca Özetle',
    category: 'followup',
    prompt: 'Yukarıdaki konuyu en önemli 5 maddeyle kısa ve net şekilde özetle.',
  },
  {
    id: 'qt-adim-adim',
    title: 'Adım Adım Açıkla',
    category: 'followup',
    prompt: 'Bunu hiç bilmeyen birine anlatır gibi adım adım, somut örneklerle açıkla.',
  },
  {
    id: 'qt-tablo',
    title: 'Tabloya Dönüştür',
    category: 'followup',
    prompt: 'Verdiğin bilgileri karşılaştırmalı bir Markdown tablosu halinde düzenle.',
  },
  {
    id: 'qt-alternatif',
    title: 'Daha Kısa ve Etkili Yaz',
    category: 'followup',
    prompt: 'Son yanıtı daha kısa, akıcı ve doğrudan uygulanabilir hale getir.',
  },
  {
    id: 'qt-ceviri-en',
    title: 'İngilizceye Çevir',
    category: 'writing',
    prompt: 'Aşağıdaki metni doğal ve akıcı bir İngilizceye çevir:\n\n[Metni buraya yaz]',
  },
  {
    id: 'qt-eposta',
    title: 'Profesyonel E-posta Yaz',
    category: 'writing',
    prompt: 'Şu konuda nazik, net ve profesyonel bir e-posta taslağı hazırla:\n\n[Konuyu yaz]',
  },
  {
    id: 'qt-imla',
    title: 'Yazım ve Anlatımı Düzelt',
    category: 'writing',
    prompt: 'Aşağıdaki metnin imla, noktalama ve anlatım akışını düzelt:\n\n[Metni buraya yapıştır]',
  },
  {
    id: 'qt-bug-fix',
    title: 'Hata Ayıkla',
    category: 'code',
    prompt: 'Bu hatanın kök nedenini bul, nasıl düzelteceğimi adım adım anlat ve çalışan kodu ver:\n\n[Hata veya kodu buraya yapıştır]',
  },
  {
    id: 'qt-kod-incele',
    title: 'Kodu İncele ve İyileştir',
    category: 'code',
    prompt: 'Aşağıdaki kodu performans, güvenlik ve okunabilirlik açısından inceleyip iyileştirilmiş halini paylaş:\n\n[Kodu buraya yapıştır]',
  },
  {
    id: 'qt-unit-test',
    title: 'Test Senaryoları Yaz',
    category: 'code',
    prompt: 'Bu fonksiyon/modül için uç durumları da kapsayan birim testleri (unit test) yaz:\n\n[Kodu buraya yapıştır]',
  },
  {
    id: 'qt-gunluk-plan',
    title: 'Günlük Odak Planı',
    category: 'planning',
    prompt: 'Bugünkü önceliklerimi zaman bloklarına bölerek gerçekçi bir çalışma planı hazırla:\n\n[Görevleri yaz]',
  },
  {
    id: 'qt-karar',
    title: 'Artı / Eksi Karar Analizi',
    category: 'planning',
    prompt: 'Şu karar için artılar, eksiler, olası riskler ve net bir öneri tablosu çıkar:\n\n[Konuyu yaz]',
  },
];

