/* =========================================================
   Klavye — içerik: Türkçe kelimeler, atasözleri, kurs aşamaları
   Kelimeler küçük harf, şapkasız; atasözleri halk mirasıdır.
   ========================================================= */
(function () {
    "use strict";

    var WORDS = (
        // --- kısa ve sık ---
        "ben sen o biz siz onlar bu şu bir iki üç dört beş altı yedi sekiz dokuz on yüz bin milyon " +
        "ve ile ama fakat çünkü gibi kadar için daha çok az en hem de da ki mi ne neden nasıl nerede " +
        "niçin hangi kim kaç her hiç bazı tüm bütün şimdi sonra önce bugün yarın dün hemen artık yine " +
        "bile belki evet hayır var yok değil iyi kötü güzel büyük küçük yeni eski uzun kısa sıcak soğuk " +
        "açık kapalı kolay zor hızlı yavaş doğru yanlış önemli farklı aynı başka kendi böyle şöyle öyle " +
        "burada orada şurada içeri dışarı yukarı aşağı ileri geri sağ sol karşı yan ön arka orta " +
        // --- erken aşamalara uygun ---
        "ada akla ala asa aşk kafa kal kalk kasa kaş laf sakal salla dal dalak fal saf sal kalas aks " +
        "hal hala halk hak gala saha şah his hile eski ilk dil kişi kedi deli ses sel fil esas ifade " +
        "iş işle eşek keşke gel geldi geldik dedik sildik silgi şekil eksik dilek hedef hedefe sahil " +
        "eli ele elle kek leke kese kesik ekşi dikiş eşik elek ilgi ilgili gidiş geliş dahi dahil aile " +
        "ahlak sahi kale lale afiş ikili felek keşif kişisel hassas şeffaf saklı sakla aslı aslen " +
        "insan renk nehir fikir şehir kader kenar kendi seni sana ders fark gerek gerekir her herkes " +
        "kardeş dere neşe anlar anla kara karar kare kira sanal nefes dinle engel gene genel nedir nerede " +
        "rakam resim dans fener anahtar kar kaşar kenara serin serinlik sergi sine sinek ilerle ilan " +
        // --- isimler ---
        "ev okul yol su ekmek çay kahve süt yemek masa kapı pencere oda bahçe ağaç çiçek deniz göl dağ " +
        "orman köy ülke dünya güneş ay yıldız gök bulut yağmur kar rüzgar hava toprak ateş taş kum yaprak " +
        "kuş köpek at balık arı inek koyun tavuk aslan kitap kalem defter kağıt anne baba abla abi dede " +
        "nine çocuk bebek arkadaş komşu öğretmen öğrenci doktor adam kadın erkek kız oğul millet zaman gün " +
        "gece sabah akşam öğle hafta saat dakika yıl mevsim yaz kış bahar sonbahar ilkbahar söz kelime " +
        "cümle müzik şarkı film oyun spor futbol maç takım el ayak baş göz kulak burun ağız diş saç yüz " +
        "kalp akıl beyin sağlık para fiyat pazar market dükkan alışveriş hesap banka kart araba otobüs " +
        "tren uçak gemi bisiklet yolcu bilet istasyon bilgisayar telefon ekran klavye fare internet " +
        "program kod veri yazılım uygulama düşünce bilgi hayal umut sevgi mutluluk huzur korku öfke merak " +
        "sabır emek başarı çaba soru cevap sorun çözüm konu ders sınav not ödev proje plan rapor toplantı " +
        "renk kırmızı mavi yeşil sarı beyaz siyah mor turuncu pembe gri kapı duvar tavan merdiven sokak " +
        "cadde meydan köprü liman sahil ada kıyı tepe vadi çöl ova yayla şelale ırmak kaynak çeşme " +
        "elma armut kiraz çilek üzüm portakal limon muz karpuz kavun domates biber patates soğan havuç " +
        "peynir zeytin bal reçel yumurta çorba pilav makarna börek çörek simit tatlı şeker tuz yağ un " +
        "gömlek ceket pantolon ayakkabı şapka çanta gözlük saat yüzük kolye düğme cep fermuar " +
        "hastane eczane postane belediye okul sınıf kütüphane müze sinema tiyatro park lokanta otel " +
        // --- fiiller ---
        "gelmek gitmek yapmak etmek olmak almak vermek bakmak görmek bilmek istemek demek sevmek okumak " +
        "yazmak konuşmak dinlemek anlamak düşünmek çalışmak öğrenmek öğretmek başlamak bitirmek koşmak " +
        "yürümek oturmak kalkmak uyumak içmek açmak beklemek aramak bulmak sormak gülmek ağlamak " +
        "gidiyor yaptı oldu aldı verdi baktı gördü biliyor istedi dedi sevdi okudu yazdı konuştu anladı " +
        "düşün çalış öğren başla bitti koş yürü otur uyu iç aç bekle ara bul sor git yap al ver bak gör " +
        "bil iste sev oku yaz geliyorum gidiyoruz yapalım olsun alırım veririz bakar görürsün bilirim " +
        "isterim seviyorum okuyorum yazıyorum çalışıyorum öğreniyorum düşünüyorum başladım bitirdim " +
        "denedim deniyorum denemek kazandı kazanmak hazırla hazırladı gülümse gülümsedi dinlendi " +
        "çizmek çizdi boyamak taşımak taşıdı koymak koydu tutmak tuttu atmak attı seçmek seçti " +
        "göndermek gönderdi kurmak kurdu korumak korudu yükselmek yükseldi büyümek büyüdü değişmek değişti " +
        "hatırla hatırladı unutma unuttu inanmak inandı paylaş paylaştı yardım yardımcı ilerledi geliştir " +
        // --- sıfat ve zarf ---
        "sakin derin geniş dar ağır hafif acı tuzlu temiz kirli zengin genç yaşlı mutlu üzgün yorgun " +
        "hazır meşgul boş dolu yakın uzak yüksek alçak parlak karanlık sessiz basit net kesin gerçek " +
        "doğal özel ortak sade canlı akıllı çalışkan güçlü cesur dürüst nazik sabırlı dikkatli " +
        "hızla yavaşça sessizce dikkatle sürekli birlikte yalnız sadece özellikle gerçekten kesinlikle " +
        // --- Türkçe karakter yoğun ---
        "ışık kış kışın ılık çocuk çorba çarşı güç gönül örnek ödül özgür üstün ünlü düğün düğüm böcek " +
        "çiğ çiğdem değer değerli eğitim öğün göğüs ağustos doğum doğa dağcı soğuk yoğurt sığınak " +
        "üşümek üçgen çiçekçi göçmen göçebe görüş görüşme dönüş dönüşüm ölçü ölçüm küçük büyüklük " +
        "şükür şimşek çekiç çerçeve çözümlü gözlükçü sözlük öykü şiir şair ressam yönetmen yönetim " +
        // --- hayat ve çalışma ---
        "gelecek geçmiş bugünkü hayat yaşam ömür dost düşman barış savaş özgürlük adalet sorumluluk " +
        "alışkanlık disiplin odak hedefler pratik tekrar ritim parmak tuş hız doğruluk deneme yanılma " +
        "ilerleme gelişim azim kararlılık cesaret merakla öğrenmeyi sevmek yeniden adım adım " +
        "kurs ders ödül rekor seviye puan oyun takip sonuç başarılı mükemmel harika şahane süper"
    )
        .split(/\s+/)
        .filter(Boolean);

    // Tekrarları ayıkla, sırayı koru
    var seen = {};
    WORDS = WORDS.filter(function (w) {
        if (seen[w]) return false;
        seen[w] = 1;
        return true;
    });

    var PROVERBS = [
        "Damlaya damlaya göl olur.",
        "Ağaç yaşken eğilir.",
        "Sakla samanı, gelir zamanı.",
        "Bir elin nesi var, iki elin sesi var.",
        "Az olsun, öz olsun.",
        "Bugünün işini yarına bırakma.",
        "Emek olmadan yemek olmaz.",
        "Gülü seven dikenine katlanır.",
        "Sabreden derviş muradına ermiş.",
        "İşleyen demir ışıldar.",
        "Ayağını yorganına göre uzat.",
        "Akıl akıldan üstündür.",
        "Dost kara günde belli olur.",
        "Her işte bir hayır vardır.",
        "Tatlı dil yılanı deliğinden çıkarır.",
        "Üzüm üzüme baka baka kararır.",
        "Acele işe şeytan karışır.",
        "Rüzgar eken fırtına biçer.",
        "Bin bilsen de bir bilene danış.",
        "Ak akçe kara gün içindir.",
        "Dağ dağa kavuşmaz, insan insana kavuşur.",
        "Görünen köy kılavuz istemez.",
        "Isıracak köpek dişini göstermez.",
        "Kervan yolda düzülür.",
        "Ne ekersen onu biçersin.",
        "Öfke ile kalkan zararla oturur.",
        "Sütten ağzı yanan yoğurdu üfleyerek yer.",
        "Taşıma su ile değirmen dönmez.",
        "Yalancının mumu yatsıya kadar yanar.",
        "Bir musibet bin nasihatten iyidir.",
        "Ateş düştüğü yeri yakar.",
        "Yuvayı dişi kuş yapar.",
        "Gülme komşuna, gelir başına.",
        "Lafla peynir gemisi yürümez.",
        "Hatasız kul olmaz.",
        "Su akarken testiyi doldur.",
        "Tok açın halinden bilmez.",
        "Azıcık aşım, kaygısız başım.",
        "Her yiğidin bir yoğurt yiyişi vardır.",
        "Keskin sirke küpüne zarar.",
        "Bin işit, bir söyle.",
        "Eski dost düşman olmaz.",
        "Komşu komşunun külüne muhtaçtır.",
        "Bilmemek ayıp değil, öğrenmemek ayıp.",
        "Mum dibine ışık vermez.",
        "Ak koyunun kara kuzusu da olur.",
        "Balık baştan kokar.",
        "Çivi çiviyi söker.",
        "Davulun sesi uzaktan hoş gelir.",
        "El elden üstündür.",
        "Fincancı katırlarını ürkütme.",
        "Güneş balçıkla sıvanmaz.",
        "İyilik yap, denize at.",
        "Kol kırılır, yen içinde.",
        "Meyve veren ağacı taşlarlar.",
        "Nerde birlik, orda dirlik.",
        "Önce düşün, sonra söyle.",
        "Sağlık varlıktan iyidir.",
        "Tilkinin dönüp dolaşıp geleceği yer kürkçü dükkanıdır.",
        "Yerin kulağı var."
    ];

    // Kurs aşamaları: her aşama birkaç yeni tuş açar
    var STAGES = [
        {
            keys: "fj",
            title: "İşaret parmakları",
            tip: "F ve J tuşlarındaki küçük çıkıntıları hisset. Parmakların bu iki tuşa döner; klavyeye bakmadan yerini böyle bulursun."
        },
        { keys: "dk", title: "Orta parmaklar", tip: "D sol orta, K sağ orta parmağın. Yalnız basan parmak hareket etsin, diğerleri yuvada beklesin." },
        { keys: "sl", title: "Yüzük parmakları", tip: "S sol yüzük, L sağ yüzük parmağın. Bileklerini masaya bastırma; elin havada, rahat dursun." },
        { keys: "aş", title: "Serçe parmaklar", tip: "A sol serçe, Ş sağ serçe parmağın. Ana sıra tamam: a s d f · j k l ş. Burası artık evin." },
        { keys: "gh", title: "İçe uzanış", tip: "G için sol işaret parmağın sağa, H için sağ işaret parmağın sola kayar; basıp hemen yuvasına döner." },
        {
            keys: "ei",
            title: "İlk sesliler",
            tip: "E sol orta parmakla bir sıra yukarıda. İ ise Türkçe Q'ya özgü: Ş'nin hemen sağında, sağ serçe parmakla. Türkçenin en sık iki seslisi."
        },
        { keys: "rn", title: "R ve N", tip: "R sol işaret parmağınla yukarı, N sağ işaret parmağınla aşağı. Artık gerçek kelimeler akmaya başlıyor." },
        {
            keys: "ıu",
            title: "Noktasız ı ve u",
            tip: "I (noktasız ı) sağ orta parmakla yukarıda; İngilizce klavyedeki i'nin yeri. U sağ işaret parmağınla yukarı."
        },
        { keys: "tm", title: "T ve M", tip: "T sol işaret parmağınla yukarı-sağa uzanır; M sağ işaret parmağınla aşağı." },
        { keys: "yo", title: "Y ve O", tip: "Y sağ işaret parmağınla yukarı-sola; O sağ yüzük parmağınla yukarı." },
        { keys: "üç", title: "Ü ve Ç", tip: "Ü sağ serçe parmağınla en sağ üstte; Ç sağ yüzük parmağınla aşağıda." },
        { keys: "zb", title: "Z ve B", tip: "Z sol serçe parmağınla aşağı; B sol işaret parmağınla aşağı-sağa uzanır." },
        { keys: "ğö", title: "Ğ ve Ö", tip: "Ğ sağ serçe parmağınla yukarı; Ö sağ orta parmağınla aşağı. Türkçe karakterler tamamlanıyor." },
        { keys: "cv", title: "C ve V", tip: "C sol orta parmağınla aşağı, V sol işaret parmağınla aşağı." },
        { keys: "p,", title: "P ve virgül", tip: "P sağ serçe parmağınla yukarı. Virgül, İ'nin hemen sağında; yine sağ serçe parmak." },
        {
            keys: ".",
            shift: true,
            title: "Büyük harf ve nokta",
            tip: "Büyük harf için karşı eldeki Shift'e serçe parmağınla bas: sol eldeki harfe sağ Shift, sağ eldekine sol Shift. Nokta, Ç'nin sağında."
        },
        { keys: "wqx", title: "Nadir tuşlar", tip: "W sol yüzük, Q sol serçe parmağınla yukarı; X sol yüzük parmağınla aşağı. Türkçede az geçer ama hazır ol." },
        { keys: "1234567890", title: "Rakamlar", tip: "Rakamlar en üst sırada; her parmak kendi sütununa uzanır. Bakmadan uzanıp yuvaya dönmeyi dene." }
    ];

    window.KLAVYE_DATA = { WORDS: WORDS, PROVERBS: PROVERBS, STAGES: STAGES };
})();
