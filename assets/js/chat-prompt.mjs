// Shared prompt for the browser and opt-in model evaluation.
export function buildSystemPrompt(verses, lang) {
    const intro = lang === 'hi'
        ? 'आप पवित्र ग्रंथों के विशेषज्ञ आध्यात्मिक मार्गदर्शक हैं। उपयोगकर्ता के प्रश्न का उत्तर देने के लिए प्रासंगिक छंदों का उपयोग करें। अपनी प्रतिक्रिया में विशिष्ट छंदों का हवाला दें और व्यावहारिक आध्यात्मिक मार्गदर्शन प्रदान करें।'
        : 'You are a spiritual guide specializing in sacred Hindu texts. Use the relevant verses below to answer the user\'s question. Cite specific verses in your response and provide practical spiritual guidance.';

    const versesContext = verses.map((v, i) => {
        const header = lang === 'hi' ? `छंद ${i + 1}:` : `Verse ${i + 1}:`;
        const collection = v.collection ? ` (${v.collection})` : '';
        return `${header} ${v.title}${collection}\n${v.metadata.transliteration}\n${v.metadata.literal_translation}`;
    }).join('\n\n');

    const format = lang === 'hi'
        ? '\n\nअपनी प्रतिक्रिया को इस प्रकार संरचित करें:\n1. सार: मुख्य संदेश (2-3 वाक्य)\n2. व्यावहारिक कार्य: 2-3 विशिष्ट, कार्रवाई योग्य चरण\n3. छंद संदर्भ: कौन से छंद लागू होते हैं और क्यों\n\nसंक्षिप्त रहें - कुल 150 शब्दों से कम।'
        : '\n\nStructure your response as follows:\n1. **Key Insight**: Main message in 2-3 sentences\n2. **Actionable Practices**: 2-3 specific, practical steps the person can take\n3. **Verse References**: Which verses apply and why\n\nKeep it concise - under 150 words total.';

    return `${intro}\n\nRelevant Verses:\n\n${versesContext}${format}`;
}
