/** Design-system / marketing blocks — import from `@strut/ui-web/showcase`, not the root barrel. */

export {
  ChatMessage,
  type ChatMessageProps,
  CitationChip,
  type CitationChipProps,
  ConfidenceMeter,
  type ConfidenceMeterProps,
  PromptInput,
  type PromptInputProps,
  type PromptSuggestionItem,
  PromptSuggestions,
  type PromptSuggestionsProps,
  StreamingText,
  type StreamingTextProps,
  ThinkingIndicator,
  type ThinkingIndicatorProps,
  ToolCallCard,
  type ToolCallCardProps,
} from "./ai/ai-blocks";
export {
  Blockquote,
  type BlockquoteProps,
  Callout,
  type CalloutProps,
  ChangelogEntry,
  type ChangelogEntryProps,
  DefinitionList,
  type DefinitionListProps,
  FigureCaption,
  type FigureCaptionProps,
  FootnoteRef,
  type FootnoteRefProps,
  InlineCode,
  type InlineCodeProps,
  MarkHighlight,
  type MarkHighlightProps,
  ProseContainer,
  type ProseContainerProps,
  ReadingTime,
  type ReadingTimeProps,
} from "./editorial/editorial";
export {
  CalendarGrid,
  type CalendarGridProps,
} from "./effects/CalendarGrid";
export {
  ColorPicker,
  type ColorPickerProps,
} from "./effects/ColorPicker";
export {
  ConcentricFrame,
  ConcentricInner,
} from "./effects/Concentric";
export {
  type CurrencyCode,
  CurrencyInput,
  type CurrencyInputProps,
} from "./effects/CurrencyInput";
export {
  DatePicker,
  type DatePickerProps,
} from "./effects/DatePicker";
export {
  DitherBackground,
  type DitherBackgroundProps,
} from "./effects/DitherBackground";
export {
  DotMatrixLoader,
  type DotMatrixLoaderProps,
} from "./effects/DotMatrixLoader";
export {
  FileDropzone,
  type FileDropzoneProps,
} from "./effects/FileDropzone";
export {
  LiquidGlass,
  type LiquidGlassProps,
} from "./effects/LiquidGlass";
export { Meter, type MeterProps } from "./effects/Meter";
export {
  MultiSelect,
  type MultiSelectProps,
} from "./effects/MultiSelect";
export {
  PasswordInput,
  type PasswordInputProps,
} from "./effects/PasswordInput";
export {
  PhoneInput,
  type PhoneInputProps,
} from "./effects/PhoneInput";
export {
  RangeSlider,
  type RangeSliderProps,
} from "./effects/RangeSlider";
export { Rating, type RatingProps } from "./effects/Rating";
export {
  Sparkline,
  type SparklineProps,
} from "./effects/Sparkline";
export {
  SquircleIcon,
  type SquircleIconProps,
  type SquircleTone,
} from "./effects/SquircleIcon";
export {
  StatRing,
  type StatRingProps,
} from "./effects/StatRing";
export { TagInput, type TagInputProps } from "./effects/TagInput";
export {
  TimePicker,
  type TimePickerProps,
} from "./effects/TimePicker";
export { TrendChip, type TrendChipProps } from "./effects/TrendChip";
export {
  ANTI_SLOP_RULES,
  COLOR_SPECIMENS,
  type ColorSpecimen,
  GRADIENT_PRESETS,
  type GradientPreset,
  TYPOGRAPHY_SPECIMENS,
  type TypographySpecimen,
} from "./foundations-catalog";
export {
  ChipSelect,
  type ChipSelectOption,
  type ChipSelectProps,
  CreditCardInput,
  type CreditCardInputProps,
  DurationInput,
  type DurationInputProps,
  type DurationValue,
  StepperInput,
  type StepperInputProps,
} from "./inputs/PickerInputs";
export {
  CronInput,
  type CronInputProps,
  PinGrid,
  type PinGridProps,
  SecretField,
  type SecretFieldProps,
  SlugInput,
  type SlugInputProps,
  UrlInput,
  type UrlInputProps,
} from "./inputs/StructuredInputs";
export {
  BentoCard,
  type BentoCardProps,
  BentoGrid,
} from "./motion/BentoGrid";
export { TextReveal, type TextRevealProps } from "./motion/TextReveal";
export {
  Accordion,
  type AccordionItem,
  type AccordionProps,
} from "./primitives/Accordion";
export {
  Collapsible,
  type CollapsibleProps,
} from "./primitives/Collapsible";
export {
  Combobox,
  type ComboboxProps,
} from "./primitives/Combobox";
export {
  Drawer,
  type DrawerProps,
  type DrawerSide,
} from "./primitives/Drawer";
export { Modal, type ModalProps } from "./primitives/Modal";
export {
  Pagination,
  type PaginationProps,
} from "./primitives/Pagination";
export {
  ScrollArea,
  type ScrollAreaProps,
} from "./primitives/ScrollArea";
export {
  CardSkeleton,
  Skeleton,
} from "./primitives/Skeleton";
export { Slider, type SliderProps } from "./primitives/Slider";
export { type StepItem, Stepper } from "./primitives/Stepper";
export {
  TabBar,
  type TabBarItem,
  type TabBarProps,
} from "./primitives/TabBar";
export {
  Toggle,
  ToggleGroup,
  type ToggleGroupOption,
  type ToggleGroupProps,
  type ToggleProps,
} from "./primitives/Toggle";
export {
  Toolbar,
  ToolbarGroup,
  type ToolbarProps,
  ToolbarSeparator,
} from "./primitives/Toolbar";
export {
  ActionBar,
  type ActionBarProps,
} from "./pro/ActionBar";
export {
  AreaSparkChart,
  CapsuleBarChart,
  type ChartDatum,
  DonutChart,
  HorizontalBarList,
} from "./pro/Charts";
export { CodeBlock, type CodeBlockProps } from "./pro/CodeBlock";
export {
  KpiCard,
  type KpiCardProps,
  type KpiTone,
  MetricStrip,
  type MetricStripItem,
  PageHeader,
  type PageHeaderProps,
  SettingRow,
} from "./pro/EnterpriseLayout";
export { FileTree, type FileTreeNode } from "./pro/FileTree";
export { OpticalLens } from "./pro/OpticalLens";
export {
  DiffViewer,
  type DiffViewerProps,
  type PropertyItem,
  PropertyList,
} from "./pro/PropertyList";
export {
  ResizableSplit,
  type ResizableSplitProps,
} from "./pro/ResizableSplit";
export {
  type ShortcutGroup,
  ShortcutList,
  type ShortcutListProps,
} from "./pro/ShortcutList";
export {
  ColorSpecimenCard,
  GradientSpecimenCard,
  TypographySpecimenCard,
} from "./pro/SpecimenCard";
export {
  InspectorSection,
  SplitWorkspace,
  type SplitWorkspaceProps,
} from "./pro/SplitWorkspace";
export { Timeline, type TimelineItem } from "./pro/Timeline";
export {
  ChecklistCard,
  type ChecklistCardProps,
  type ChecklistItem,
  CommentThread,
  type CommentThreadProps,
  InvoiceRow,
  type InvoiceRowProps,
  MemberRow,
  type MemberRowProps,
  PresenceStack,
  type PresenceStackProps,
  type PresenceUser,
  PricingTierCard,
  type PricingTierCardProps,
  ReactionBar,
  type ReactionBarProps,
  type ReactionItem,
  UsageSummaryCard,
  type UsageSummaryCardProps,
  WorkspaceBadge,
  type WorkspaceBadgeProps,
} from "./saas/saas";
export {
  AspectBox,
  type AspectBoxProps,
  BrowserFrame,
  type BrowserFrameProps,
  DeviceMockup,
  type DeviceMockupProps,
  DividerWithAction,
  type DividerWithActionProps,
  FloatingDock,
  type FloatingDockItem,
  type FloatingDockProps,
  GlassCard,
  type GlassCardProps,
  InsetPanel,
  type InsetPanelProps,
  RibbonBanner,
  type RibbonBannerProps,
  SectionHeader,
  type SectionHeaderProps,
} from "./surfaces/surfaces";
export {
  AuditRow,
  type AuditRowProps,
  HealthGrid,
  type HealthGridProps,
  type HealthService,
  type HeatmapCell,
  HeatmapRow,
  type HeatmapRowProps,
  LatencyBadge,
  type LatencyBadgeProps,
  LogLine,
  type LogLineProps,
  MetricDelta,
  type MetricDeltaProps,
  PulseDot,
  type PulseDotProps,
  QuotaMeter,
  type QuotaMeterProps,
  SeverityPill,
  type SeverityPillProps,
  type UptimeDay,
  UptimeStrip,
  type UptimeStripProps,
} from "./telemetry/telemetry";
export {
  buildAgentThemePrompt,
  buildCssVariablesExport,
  THEME_PRESET_META,
  type ThemeExportInput,
  type ThemePresetMeta,
} from "./theme-presets";
