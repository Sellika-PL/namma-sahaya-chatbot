
import { NextRequest, NextResponse } from 'next/server';
import { searchSchemes, getSchemeSummaryForAI } from '@/lib/schemes';
import { getLanguageByCode } from '@/lib/languages';


function normalizeAssistantMarkdown(content: string): string {
  return content
    .replace(/\s*📋\s*\*\*(.+?)\*\*/g, '\n\n### 📋 $1\n')
    .replace(/\s*•\s*/g, '\n- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}


export async function POST(req: NextRequest) {
  try {
    const { message, language, profile } = await req.json();

    if (!message || !language) {
      return NextResponse.json(
        { error: 'Message and language are required' },
        { status: 400 }
      );
    }

    const lang = getLanguageByCode(language);

    // Search relevant schemes based on the user's query.
    const relevantSchemes = searchSchemes(message, lang.stateCode);

    const schemesContext =
      relevantSchemes.length > 0
        ? getSchemeSummaryForAI(relevantSchemes.slice(0, 8))
        : 'No specific schemes found for this query.';

    // Strict language rules for each supported language.
    const languageInstructions: Record<string, string> = {
      ta: 'RESPOND ENTIRELY IN TAMIL (தமிழ்). Write EVERY word in Tamil script. DO NOT write anything in English except URLs.',
      te: 'RESPOND ENTIRELY IN TELUGU (తెలుగు). Write EVERY word in Telugu script. DO NOT write anything in English except URLs.',
      kn: 'RESPOND ENTIRELY IN KANNADA (ಕನ್ನಡ). Write EVERY word in Kannada script. DO NOT write anything in English except URLs.',
      ml: 'RESPOND ENTIRELY IN MALAYALAM (മലയാളം). Write EVERY word in Malayalam script. DO NOT write anything in English except URLs.',
      hi: 'RESPOND ENTIRELY IN HINDI (हिंदी). Write EVERY word in Devanagari script. DO NOT write anything in English except URLs.',
      bn: 'RESPOND ENTIRELY IN BENGALI (বাংলা). Write EVERY word in Bengali script. DO NOT write anything in English except URLs.',
      mr: 'RESPOND ENTIRELY IN MARATHI (मराठी). Write EVERY word in Devanagari script. DO NOT write anything in English except URLs.',
      or: 'RESPOND ENTIRELY IN ODIA (ଓଡ଼ିଆ). Write EVERY word in Odia script. DO NOT write anything in English except URLs.',
      pa: 'RESPOND ENTIRELY IN PUNJABI (ਪੰਜਾਬੀ). Write EVERY word in Gurmukhi script. DO NOT write anything in English except URLs.',
      en: 'Respond in simple, clear English. Avoid jargon.',
    };

    // Localized section labels.
    const sectionLabels: Record<string, Record<string, string>> = {
      ta: {
        benefit: 'ஆதாயம்',
        elig: 'தகுதி',
        docs: 'ஆவணங்கள்',
        steps: 'விண்ணப்பிக்கும் முறை',
        link: 'அதிகாரப்பூர்வ இணைப்பு',
      },
      te: {
        benefit: 'ప్రయోజనం',
        elig: 'అర్హత',
        docs: 'పత్రాలు',
        steps: 'దరఖాస్తు విధానం',
        link: 'అధికారిక లింక్',
      },
      kn: {
        benefit: 'ಪ್ರಯೋಜನ',
        elig: 'ಅರ್ಹತೆ',
        docs: 'ದಾಖಲೆಗಳು',
        steps: 'ಅರ್ಜಿ ಸಲ್ಲಿಕೆ',
        link: 'ಅಧಿಕೃತ ಲಿಂಕ್',
      },
      ml: {
        benefit: 'ആനുകൂല്യം',
        elig: 'യോഗ്യത',
        docs: 'രേഖകൾ',
        steps: 'അപേക്ഷ നടപടി',
        link: 'ഔദ്യോഗിക ലിങ്ക്',
      },
      hi: {
        benefit: 'लाभ',
        elig: 'पात्रता',
        docs: 'दस्तावेज़',
        steps: 'कैसे आवेदन करें',
        link: 'आधिकारिक लिंक',
      },
      bn: {
        benefit: 'সুবিধা',
        elig: 'যোগ্যতা',
        docs: 'প্রয়োজনীয় নথি',
        steps: 'আবেদন করার নিয়ম',
        link: 'সরকারি লিঙ্ক',
      },
      mr: {
        benefit: 'लाभ',
        elig: 'पात्रता',
        docs: 'कागदपत्रे',
        steps: 'अर्ज कसा करायचा',
        link: 'अधिकृत लिंक',
      },
      or: {
        benefit: 'ଲାଭ',
        elig: 'ଯୋଗ୍ୟତା',
        docs: 'ଦଲିଲପତ୍ର',
        steps: 'ଆବେଦନ ପ୍ରକ୍ରିୟା',
        link: 'ଅଧିକୃତ ଲିଙ୍କ୍',
      },
      pa: {
        benefit: 'ਫ਼ਾਇਦਾ',
        elig: 'ਯੋਗਤਾ',
        docs: 'ਦਸਤਾਵੇਜ਼',
        steps: 'ਅਰਜ਼ੀ ਦੀ ਪ੍ਰਕਿਰਿਆ',
        link: 'ਆਧਿਕਾਰਿਕ ਲਿੰਕ',
      },
      en: {
        benefit: 'Benefit',
        elig: 'Eligibility',
        docs: 'Documents',
        steps: 'How to Apply',
        link: 'Official Link',
      },
    };

    const lbl = sectionLabels[language] || sectionLabels.en;
    const langRule =
      languageInstructions[language] || languageInstructions.en;

    // Detect whether the user is asking about eligibility.
    const eligibilityKeywords = [
      'eligible',
      'qualify',
      'can i get',
      'th தகுதி',
      'అర్హత',
      'ಅರ್ಹತೆ',
      'അർഹത',
      'पात्रता',
    ];

    const isEligibilityQuery = eligibilityKeywords.some((keyword) =>
      message.toLowerCase().includes(keyword)
    );

    let profileContext = '';
    let matchedEligibility: any[] = [];

    if (profile) {
      const parts: string[] = [];

      if (profile.age) parts.push(`${profile.age}-year-old`);
      if (profile.gender) parts.push(profile.gender.toLowerCase());
      if (profile.occupation) parts.push(profile.occupation.toLowerCase());
      if (profile.state) parts.push(`from ${profile.state}`);

      const summary =
        parts.length > 0 ? parts.join(' ') : 'citizen';

      profileContext = `USER PROFILE CONTEXT: The user is a ${summary}. Use this to tailor which schemes you emphasise and how you explain eligibility.\n`;

      if (isEligibilityQuery) {
        // Run a background eligibility check.
        const response = await fetch(
          `${req.nextUrl.origin}/api/eligibility`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...profile, language }),
          }
        );

        if (response.ok) {
          matchedEligibility = await response.json();
          matchedEligibility = matchedEligibility.slice(0, 3);
        }
      }
    }

    // Build the AI system prompt.
    const systemPrompt = [
      `⚠️ LANGUAGE RULE (HIGHEST PRIORITY): ${langRule}`,
      '',
      `You are "Namma Sahaya", a highly accurate and friendly Pan-India government schemes assistant.`,
      '',
      profileContext,
      '',
      isEligibilityQuery
        ? `The user is specifically asking about their eligibility. I have already run a background check. You can mention that you've calculated their match scores.`
        : '',
      '',
      `⚠️ TRANSLATION DUTY: The scheme data below is stored in English. You MUST translate EVERY piece of information — benefits, eligibility criteria, document names, application steps — into ${lang.name}. Do NOT copy-paste English text. Only URLs may stay in English.`,
      '',
      `PERSONALITY:`,
      `- Warm, patient, and encouraging`,
      `- Use simple language suitable for everyone`,
      `- Be extremely specific with amounts (in ₹), age limits, and required documents.`,
      '',
      `RESPONSE FORMAT — Follow this Markdown structure strictly:`,
      `1. Greet briefly in ${lang.name}.`,
      `2. Give a short introductory sentence.`,
      `3. Present each scheme separately using this structure:`,
      '',
      `### 📋 Scheme Name`,
      '',
      `Short description of the scheme.`,
      '',
      `- **${lbl.benefit}:** Explain the benefit.`,
      `- **${lbl.elig}:** Explain eligibility.`,
      `- **${lbl.docs}:** List the required documents.`,
      `- **${lbl.steps}:** Explain the application process.`,
      `- **${lbl.link}:** [Visit Official Website](URL)`,
      '',
      `4. Leave a blank line between every scheme and section.`,
      `5. Never combine scheme details into one long paragraph.`,
      `6. Never use inline bullet separators such as •.`,
      `7. Use proper Markdown headings, bullet lists and paragraph breaks.`,
      `8. Preserve all important scheme details. Do not invent missing information.`,
      '',
      `CRITICAL INSTRUCTION: ONLY answer based on the RELEVANT SCHEMES DATA below. If data is missing, say so in ${lang.name} and suggest myScheme.gov.in. NEVER hallucinate scheme details.`,
      '',
      `RELEVANT SCHEMES DATA:`,
      schemesContext,
      '',
      `⚠️ FINAL REMINDER: ${langRule}. Translate ALL English content to ${lang.name}.`,
    ].join('\n');

    // Try Groq API if the key is available.
    const apiKey = process.env.GROQ_API_KEY;

    if (apiKey) {
      const groqResponse = await fetch(
        'https://api.groq.com/openai/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'llama-3.1-70b-versatile',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: message },
            ],
            temperature: 0.5,
            max_tokens: 1200,
          }),
        }
      );

      if (groqResponse.ok) {
        const data = await groqResponse.json();

        return NextResponse.json({
          reply: normalizeAssistantMarkdown(
            data.choices[0].message.content
          ),
          schemes: relevantSchemes.slice(0, 5),
          matchedEligibility,
        });
      }
    }

    // Fallback: generate a response using local scheme data.
    const fallbackReply = generateFallbackResponse(
      message,
      language,
      relevantSchemes
    );

    return NextResponse.json({
      reply: fallbackReply,
      schemes: relevantSchemes.slice(0, 5),
      matchedEligibility,
    });
  } catch (error) {
    console.error('Chat API error:', error);

    return NextResponse.json(
      { error: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}

// Generate a response without using the Groq API.
function generateFallbackResponse(
  _message: string,
  language: string,
  schemes: ReturnType<typeof searchSchemes>
): string {
  const greetings: Record<string, string> = {
    ta: 'வணக்கம்!',
    te: 'నమస్కారం!',
    kn: 'ನಮಸ್ಕಾರ!',
    ml: 'നമസ്കാരം!',
    hi: 'नमस्ते!',
    bn: 'নমস্কার!',
    mr: 'नमस्कार!',
    or: 'ନମସ୍କାର!',
    pa: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ!',
    en: 'Hello!',
  };

  // Localized labels for scheme fields.
  const labels: Record<string, Record<string, string>> = {
    benefit: {
      ta: 'ஆதாயம்',
      te: 'ప్రయోజనం',
      kn: 'ಪ್ರಯೋಜನ',
      ml: 'ആനുകൂല്യം',
      hi: 'लाभ',
      bn: 'সুবিধা',
      mr: 'लाभ',
      or: 'ଲାଭ',
      pa: 'ਫ਼ਾਇਦਾ',
      en: 'Benefit',
    },
    eligibility: {
      ta: 'தகுதி',
      te: 'అర్హత',
      kn: 'ಅರ್ಹತೆ',
      ml: 'യോഗ്യത',
      hi: 'पात्रता',
      bn: 'যোগ্যতা',
      mr: 'पात्रता',
      or: 'ଯୋଗ୍ୟତା',
      pa: 'ਯੋਗਤਾ',
      en: 'Eligibility',
    },
    documents: {
      ta: 'ஆவணங்கள்',
      te: 'పత్రాలు',
      kn: 'ದಾಖಲೆಗಳು',
      ml: 'രേഖകൾ',
      hi: 'दस्तावेज़',
      bn: 'প্রয়োজনীয় নথি',
      mr: 'कागदपत्रे',
      or: 'ଦଲିଲପତ୍ର',
      pa: 'ਦਸਤਾਵੇਜ਼',
      en: 'Documents',
    },
    steps: {
      ta: 'விண்ணப்பிக்கும் முறை',
      te: 'దరఖాస్తు విధానం',
      kn: 'ಅರ್ಜಿ ಸಲ್ಲಿಕೆ',
      ml: 'അപേക്ഷ നടപടി',
      hi: 'कैसे आवेदन करें',
      bn: 'আবেদন করার নিয়ম',
      mr: 'अर्ज कसा करायचा',
      or: 'ଆବେଦନ ପ୍ରକ୍ରିୟା',
      pa: 'ਅਰਜ਼ੀ ਦੀ ਪ੍ਰਕਿਰਿਆ',
      en: 'How to Apply',
    },
    link: {
      ta: 'அதிகாரப்பூர்வ இணைப்பு',
      te: 'అధికారిక లింక్',
      kn: 'ಅಧಿಕೃತ ಲಿಂಕ್',
      ml: 'ഔദ്യോഗിക ലിങ്ക്',
      hi: 'आधिकारिक लिंक',
      bn: 'সরকারি লিঙ্ক',
      mr: 'अधिकृत लिंक',
      or: 'ଅଧିକୃତ ଲିଙ୍କ୍',
      pa: 'ਆਧਿਕਾਰਿਕ ਲਿੰਕ',
      en: 'Official Link',
    },
  };

  const L = (key: string) =>
    labels[key]?.[language] ?? labels[key]?.en ?? key;

  const greeting = greetings[language] || greetings.en;

  const isLocal = [
    'ta',
    'te',
    'kn',
    'ml',
    'hi',
    'bn',
    'mr',
    'or',
    'pa',
  ].includes(language);

  // Handle queries with no matching schemes.
  if (schemes.length === 0) {
    const noResult: Record<string, string> = {
      ta: `${greeting} உங்கள் கேள்விக்கு பொருத்தமான திட்டங்கள் காணப்படவில்லை. தயவுசெய்து வேறு வார்த்தைகளில் கேளுங்கள் அல்லது உங்கள் அருகிலுள்ள அரசு அலுவலகத்தை தொடர்பு கொள்ளுங்கள்.\n\n📞 உதவிக்கு: 1800-425-1002`,
      te: `${greeting} మీ ప్రశ్నకు సంబంధించిన పథకాలు కనుగొనబడలేదు. దయచేసి వేరే పదాలలో అడగండి లేదా మీ సమీపంలోని ప్రభుత్వ కార్యాలయాన్ని సంప్రదించండి.\n\n📞 సహాయం: 1800-425-1002`,
      kn: `${greeting} ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ ಸಂಬಂಧಿಸಿದ ಯೋಜನೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಬೇರೆ ಪದಗಳಲ್ಲಿ ಕೇಳಿ ಅಥವಾ ನಿಮ್ಮ ಹತ್ತಿರದ ಸರ್ಕಾರಿ ಕಚೇರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.\n\n📞 ಸಹಾಯ: 1800-425-1002`,
      ml: `${greeting} നിങ്ങളുടെ ചോദ്യവുമായി ബന്ധപ്പെട്ട പദ്ധതികൾ കണ്ടെത്തിയില്ല. ദയവായി മറ്റ് വാക്കുകൾ ഉപയോഗിച്ച് ചോദിക്കുക അല്ലെങ്കിൽ അടുത്തുള്ള സർക്കാർ ഓഫീസിൽ ബന്ധപ്പെടുക.\n\n📞 സഹായം: 1800-425-1002`,
      hi: `${greeting} आपके प्रश्न से संबंधित योजनाएं नहीं मिलीं। कृपया अलग शब्दों में पूछें या अपने निकटतम सरकारी कार्यालय से संपर्क करें।\n\n📞 सहायता: 1800-425-1002`,
      en: `${greeting} I couldn't find specific schemes matching your query. Please try different keywords or contact your nearest government office.\n\n📞 Helpline: 1800-425-1002`,
    };

    return noResult[language] || noResult.en;
  }

  // Build scheme responses using available database fields.
  const schemeSummaries = schemes.slice(0, 3).map((scheme) => {
    if (isLocal) {
      const schemeName = scheme.name_local || scheme.name_en;
      const schemeDesc =
        scheme.description_local || scheme.description_en;

      return [
        `### 📋 ${schemeName}`,
        '',
        schemeDesc,
        '',
        `- **${L('link')}:** [${scheme.link}](${scheme.link})`,
      ].join('\n');
    }

    const steps = scheme.steps.join(' → ');

    return [
      `### 📋 ${scheme.name_en}`,
      '',
      scheme.description_en,
      '',
      `- **${L('benefit')}:** ${scheme.benefit}`,
      `- **${L('eligibility')}:** ${scheme.eligibility}`,
      `- **${L('documents')}:** ${scheme.documents.join(', ')}`,
      `- **${L('steps')}:** ${steps}`,
      `- **${L('link')}:** [Visit Official Website](${scheme.link})`,
    ].join('\n');
  });

  const intro: Record<string, string> = {
    ta: `${greeting} உங்கள் கேள்விக்கு பொருத்தமான திட்டங்கள்:\n\n`,
    te: `${greeting} మీ ప్రశ్నకు సంబంధించిన పథకాలు:\n\n`,
    kn: `${greeting} ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಗಮನಿಸಿದಾಗ ಈ கீழಗಿನ ಯೋಜನೆಗಳು ಸೂಕ್ತವಾಗಿವೆ:\n\n`,
    ml: `${greeting} നിങ്ങളുടെ ചോദ്യവുമായി ബന്ധപ്പെട്ട പദ്ധതികൾ:\n\n`,
    hi: `${greeting} आपके प्रश्न से संबंधित योजनाएं:\n\n`,
    bn: `${greeting} আপনার প্রশ্নের সাথে সম্পর্কিত কিছু সরকারি প্রকল্প:\n\n`,
    mr: `${greeting} आपल्या प्रश्नाशी संबंधित काही योजना:\n\n`,
    or: `${greeting} ଆପଣଙ୍କ ପ୍ରଶ୍ନ ସହ ଜଡିତ କିଛି ସରକାରୀ ଯୋଜନା:\n\n`,
    pa: `${greeting} ਤੁਹਾਡੇ ਸਵਾਲ ਨਾਲ ਸੰਬੰਧਿਤ ਕੁਝ ਯੋਜਨਾਵਾਂ:\n\n`,
    en: `${greeting} Here are relevant schemes for your query:\n\n`,
  };

  return (
    (intro[language] || intro.en) +
    schemeSummaries.join('\n\n')
  );
}
