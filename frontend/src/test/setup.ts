import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

// Node 25 exposes a built-in global `localStorage` stub that lacks standard Storage methods
// unless `--localstorage-file` is passed, which overrides jsdom's implementation in Vitest.
if (typeof window !== "undefined" && typeof window.localStorage?.clear !== "function") {
  const stores = new WeakMap<object, Map<string, string>>();
  const getStore = (target: object): Map<string, string> => {
    let map = stores.get(target);
    if (!map) {
      map = new Map<string, string>();
      stores.set(target, map);
    }
    return map;
  };

  class MemoryStorage implements Storage {
    get length(): number {
      return getStore(this).size;
    }
    clear(): void {
      getStore(this).clear();
    }
    getItem(key: string): string | null {
      return getStore(this).get(String(key)) ?? null;
    }
    key(index: number): string | null {
      return Array.from(getStore(this).keys())[index] ?? null;
    }
    removeItem(key: string): void {
      getStore(this).delete(String(key));
    }
    setItem(key: string, value: string): void {
      getStore(this).set(String(key), String(value));
    }
  }

  Object.defineProperty(globalThis, "Storage", {
    configurable: true,
    writable: true,
    value: MemoryStorage,
  });

  const storage = new MemoryStorage();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    writable: true,
    value: storage,
  });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: storage,
  });
}

// jsdom does not implement HTMLDialogElement.showModal / close natively in all versions.
if (typeof HTMLDialogElement !== "undefined") {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close(
      this: HTMLDialogElement,
      returnValue?: string,
    ) {
      if (returnValue !== undefined) {
        this.returnValue = returnValue;
      }
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  }
}
