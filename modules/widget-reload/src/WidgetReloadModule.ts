import { NativeModule, requireNativeModule } from 'expo';

declare class WidgetReloadModule extends NativeModule<{}> {
  reloadAll(): void;
}

export default requireNativeModule<WidgetReloadModule>('WidgetReload');
