/**
 * The few extension APIs Fathom uses, typed by hand so the repo needs no @types/chrome. Chrome
 * and Edge both provide them on the `chrome` global.
 */
declare namespace chrome {
  namespace runtime {
    interface MessageSender {
      tab?: { id?: number; url?: string };
    }
    const onMessage: {
      addListener(cb: (message: unknown, sender: MessageSender, sendResponse: (response: unknown) => void) => boolean | void): void;
    };
    function sendMessage<T = unknown>(message: unknown): Promise<T>;
    function getURL(path: string): string;
  }
  namespace tabs {
    interface Tab {
      id?: number;
      url?: string;
    }
    function query(q: { active: boolean; currentWindow: boolean }): Promise<Tab[]>;
    function create(p: { url: string }): Promise<Tab>;
  }
  namespace storage {
    interface Area {
      get(keys: string | string[]): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    }
    const local: Area;
    const onChanged: {
      addListener(cb: (changes: Record<string, { newValue?: unknown }>, area: string) => void): void;
    };
  }
}
