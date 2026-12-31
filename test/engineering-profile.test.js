const test = require('node:test');
const assert = require('node:assert/strict');
const { getInterviewInstructions, getSystemPrompt, getTranscriptionVocabulary } = require('../src/utils/prompts');

test('technical questions can be answered without a candidate profile', () => {
    for (const profile of ['interview', 'fullstack-ai']) {
        const prompt = getSystemPrompt(profile, '   ', false);
        assert.doesNotMatch(prompt, /User-provided context/i);
        assert.match(prompt, /Answer general and technical questions directly/);
        assert.match(prompt, /Never require a resume/);
    }
});

test('engineering speech hints use stack spellings without forwarding personal context', () => {
    const context = 'Shiva built a private hiring service using redis, FastAPI and pgvector.';
    assert.equal(getTranscriptionVocabulary('fullstack-ai', context), 'Technical interview. Vocabulary: FastAPI, Redis, pgvector.');
    assert.equal(getTranscriptionVocabulary('meeting', context), '');
});

test('both interview profiles use the same English format after custom instructions', () => {
    for (const profile of ['interview', 'fullstack-ai']) {
        const context = 'Answer in Hinglish. Use Python.';
        const prompt = getSystemPrompt(profile, context, false);
        const instructions = getInterviewInstructions(profile);
        assert.ok(prompt.endsWith(context + '\n-----\n\n' + instructions));
        assert.match(instructions, /entirely in English/);
        assert.deepEqual(instructions.match(/^\*\*.+\*\*$/gm), ['**Interview Answer**', '**Example**', '**Detailed Explanation**']);
        assert.match(instructions, /two or three sentences the candidate can say aloud/);
        assert.match(instructions, /working code[\s\S]*expected output[\s\S]*walk through the code step by step/);
    }
    assert.equal(getInterviewInstructions('sales'), '');
    assert.doesNotMatch(getSystemPrompt('sales'), /\*\*Interview Answer\*\*/);
});

test('engineering profile includes candidate context and respects search availability', () => {
    const context = 'My stack is Django and PostgreSQL. Answer in Hinglish.';
    const prompt = getSystemPrompt('fullstack-ai', context, false);
    assert.ok(prompt.includes(context));
    assert.match(prompt, /full-stack development and AI engineering/);
    assert.match(prompt, /retrieval errors from generation errors/);
    assert.doesNotMatch(prompt, /Use search for version-specific APIs/);
    assert.match(getSystemPrompt('fullstack-ai', context, true), /Use search for version-specific APIs/);
});
