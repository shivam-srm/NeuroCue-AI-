async function readStreamingResponse(response, onText) {
    const decoder = new TextDecoder();
    let pending = '';
    let text = '';

    function consume(line) {
        if (!line.startsWith('data:')) return;
        const data = line.slice(5).trim();
        if (!data) return;
        if (data === '[DONE]') return true;
        const event = JSON.parse(data);
        if (event.error) throw new Error(event.error.message || 'Chat stream failed');
        const token = event.choices?.[0]?.delta?.content;
        if (typeof token === 'string' && token) {
            text += token;
            onText(text);
        }
    }

    for await (const chunk of response.body) {
        pending += decoder.decode(chunk, { stream: true });
        const lines = pending.split('\n');
        pending = lines.pop();
        for (const line of lines) {
            if (consume(line)) return text;
        }
    }
    consume(pending + decoder.decode());
    return text;
}

module.exports = { readStreamingResponse };
