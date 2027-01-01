import { html } from '../../assets/lit-core-2.7.4.min.js';

// Older preferences stored font sizes as names such as "medium".
export function responseFontSize(value) {
    return Math.min(32, Math.max(12, Math.round(Number(value) || 15)));
}

export const profiles = [
    { value: 'interview', name: 'Job Interview' },
    { value: 'fullstack-ai', name: 'Full-stack & AI Engineer' },
    { value: 'sales', name: 'Sales Call' },
    { value: 'meeting', name: 'Business Meeting' },
    { value: 'presentation', name: 'Presentation' },
    { value: 'negotiation', name: 'Negotiation' },
    { value: 'exam', name: 'Exam Assistant' },
];

export const languages = [
    { value: 'en-US', name: 'English (US)' },
    { value: 'en-GB', name: 'English (UK)' },
    { value: 'en-AU', name: 'English (Australia)' },
    { value: 'en-IN', name: 'English (India)' },
    { value: 'de-DE', name: 'German (Germany)' },
    { value: 'es-US', name: 'Spanish (US)' },
    { value: 'es-ES', name: 'Spanish (Spain)' },
    { value: 'fr-FR', name: 'French (France)' },
    { value: 'fr-CA', name: 'French (Canada)' },
    { value: 'hi-IN', name: 'Hindi (India)' },
    { value: 'pt-BR', name: 'Portuguese (Brazil)' },
    { value: 'ar-XA', name: 'Arabic (Generic)' },
    { value: 'id-ID', name: 'Indonesian (Indonesia)' },
    { value: 'it-IT', name: 'Italian (Italy)' },
    { value: 'ja-JP', name: 'Japanese (Japan)' },
    { value: 'tr-TR', name: 'Turkish (Turkey)' },
    { value: 'vi-VN', name: 'Vietnamese (Vietnam)' },
    { value: 'bn-IN', name: 'Bengali (India)' },
    { value: 'gu-IN', name: 'Gujarati (India)' },
    { value: 'kn-IN', name: 'Kannada (India)' },
    { value: 'ml-IN', name: 'Malayalam (India)' },
    { value: 'mr-IN', name: 'Marathi (India)' },
    { value: 'ta-IN', name: 'Tamil (India)' },
    { value: 'te-IN', name: 'Telugu (India)' },
    { value: 'nl-NL', name: 'Dutch (Netherlands)' },
    { value: 'ko-KR', name: 'Korean (South Korea)' },
    { value: 'cmn-CN', name: 'Mandarin Chinese (China)' },
    { value: 'pl-PL', name: 'Polish (Poland)' },
    { value: 'ru-RU', name: 'Russian (Russia)' },
    { value: 'th-TH', name: 'Thai (Thailand)' },
];

export const audioInputs = [
    { value: 'speaker_only', name: 'Speaker only' },
    { value: 'mic_only', name: 'Microphone only' },
    { value: 'both', name: 'Speaker & microphone' },
];

const paths = {
    main: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
    'ai-customize': 'M10 4q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8ZM19 2v6m-3-3h6m-3 12v4m-2-2h4',
    history: 'M3 4v5h5M3 9a9 9 0 1 1 .4 7M12 7v5l3.5 2',
    customize: 'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    feedback: 'M21 14a4 4 0 0 1-4 4H9l-6 3V8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4zM8 9h8m-8 4h5',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4.4 2.65Q12 12.5 12 14m0 3h.01',
    close: 'M6 6l12 12M18 6 6 18', minimize: 'M5 12h14', expand: 'M5 5h14v14H5z',
    next: 'm9 6 6 6-6 6', down: 'm6 9 6 6 6-6', back: 'M20 12H4m7-7-7 7 7 7',
    check: 'm5 12 4 4L19 6', external: 'M6 18 18 6M7 6h11v11',
    model: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
    speech: 'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
    speaker: 'M3 9h4l5-4v14l-5-4H3zm13-1q4 4 0 8m3-11q6 7 0 14',
    globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
    screen: 'M3 4h18v13H3zm5 17h8m-4-4v4',
    interview: 'M3 7h18v13H3zm5 0V4h8v3M3 11q9 5 18 0m-9 1v3',
    'fullstack-ai': 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
    sales: 'M3 17l6-6 4 4 8-9M14 6h7v7',
    meeting: 'M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm3-3q6 3 0 7m1 3q4 1 4 6',
    presentation: 'M3 4h18v12H3zm4 17 5-5 5 5m-9-9V9m4 3V7m4 5v-2',
    negotiation: 'M12 3v18m-4 0h8M3 7l18-2M6 7l-4 8a5 5 0 0 0 8 0L6 7Zm12-1-4 8a5 5 0 0 0 8 0l-4-8Z',
    exam: 'm2 9 10-5 10 5-10 5-10-5Zm4 2v6q6 5 12 0v-6m4-2v7',
    pen: 'm4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5Zm10-10 4 4',
    resume: 'M5 2h10l5 5v15H5zM14 2v6h6M9 12h7M9 16h5',
    upload: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
    plus: 'M12 4v16M4 12h16',
};

export function icon(name, size = 18) {
    return html`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
