export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Sadece POST isteği desteklenir.' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'GEMINI_API_KEY ayarı bulunamadı. Netlify ortam değişkenlerini kontrol edin.' }),
      { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Geçersiz veri gönderildi.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const { name = '', services = [], dateText = '', slot = '', note = '' } = body || {};

  const prompt = [
    'Sen Yasemin Kuaför (Ortabağlar, Yıldırım/Bursa) müşterisi adına WhatsApp randevu mesajı yazan bir asistansın.',
    'Aşağıdaki ham bilgileri kullanarak tek paragraflık, çok doğal, samimi ama kibar günlük Türkçe bir WhatsApp mesajı yaz.',
    'Kurallar:',
    '- Hitap MUTLAKA "Yasemin Hanım" olsun ("Yasemin Kuaför" diye hitap etme).',
    '- "Siz" dili kullan (müsait misiniz, verebilirseniz vb.).',
    '- Madde işareti, tırnak işareti, başlık veya açıklama ekleme; sadece doğrudan gönderilecek mesaj metnini döndür.',
    '- Kısa notta geçen tek kelimelik veya yazım hatalı ifadeleri (ör. dip, röfle, bacak, kol, omuz, kırık, gelin, acil vb.) mantıklı biçimde yorumla ve cümlenin içine doğalca yedir.',
    '- Fiyat bilgisi sorulsun ama uydurma fiyat veya saat verme.',
    '- 2-4 kısa cümleyi geçme.',
    '',
    `Müşteri adı: ${name || '(belirtilmedi)'}`,
    `Seçilen hizmetler: ${Array.isArray(services) && services.length ? services.join(', ') : '(belirtilmedi)'}`,
    `Tercih edilen gün: ${dateText || '(belirtilmedi)'}`,
    `Saat aralığı: ${slot || '(belirtilmedi)'}`,
    `Müşterinin kısa notu: ${note || '(yok)'}`,
  ].join('\n');

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 250,
          },
        }),
      }
    );

    if (!resp.ok) {
      return new Response(
        JSON.stringify({ error: 'Yapay zeka servisinden yanıt alınamadı.' }),
        { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    const data = await resp.json();
    const message = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!message) {
      return new Response(
        JSON.stringify({ error: 'Boş yanıt döndü.' }),
        { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    return new Response(JSON.stringify({ message }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: 'Sunucu bağlantı hatası.' }),
      { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }
};
