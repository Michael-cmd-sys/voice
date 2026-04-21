import { useAtomValue } from 'jotai';
import { Redirect } from 'expo-router';
import { LibraryScreen } from '@/features/library/LibraryScreen';
import { onboardingDoneAtom } from '@/lib/atoms';

export default function LibraryRoute() {
  const onboardingDone = useAtomValue(onboardingDoneAtom);

  if (!onboardingDone) return <Redirect href={'/onboarding' as any} />;
  return <LibraryScreen />;
}
