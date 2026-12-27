const { createChatApiSession } = require('./chat-api');

function createOpenRouterSession(options) {
    return createChatApiSession({
        ...options,
        baseUrl: 'https://openrouter.ai/api/v1/',
        providerName: 'OpenRouter',
        transcriptionModel: 'openai/whisper-1',
        isOpenRouter: true,
    });
}

module.exports = { createOpenRouterSession };
