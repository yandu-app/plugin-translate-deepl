import type { Plugin, TranslationAdapter } from '@yandu/types';

const TIMEOUT_MS = 15_000;

interface ConfigGetter {
  get<T>(key: string): T | undefined;
}

class DeepLTranslateAdapter implements TranslationAdapter {
  id = 'deepl';
  name = 'DeepL';
  supportsStreaming = false;
  maxTextLength = 30000;

  constructor(private config: ConfigGetter) {}

  async translate(
    text: string,
    targetLanguage: string,
    _options?: { baseUrl?: string }
  ): Promise<string> {
    if (!text.trim()) return text;

    const apiKey = this.config.get<string>('translation.deeplApiKey');
    if (!apiKey) {
      throw new Error('DeepL API key not configured');
    }

    const lang = targetLanguage === 'zh-CN' || targetLanguage === 'zh-Hans'
      ? 'ZH'
      : targetLanguage === 'zh-TW' || targetLanguage === 'zh-Hant'
        ? 'ZH'
        : targetLanguage.toUpperCase();

    const isFree = apiKey.endsWith(':fx');
    const baseUrl = isFree
      ? 'https://api-free.deepl.com/v2/translate'
      : 'https://api.deepl.com/v2/translate';

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const res = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'authorization': `DeepL-Auth-Key ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          text: [text],
          target_lang: lang,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`DeepL API error (${res.status}): ${body}`);
      }

      const data = await res.json() as { translations: Array<{ text: string }> };
      const translated = data.translations?.[0]?.text;
      if (!translated) {
        throw new Error('DeepL returned empty translation');
      }

      return translated;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export default {
  name: '@yandu/plugin-translate-deepl',
  version: '1.0.0',
  register(system) {
    const adapter = new DeepLTranslateAdapter(system.config);
    system.capabilities.register(
      { type: 'translation', id: adapter.id, name: adapter.name },
      adapter
    );
  },
} satisfies Plugin;
