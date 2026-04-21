import React, { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';
import { useSetAtom } from 'jotai';
import { useRouter } from 'expo-router';

import { onboardingDoneAtom, activeModelIdAtom } from '@/lib/atoms';
import { ModelId } from '@/lib/models';

import { WelcomeStep } from './steps/WelcomeStep';
import { FeaturesStep } from './steps/FeaturesStep';
import { PermissionsStep } from './steps/PermissionsStep';
import { NetworkStep } from './steps/NetworkStep';
import { ModelPickStep } from './steps/ModelPickStep';
import { DownloadStep } from './steps/DownloadStep';
import { ReadyStep } from './steps/ReadyStep';

type Step = 'welcome' | 'features' | 'permissions' | 'network' | 'model-pick' | 'download' | 'ready';

const STEPS: Step[] = ['welcome', 'features', 'permissions', 'network', 'model-pick', 'download', 'ready'];
const DOT_STEPS: Step[] = ['features', 'permissions', 'network', 'model-pick', 'download', 'ready'];

interface Colors {
  primary: string; bg: string; surface: string; textColor: string;
  textDim: string; muted: string; border: string; borderDim: string;
}

interface StepContentProps {
  step: Step;
  selectedModel: ModelId;
  setSelectedModel: (id: ModelId) => void;
  setStep: (s: Step) => void;
  onEnter: () => void;
  colors: Colors;
}

function StepContent({ step, selectedModel, setSelectedModel, setStep, onEnter, colors }: StepContentProps) {
  switch (step) {
    case 'welcome':
      return <WelcomeStep onNext={() => setStep('features')} {...colors} />;
    case 'features':
      return <FeaturesStep onNext={() => setStep('permissions')} {...colors} />;
    case 'permissions':
      return <PermissionsStep onNext={() => setStep('network')} {...colors} />;
    case 'network':
      return <NetworkStep onNext={() => setStep('model-pick')} {...colors} />;
    case 'model-pick':
      return (
        <ModelPickStep
          selected={selectedModel}
          onSelect={setSelectedModel}
          onNext={() => setStep('download')}
          {...colors}
        />
      );
    case 'download':
      return (
        <DownloadStep
          modelId={selectedModel}
          onDone={() => setStep('ready')}
          onCancel={() => setStep('model-pick')}
          {...colors}
        />
      );
    case 'ready':
      return <ReadyStep modelId={selectedModel} onEnter={onEnter} {...colors} />;
  }
}

export function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [step, setStep] = useState<Step>('welcome');
  const [selectedModel, setSelectedModel] = useState<ModelId>('base');
  const setOnboardingDone = useSetAtom(onboardingDoneAtom);
  const setActiveModel = useSetAtom(activeModelIdAtom);

  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const bg = (useCSSVariable('--color-background') as string) ?? '#000000';
  const surface = (useCSSVariable('--color-surface') as string) ?? '#0E0E0E';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const borderDim = (useCSSVariable('--color-border-dim') as string) ?? '#1A1A1A';

  const colors: Colors = { primary, bg, surface, textColor, textDim, muted, border, borderDim };

  const dotIndex = DOT_STEPS.indexOf(step);

  const handleEnter = () => {
    setActiveModel(selectedModel);
    setOnboardingDone(true);
    router.replace('/' as any);
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top }}>
      {/* Progress dots — hidden on welcome */}
      {step !== 'welcome' && (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 6,
            paddingTop: 16,
            paddingBottom: 4,
          }}
        >
          {DOT_STEPS.map((s, i) => (
            <View
              key={s}
              style={{
                width: i === dotIndex ? 20 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: i < dotIndex ? primary : i === dotIndex ? primary : border,
                opacity: i < dotIndex ? 0.4 : 1,
              }}
            />
          ))}
        </View>
      )}

      <Animated.View
        key={step}
        entering={FadeInRight.duration(260).springify()}
        exiting={FadeOutLeft.duration(200)}
        style={{ flex: 1 }}
      >
        <StepContent
          step={step}
          selectedModel={selectedModel}
          setSelectedModel={setSelectedModel}
          setStep={setStep}
          onEnter={handleEnter}
          colors={colors}
        />
      </Animated.View>

      <View style={{ height: insets.bottom }} />
    </View>
  );
}
