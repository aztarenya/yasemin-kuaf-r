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

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'GEMINI_API_KEY bulunamadı.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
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
    'Aşağıdaki bilgileri kullanarak tek paragraflık, çok doğal, samimi ama kibar günlük Türkçe bir WhatsApp mesajı yaz.',
    'Kurallar:',
    '- Hitap MUTLAKA "Yasemin Hanım" olsun ("Yasemin Kuaför" diye hitap etme).',
    '- "Siz" dili kullan (müsait misiniz, verebilirseniz vb.).',
    '- Madde işareti, tırnak işareti, başlık veya açıklama ekleme; sadece gönderilecek mesaj metnini döndür.',
    '- Kısa notta geçen tek kelimelik veya yazım hatalı ifadeleri (ör. dip, röfle, bacak, kol, omuz, kırık, gelin, acil vb.) mantıklı biçimde yorumla ve cümleye doğalca yedir.',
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
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!resp.ok) {
      const errText = await resp.text();
      console.error('Gemini error', resp.status, errText);
      return new Response(
        JSON.stringify({ error: `Gemini hatası (${resp.status})` }),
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
  } catch (err) {
    console.error('Function error', err);
    return new Response(
      JSON.stringify({ error: 'Sunucu bağlantı hatası.' }),
      { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }
};
