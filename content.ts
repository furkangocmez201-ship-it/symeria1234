/**
 * Yasal metinler. Yer tutucular ({brand}, {legal_name}, {legal_address}, {email}) site ayarlarından
 * (Yönetim > Site ve SEO Ayarları) doldurulur. Yayından önce bu metinleri hukuki danışmanınızla gözden geçirin.
 * Şu an İngilizce ve Türkçe metin var; diğer dillerde İngilizce metin gösterilir (bilgilendirme notuyla).
 */

export const LEGAL_PAGES = ['privacy', 'terms', 'cookies', 'affiliate', 'contact'] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];

export const LEGAL_UPDATED = '2026-12-20';

export interface LegalDoc {
  title: string;
  sections: { heading: string; paragraphs: string[] }[];
}

type Doc = Record<LegalPage, LegalDoc>;

export const LEGAL_EN: Doc = {
  privacy: {
    title: 'Privacy policy',
    sections: [
      { heading: 'Who we are', paragraphs: ['{brand} is operated by {legal_name}, {legal_address}. You can contact us at {email}.'] },
      { heading: 'What we collect', paragraphs: [
        'Browsing this website does not require an account. We do not ask for your name, address or payment details.',
        'When you email us, we process the information you send so that we can reply.',
        'When you click a link to a partner store, we record an anonymous count of the click for that product. We do not store your IP address or any identifier with it.',
      ] },
      { heading: 'Why we use it', paragraphs: ['We use this information to operate the website, to answer your messages and to understand which products are popular.'] },
      { heading: 'Who we share it with', paragraphs: [
        'We do not sell personal information. Our hosting and database providers process data on our behalf, under their own terms and security obligations.',
        'When you leave the site through a partner link, the partner store applies its own privacy policy.',
      ] },
      { heading: 'Your rights', paragraphs: [
        'You may ask what personal data we hold about you, request its correction or deletion, and object to its processing by writing to {email}.',
        'Where applicable, including under the Turkish Personal Data Protection Law (KVKK, Law No. 6698) and the EU GDPR, you may also lodge a complaint with the competent authority.',
      ] },
      { heading: 'How long we keep it', paragraphs: ['Email correspondence is kept only as long as needed to answer you and to meet legal record-keeping duties. Anonymous click counts are kept for reporting.'] },
      { heading: 'Changes', paragraphs: ['We may update this policy. The date at the top shows the latest revision.'] },
    ],
  },
  terms: {
    title: 'Terms of use',
    sections: [
      { heading: 'Acceptance', paragraphs: ['By using {brand} you agree to these terms. If you do not agree, please do not use the website.'] },
      { heading: 'What the service is', paragraphs: [
        '{brand} presents fashion and accessory products sold by independent third-party stores. We are not the seller of those products.',
        'Purchases are made on the partner store\'s website and are governed by that store\'s terms, delivery, returns and warranty conditions.',
      ] },
      { heading: 'Information accuracy', paragraphs: ['We try to keep product details, prices and availability accurate. Stores set their own prices and stock levels, which can change at any time. Always check the final price on the store\'s website before buying.'] },
      { heading: 'Intellectual property', paragraphs: ['The text, selection, design and editorial content of this website belong to {brand}. Product images belong to their respective owners and are shown for identification purposes.'] },
      { heading: 'Acceptable use', paragraphs: ['Do not attempt to disrupt the website, access areas you are not authorised to use, or use automated tools to copy large parts of the content.'] },
      { heading: 'Limitation of liability', paragraphs: ['To the extent permitted by law, {brand} is not liable for losses arising from purchases made with partner stores or from the temporary unavailability of the website.'] },
      { heading: 'Governing law', paragraphs: ['These terms are governed by the laws of the Republic of Türkiye. Disputes are subject to the competent courts at the operator\'s registered address.'] },
      { heading: 'Contact', paragraphs: ['Questions about these terms can be sent to {email}.'] },
    ],
  },
  cookies: {
    title: 'Cookies',
    sections: [
      { heading: 'What we use', paragraphs: [
        'This website does not use advertising or tracking cookies. The site uses only the technical data that is needed to show pages correctly. Language is selected through the web address, not through a stored preference.',
      ] },
      { heading: 'Partner stores', paragraphs: [
        'When you click a partner link, the partner store or its affiliate network may set cookies on its own website to track the referral. Those cookies are governed by the partner\'s cookie policy.',
      ] },
      { heading: 'Future changes', paragraphs: [
        'If we add analytics or advertising cookies in future, we will ask for your consent where the law requires it and update this page before doing so.',
      ] },
    ],
  },
  affiliate: {
    title: 'Affiliate disclosure',
    sections: [
      { heading: 'What this means', paragraphs: [
        'Some links on {brand} are affiliate links. If you click one and make a purchase, we may receive a commission from the store. You pay the same price as you would without our link.',
      ] },
      { heading: 'How we choose products', paragraphs: [
        'We aim to select products for their style, quality and value. We do not accept payment to feature a product.',
      ] },
      { heading: 'Prices and availability', paragraphs: [
        'Prices, discounts, stock and delivery terms are controlled by each store and may change. The information shown here is for guidance only.',
      ] },
    ],
  },
  contact: {
    title: 'Contact',
    sections: [
      { heading: 'Email', paragraphs: ['You can reach us at {email}. We aim to reply within five working days.'] },
      { heading: 'Company', paragraphs: ['{legal_name}', '{legal_address}'] },
      { heading: 'Questions about a product', paragraphs: ['For questions about an order, delivery or return, please contact the store where you bought the item, as it is responsible for the sale.'] },
    ],
  },
};

export const LEGAL_TR: Doc = {
  privacy: {
    title: 'Gizlilik politikası',
    sections: [
      { heading: 'Biz kimiz', paragraphs: ['{brand}, {legal_name} tarafından işletilmektedir. Adres: {legal_address}. Bize {email} adresinden ulaşabilirsiniz.'] },
      { heading: 'Hangi bilgileri topluyoruz', paragraphs: [
        'Web sitesini görüntülemek için hesap açmanız gerekmez. Adınızı, adresinizi veya ödeme bilgilerinizi istemiyoruz.',
        'Bize e-posta gönderdiğinizde, yanıt verebilmemiz için gönderdiğiniz bilgileri işliyoruz.',
        'İş ortağı bir mağazaya giden bağlantıya tıkladığınızda, ilgili ürün için anonim bir tıklama sayısı kaydediyoruz. Bununla birlikte IP adresinizi veya herhangi bir kimlik bilgisini saklamıyoruz.',
      ] },
      { heading: 'Bilgileri neden kullanıyoruz', paragraphs: ['Bu bilgileri web sitesini işletmek, mesajlarınızı yanıtlamak ve hangi ürünlerin ilgi gördüğünü anlamak için kullanıyoruz.'] },
      { heading: 'Bilgileri kimlerle paylaşıyoruz', paragraphs: [
        'Kişisel verilerinizi satmıyoruz. Barındırma ve veritabanı sağlayıcılarımız verileri bizim adımıza, kendi sözleşme ve güvenlik yükümlülükleri çerçevesinde işler.',
        'İş ortağı bir bağlantı üzerinden siteden ayrıldığınızda, o mağazanın kendi gizlilik politikası geçerli olur.',
      ] },
      { heading: 'Haklarınız', paragraphs: [
        '{email} adresine yazarak hakkınızda hangi kişisel verilerin tutulduğunu öğrenebilir, düzeltilmesini veya silinmesini isteyebilir ve işlenmesine itiraz edebilirsiniz.',
        'Türkiye\'deki 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) ve gerektiğinde AB Genel Veri Koruma Tüzüğü (GDPR) kapsamında, yetkili makama şikâyette bulunma hakkınız da vardır.',
      ] },
      { heading: 'Ne kadar saklıyoruz', paragraphs: ['E-posta yazışmalarını yalnızca yanıt vermek ve yasal kayıt yükümlülüklerini yerine getirmek için gerektiği kadar saklıyoruz. Anonim tıklama sayıları raporlama için tutulur.'] },
      { heading: 'Değişiklikler', paragraphs: ['Bu politikayı güncelleyebiliriz. Sayfanın üstündeki tarih en son revizyonu gösterir.'] },
    ],
  },
  terms: {
    title: 'Kullanım koşulları',
    sections: [
      { heading: 'Kabul', paragraphs: ['{brand} sitesini kullanarak bu koşulları kabul etmiş olursunuz. Kabul etmiyorsanız lütfen siteyi kullanmayın.'] },
      { heading: 'Hizmetin niteliği', paragraphs: [
        '{brand}, bağımsız üçüncü taraf mağazaların sattığı moda ve aksesuar ürünlerini sunar. Bu ürünlerin satıcısı biz değiliz.',
        'Satın alma işlemleri iş ortağı mağazanın sitesinde gerçekleşir ve teslimat, iade ve garanti koşulları o mağazanın şartlarına tabidir.',
      ] },
      { heading: 'Bilgilerin doğruluğu', paragraphs: ['Ürün bilgilerini, fiyatları ve stok durumunu doğru tutmaya çalışıyoruz. Fiyat ve stok bilgilerini mağazalar belirler ve bunlar her an değişebilir. Satın almadan önce son fiyatı mağazanın sitesinde kontrol edin.'] },
      { heading: 'Fikri mülkiyet', paragraphs: ['Bu sitedeki metinler, seçkiler, tasarım ve editoryal içerik {brand} mülkiyetindedir. Ürün görselleri ilgili sahiplerine aittir ve yalnızca ürünü tanıtmak amacıyla gösterilir.'] },
      { heading: 'Kabul edilebilir kullanım', paragraphs: ['Siteyi aksatmaya, yetkisiz alanlara erişmeye veya içeriğin büyük bölümlerini otomatik araçlarla kopyalamaya çalışmayın.'] },
      { heading: 'Sorumluluğun sınırı', paragraphs: ['Yasaların izin verdiği ölçüde, iş ortağı mağazalardan yapılan alışverişlerden veya sitenin geçici olarak erişilemez olmasından doğan zararlardan {brand} sorumlu değildir.'] },
      { heading: 'Uygulanacak hukuk', paragraphs: ['Bu koşullar Türkiye Cumhuriyeti kanunlarına tabidir. Uyuşmazlıklarda işletenin tescilli adresindeki yetkili mahkemeler yetkilidir.'] },
      { heading: 'İletişim', paragraphs: ['Bu koşullarla ilgili sorularınızı {email} adresine gönderebilirsiniz.'] },
    ],
  },
  cookies: {
    title: 'Çerezler',
    sections: [
      { heading: 'Ne kullanıyoruz', paragraphs: [
        'Bu web sitesi reklam veya izleme çerezleri kullanmaz. Sayfaları doğru göstermek için gereken teknik veriler kullanılır. Dil seçimi, kaydedilmiş bir tercih yerine web adresi üzerinden yapılır.',
      ] },
      { heading: 'İş ortağı mağazalar', paragraphs: [
        'İş ortağı bir bağlantıya tıkladığınızda, mağaza veya affiliate ağı yönlendirmeyi izlemek için kendi sitesinde çerez yerleştirebilir. Bu çerezler ilgili ortağın çerez politikasına tabidir.',
      ] },
      { heading: 'Gelecekteki değişiklikler', paragraphs: [
        'Gelecekte analitik veya reklam çerezleri eklersek, yasanın gerektirdiği hallerde önceden onayınızı alacağız ve bu sayfayı güncelleyeceğiz.',
      ] },
    ],
  },
  affiliate: {
    title: 'İş ortaklığı (affiliate) açıklaması',
    sections: [
      { heading: 'Bu ne anlama geliyor', paragraphs: [
        '{brand} üzerindeki bazı bağlantılar iş ortaklığı (affiliate) bağlantılarıdır. Bu bağlantılardan birine tıklayıp alışveriş yaparsanız, mağazadan komisyon alabiliriz. Bağlantımız üzerinden de olsa ödediğiniz fiyat aynıdır.',
      ] },
      { heading: 'Ürünleri nasıl seçiyoruz', paragraphs: [
        'Ürünleri tarzı, kalitesi ve değeri için seçmeye çalışırız. Bir ürünün öne çıkarılması için ücret almayız.',
      ] },
      { heading: 'Fiyat ve stok', paragraphs: [
        'Fiyatlar, indirimler, stok ve teslimat koşulları her mağaza tarafından belirlenir ve değişebilir. Burada gösterilen bilgiler yalnızca yol göstericidir.',
      ] },
    ],
  },
  contact: {
    title: 'İletişim',
    sections: [
      { heading: 'E-posta', paragraphs: ['Bize {email} adresinden ulaşabilirsiniz. Genellikle beş iş günü içinde yanıt vermeye çalışırız.'] },
      { heading: 'Şirket', paragraphs: ['{legal_name}', '{legal_address}'] },
      { heading: 'Bir ürünle ilgili sorular', paragraphs: ['Sipariş, teslimat veya iade ile ilgili sorular için satın aldığınız mağazaya başvurun; satışın sorumlusu mağazadır.'] },
    ],
  },
};

export function fillLegal(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(brand|legal_name|legal_address|email)\}/g, (_, key: string) => vars[key] || `[${key.toUpperCase()}]`);
}
