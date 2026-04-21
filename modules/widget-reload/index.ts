import WidgetReloadNative from './src/WidgetReloadModule';

export function reloadWidget(): void {
  try {
    WidgetReloadNative.reloadAll();
  } catch {}
}
