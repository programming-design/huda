// netlify/functions/translate.js
// هذا الملف يعمل على السيرفر — المفتاح مخفي تماماً عن المستخدم

exports.handler = async (event) => {
  // CORS headers
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
  };

  // Handle preflight
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const { texts, targetLang } = JSON.parse(event.body);

    if (!texts || !Array.isArray(texts) || texts.length === 0) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid input' }) };
    }

    // Rate limiting بسيط — max 100 نص في طلب واحد
    if (texts.length > 100) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Too many texts' }) };
    }

    const LANG_NAMES = { fr: 'French', en: 'English' };
    const langName = LANG_NAMES[targetLang];
    if (!langName) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid language' }) };
    }

    // المفتاح يأتي من Netlify Environment Variables — مخفي تماماً
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'API key not configured' }) };
    }

    const indexed = texts.map((t, i) => `${i}|||${t}`).join('\n');

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001', // Haiku أسرع وأرخص للترجمة
        max_tokens: 2000,
        messages: [{
          role: 'user',
          content: `Translate each line from Arabic to ${langName}.
Rules:
- Keep the INDEX||| prefix exactly
- One line per translation
- Keep emojis, numbers, HTML tags unchanged
- Islamic terms (Allah, ﷺ, Quran, Hadith) keep natural
- Short UI text should be concise
- Return ONLY the translated lines, nothing else

${indexed}`
        }]
      })
    });

    if (!response.ok) {
      const err = await response.text();
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'API error', detail: err }) };
    }

    const data = await response.json();
    const raw = data.content.map(b => b.text || '').join('');

    // Parse
    const result = new Array(texts.length).fill('');
    raw.split('\n').forEach(line => {
      const m = line.match(/^(\d+)\|\|\|(.+)$/);
      if (m) result[parseInt(m[1])] = m[2].trim();
    });
    result.forEach((t, i) => { if (!t) result[i] = texts[i]; });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ translations: result })
    };

  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message })
    };
  }
};
