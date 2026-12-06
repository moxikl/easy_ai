# Estimating electricity for text inference

EasyAI uses a reference scenario for uncached text inference. It counts draft tokens with the GPT-4o tokenizer. A supplied reply length takes precedence over the task classifier’s rough output-to-input ratio. This covers the draft and one reply. The app cannot observe the model, batching, caching, chat history or hidden reasoning used by another service.

| Term | Derivation | Estimate |
| --- | --- | --- |
| Output | 0.3 Wh / 500 output tokens, with negligible input | 0.60 Wh per 1,000 tokens |
| Input | (2.4 Wh − 0.3 Wh) / 10,000 input tokens, holding output at 500 | 0.21 Wh per 1,000 tokens |

Multiply each token count by its rate and add the two terms. Convert Wh to joules by multiplying by 3,600. The linear input term is EasyAI’s approximation of two modeled GPT-4o workloads. It underestimates the source’s roughly 40 Wh scenario at 100,000 input tokens because the cost of attention grows with context length. Aggregating the terms over many ordinary requests is different from treating the same tokens as one long prompt. [Epoch AI methodology and appendix (2025)](https://epoch.ai/gradient-updates/how-much-energy-does-chatgpt-use)

Google measured 0.24 Wh for the median Gemini Apps text prompt in May 2025, including host machines, idle capacity and facility overhead. This provides a separate point of reference for scale. [Google production study, table 2](https://arxiv.org/html/2508.15734v1)

For historical search equivalents, divide Wh by 0.3. Google published this average in January 2009, including indexing. It provides no estimate for today’s AI-assisted searches. [Powering a Google search](https://googleblog.blogspot.com/2009/01/powering-google-search.html)
