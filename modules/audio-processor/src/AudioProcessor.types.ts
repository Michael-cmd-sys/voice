export interface AudioProcessorModuleEvents {
  [key: string]: (params: unknown) => void;
}
