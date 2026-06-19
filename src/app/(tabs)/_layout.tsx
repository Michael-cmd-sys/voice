import { NativeTabs, NativeTabTrigger } from "expo-router/build/native-tabs";
import { NativeTabsTriggerIcon, NativeTabsTriggerLabel } from "expo-router/build/native-tabs/common/elements";


export default function TabLayout() {
  return (
    <NativeTabs>
      <NativeTabTrigger name="index">
        <NativeTabsTriggerLabel>Home</NativeTabsTriggerLabel>
        <NativeTabsTriggerIcon></NativeTabsTriggerIcon>
      </NativeTabTrigger>
      <NativeTabTrigger name="settings">
        <NativeTabsTriggerLabel>Settings</NativeTabsTriggerLabel>
        <NativeTabsTriggerIcon></NativeTabsTriggerIcon>
      </NativeTabTrigger>
    </NativeTabs>
  );
}
